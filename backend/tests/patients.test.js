// Needs MONGO_URI (backend/.env). Uses its own database `smriti_test_patients`, never the main one.
import './helpers/env-patients.js'
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { config } from '../src/config.js'
import { connectAndWipeTestDb } from './helpers/safe-db.js'
import { createApp } from '../src/app.js'
import bcrypt from 'bcryptjs'
import { User } from '../src/models/User.js'
import { PatientProfile } from '../src/models/PatientProfile.js'
import { mailer } from '../src/lib/mailer.js'

mailer.send = async () => {} // no real email in tests

let server, base

function client() {
  let cookie = ''
  return async (method, path, body) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', ...(cookie && { cookie }) },
      body: body && JSON.stringify(body),
    })
    const set = res.headers.getSetCookie?.()[0]
    if (set) cookie = set.startsWith(`${config.cookieName}=;`) ? '' : set.split(';')[0]
    const text = await res.text()
    return { status: res.status, body: text ? JSON.parse(text) : null }
  }
}

// Registers and marks the email as verified (profiles need a verified email; see email.test.js).
const signup = async (api, email) => {
  const r = await api('POST', '/auth/register', { displayName: 'Care Giver', email, password: 'password123', role: 'caregiver', consentAccepted: true })
  await User.updateOne({ email }, { emailVerified: true })
  return r
}

before(async () => {
  await connectAndWipeTestDb()
  await User.init()
  await PatientProfile.init()
  server = createApp().listen(0)
  base = `http://127.0.0.1:${server.address().port}/api/v1`
})
after(async () => {
  server.close()
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
})

test('profiles need a signed-in caregiver', async () => {
  assert.equal((await client()('GET', '/patients')).status, 401)
  // Patients can no longer sign up, but older patient accounts can still sign in: they get no profiles.
  await User.create({ email: 'pat@example.test', displayName: 'Pat', role: 'patient', passwordHash: await bcrypt.hash('password123', 4) })
  const patient = client()
  assert.equal((await patient('POST', '/auth/login', { email: 'pat@example.test', password: 'password123' })).status, 200)
  assert.equal((await patient('GET', '/patients')).status, 403)
})

test('create, list, rename and delete a profile; the PIN hash is never returned', async () => {
  const api = client()
  await signup(api, 'cg1@example.test')
  const made = await api('POST', '/patients', { displayName: '  Amma ', avatar: '👵', pin: '1234' })
  assert.equal(made.status, 201)
  assert.equal(made.body.patient.displayName, 'Amma')
  assert.equal(made.body.patient.hasPin, true)
  assert.equal(JSON.stringify(made.body).includes('pinHash'), false)

  const list = await api('GET', '/patients')
  assert.equal(list.body.patients.length, 1)
  assert.equal(list.body.patients[0].hasPin, true)

  const id = made.body.patient.id
  const renamed = await api('PATCH', `/patients/${id}`, { displayName: 'Amma Devi', pin: null })
  assert.equal(renamed.body.patient.displayName, 'Amma Devi')
  assert.equal(renamed.body.patient.hasPin, false)

  assert.equal((await api('DELETE', `/patients/${id}`)).status, 204)
  assert.equal((await api('GET', '/patients')).body.patients.length, 0)
})

test('validation: name required, PIN must be 4 digits, unknown fields rejected', async () => {
  const api = client()
  await signup(api, 'cg2@example.test')
  assert.equal((await api('POST', '/patients', { displayName: '   ' })).status, 400)
  assert.equal((await api('POST', '/patients', { displayName: 'A', pin: '12' })).status, 400)
  assert.equal((await api('POST', '/patients', { displayName: 'A', pin: 'abcd' })).status, 400)
  assert.equal((await api('POST', '/patients', { displayName: 'A', avatar: '💣' })).status, 400)
  assert.equal((await api('POST', '/patients', { displayName: 'A', caregivers: ['x'] })).status, 400)
})

test("a caregiver cannot see, change, open or delete another caregiver's profile", async () => {
  const owner = client()
  const other = client()
  await signup(owner, 'cg3@example.test')
  await signup(other, 'cg4@example.test')
  const { body } = await owner('POST', '/patients', { displayName: 'Private', pin: '4321' })
  const id = body.patient.id

  assert.equal((await other('GET', '/patients')).body.patients.length, 0)
  assert.equal((await other('PATCH', `/patients/${id}`, { displayName: 'Hacked' })).status, 404)
  assert.equal((await other('POST', `/patients/${id}/verify-pin`, { pin: '4321' })).status, 404)
  assert.equal((await other('DELETE', `/patients/${id}`)).status, 404)
  assert.equal((await owner('GET', '/patients')).body.patients[0].displayName, 'Private')
  assert.equal((await owner('GET', '/patients/not-an-id/x')).status, 404)
})

test('PIN check: wrong PIN is refused, right PIN and no-PIN profiles open', async () => {
  const api = client()
  await signup(api, 'cg5@example.test')
  const locked = (await api('POST', '/patients', { displayName: 'Locked', pin: '2468' })).body.patient.id
  const open = (await api('POST', '/patients', { displayName: 'Open' })).body.patient.id

  assert.equal((await api('POST', `/patients/${locked}/verify-pin`, { pin: '0000' })).status, 401)
  assert.equal((await api('POST', `/patients/${locked}/verify-pin`, { pin: '2468' })).status, 200)
  assert.equal((await api('POST', `/patients/${open}/verify-pin`, { pin: '1' })).status, 200)
})

test('deleting a profile is limited to the caregiver who created it', async () => {
  const owner = client()
  const second = client()
  await signup(owner, 'cg6@example.test')
  await signup(second, 'cg7@example.test')
  const id = (await owner('POST', '/patients', { displayName: 'Shared' })).body.patient.id
  // Share directly in the database (the invite flow comes later).
  const sec = await User.findOne({ email: 'cg7@example.test' })
  await PatientProfile.updateOne({ _id: id }, { $addToSet: { caregivers: sec._id } })

  assert.equal((await second('GET', '/patients')).body.patients.length, 1)
  assert.equal((await second('DELETE', `/patients/${id}`)).status, 403)
  assert.equal((await owner('DELETE', `/patients/${id}`)).status, 204)
})
