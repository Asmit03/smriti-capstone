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
import { AuditLog } from '../src/models/AuditLog.js'
import { CaregiverLink } from '../src/models/CaregiverLink.js'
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
  // Share directly in the database (the invite has its own tests below).
  const sec = await User.findOne({ email: 'cg7@example.test' })
  await PatientProfile.updateOne({ _id: id }, { $addToSet: { caregivers: sec._id } })

  assert.equal((await second('GET', '/patients')).body.patients.length, 1)
  assert.equal((await second('DELETE', `/patients/${id}`)).status, 403)
  assert.equal((await owner('DELETE', `/patients/${id}`)).status, 204)
})

const agreed = { consentBy: 'representative', confirmed: true }

test('sharing: consent, one-time code, full use of the profile, and access that ends at once', async () => {
  const [owner, second, third] = [client(), client(), client()]
  await signup(owner, 'own@example.test')
  await signup(second, 'sec@example.test')
  await signup(third, 'thi@example.test')
  const { id } = (await owner('POST', '/patients', { displayName: 'Amma' })).body.patient
  const url = `/patients/${id}/sharing`

  assert.equal((await owner('POST', `${url}/invite`, { consentBy: 'patient' })).status, 400, 'agreement must be confirmed')
  assert.equal((await owner('POST', `${url}/invite`, { confirmed: true })).status, 400, 'who agreed must be known')
  const old = (await owner('POST', `${url}/invite`, agreed)).body.code
  const { code, inviteExpiresAt } = (await owner('POST', `${url}/invite`, agreed)).body
  assert.match(code, /^[A-Z2-9]{8}$/)
  assert.ok(new Date(inviteExpiresAt) > new Date())
  assert.equal(JSON.stringify(await CaregiverLink.find()).includes(code), false, 'the code itself is not stored')

  assert.equal((await third('POST', '/patients/join', { code: old })).status, 400, 'a new code replaces the old one')
  assert.equal((await owner('POST', '/patients/join', { code })).status, 400, 'the owner already has access')
  const joined = await second('POST', '/patients/join', { code: ` ${code.slice(0, 4).toLowerCase()}-${code.slice(4)} ` })
  assert.deepEqual([joined.status, joined.body.name], [201, 'Amma'])
  assert.equal((await third('POST', '/patients/join', { code })).status, 400, 'a code works once')

  const mine = (await second('GET', '/patients')).body.patients
  assert.deepEqual(mine.map((p) => [p.displayName, p.isOwner]), [['Amma', false]])
  assert.equal((await second('GET', `/patients/${id}/summary`)).status, 200)
  assert.equal((await second('POST', `${url}/invite`, agreed)).status, 403, 'only the owner can share')
  const view = (await second('GET', url)).body
  const ownerRow = view.people.find((p) => p.isOwner)
  const secondRow = view.people.find((p) => p.isYou)
  assert.equal(view.people.length, 2)
  assert.equal(secondRow.consentBy, 'representative')
  assert.equal((await second('DELETE', `${url}/people/${ownerRow.id}`)).status, 403)
  assert.equal((await owner('DELETE', `${url}/people/${ownerRow.id}`)).status, 400)
  assert.equal((await third('GET', url)).status, 404)
  assert.equal((await owner('DELETE', `${url}/people/not-an-id`)).status, 404)

  assert.equal((await owner('DELETE', `${url}/people/${secondRow.id}`)).status, 204)
  assert.equal((await second('GET', `/patients/${id}/summary`)).status, 404)
  assert.equal((await second('GET', '/patients')).body.patients.length, 0)
  const record = await CaregiverLink.findOne({ caregiverId: secondRow.id })
  assert.deepEqual([record.status, record.consent.givenBy, Boolean(record.endedAt)], ['ended', 'representative', true])
  for (const action of ['share.invite', 'share.accept', 'share.end']) assert.ok(await AuditLog.exists({ action, outcome: 'success', detail: id }), action)
})

test('sharing: cancelled and expired codes stop working, and a caregiver can leave', async () => {
  const [owner, second] = [client(), client()]
  await signup(owner, 'own2@example.test')
  await signup(second, 'sec2@example.test')
  const { id } = (await owner('POST', '/patients', { displayName: 'Koka' })).body.patient
  const url = `/patients/${id}/sharing`
  const invite = async () => (await owner('POST', `${url}/invite`, agreed)).body.code
  const join = async (code) => (await second('POST', '/patients/join', { code })).status

  const cancelled = await invite()
  assert.equal((await owner('DELETE', `${url}/invite`)).body.inviteExpiresAt, null)
  assert.equal(await join(cancelled), 400)

  const expired = await invite()
  await CaregiverLink.updateMany({ patientId: id, status: 'pending' }, { expiresAt: new Date(Date.now() - 1000) })
  assert.equal(await join(expired), 400)

  assert.equal(await join(await invite()), 201)
  const me = (await second('GET', url)).body.people.find((p) => p.isYou)
  assert.equal((await second('DELETE', `${url}/people/${me.id}`)).status, 204)
  assert.equal((await second('GET', url)).status, 404)

  assert.equal((await owner('DELETE', `/patients/${id}`)).status, 204)
  assert.equal(await CaregiverLink.countDocuments({ patientId: id }), 0)
})
