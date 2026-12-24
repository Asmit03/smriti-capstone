// Needs MONGO_URI (backend/.env). Uses its own database `smriti_test_admin` on the same cluster, never the main one.
import './helpers/env-admin.js'
import { test, before, after, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { config } from '../src/config.js'
import { connectAndWipeTestDb } from './helpers/safe-db.js'
import { createApp } from '../src/app.js'
import { User } from '../src/models/User.js'
import { AuditLog } from '../src/models/AuditLog.js'
import { GAME_KEYS } from '../src/models/GameSession.js'
import { setAdmin } from '../src/lib/admin.js'
import { isDemoEmail } from '../src/lib/demo.js'
import { mailer } from '../src/lib/mailer.js'

const sent = []
mailer.send = async (mail) => { sent.push(mail) } // no real email in tests

let server, base
const PASSWORD = 'password123'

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

const makeUser = async (email, extra = {}) =>
  User.create({ email, displayName: 'Test', role: 'caregiver', passwordHash: await bcrypt.hash(PASSWORD, 4), ...extra })

before(async () => {
  await connectAndWipeTestDb()
  await User.init()
  server = createApp().listen(0)
  base = `http://127.0.0.1:${server.address().port}/api/v1`
})
afterEach(() => {
  config.allowDemoAccounts = true // the default outside production
})
after(async () => {
  server.close()
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
})

test('isDemoEmail matches only the demo domain', () => {
  assert.equal(isDemoEmail('caregiver@demo.test'), true)
  assert.equal(isDemoEmail('Admin@DEMO.test'), true)
  assert.equal(isDemoEmail('asha@example.test'), false)
  assert.equal(isDemoEmail('someone@notdemo.test.com'), false)
  assert.equal(isDemoEmail(undefined), false)
})

test('demo accounts sign in when allowed (development)', async () => {
  await makeUser('caregiver@demo.test')
  const r = await client()('POST', '/auth/login', { email: 'caregiver@demo.test', password: PASSWORD })
  assert.equal(r.status, 200)
})

test('when demo accounts are not allowed (production), they cannot sign in, keep a session, get a reset link or sign up', async () => {
  const api = client()
  assert.equal((await api('POST', '/auth/login', { email: 'caregiver@demo.test', password: PASSWORD })).status, 200)

  config.allowDemoAccounts = false
  // An existing session stops working at once.
  assert.equal((await api('GET', '/me')).status, 401)
  // Sign-in fails with the usual message, so it looks like a wrong password.
  const login = await client()('POST', '/auth/login', { email: 'caregiver@demo.test', password: PASSWORD })
  assert.equal(login.status, 401)
  assert.equal(login.body.error, 'Email or password is not correct')
  // No reset link is emailed (the answer looks the same as for any email).
  sent.length = 0
  const forgot = await client()('POST', '/auth/forgot-password', { email: 'caregiver@demo.test' })
  assert.equal(forgot.status, 200)
  assert.equal(sent.length, 0)
  // New demo-domain sign-ups are refused.
  const reg = await client()('POST', '/auth/register', {
    displayName: 'X', email: 'new@demo.test', password: PASSWORD, role: 'caregiver', consentAccepted: true,
  })
  assert.equal(reg.status, 400)
  assert.equal(reg.body.field, 'email')
})

test('real accounts are unaffected when demo accounts are blocked', async () => {
  await makeUser('real@example.com')
  config.allowDemoAccounts = false
  const r = await client()('POST', '/auth/login', { email: 'real@example.com', password: PASSWORD })
  assert.equal(r.status, 200)
})

test('setAdmin promotes a verified account, records it, and the new role reaches /me', async () => {
  await makeUser('boss@example.com')
  const res = await setAdmin('  Boss@Example.com ')
  assert.equal(res.ok, true)
  assert.equal((await User.findOne({ email: 'boss@example.com' })).role, 'admin')
  assert.ok(await AuditLog.exists({ action: 'admin.grant' }))

  const api = client()
  await api('POST', '/auth/login', { email: 'boss@example.com', password: PASSWORD })
  assert.equal((await api('GET', '/me')).body.user.role, 'admin')

  assert.equal((await setAdmin('boss@example.com')).ok, false) // already an admin
})

test('setAdmin --remove turns an admin back into a caregiver', async () => {
  await makeUser('former@example.com', { role: 'admin' })
  const res = await setAdmin('former@example.com', { remove: true })
  assert.equal(res.ok, true)
  assert.equal((await User.findOne({ email: 'former@example.com' })).role, 'caregiver')
  assert.equal((await setAdmin('former@example.com', { remove: true })).ok, false) // not an admin any more
})

test('setAdmin refuses unknown, unverified, disabled and demo accounts', async () => {
  await makeUser('unverified@example.com', { emailVerified: false })
  await makeUser('disabled@example.com', { status: 'disabled' })
  await makeUser('admin2@demo.test')
  for (const email of ['nobody@example.com', 'unverified@example.com', 'disabled@example.com', 'admin2@demo.test']) {
    const res = await setAdmin(email)
    assert.equal(res.ok, false, email)
  }
  assert.equal(await User.countDocuments({ role: 'admin', email: /unverified|disabled|demo/ }), 0)
})

test('an admin switches a game off and on for everyone, and each change is recorded', async () => {
  const key = 'picture-matching'
  await makeUser('games@example.com', { role: 'admin', displayName: 'Game Admin' })
  const admin = client()
  await admin('POST', '/auth/login', { email: 'games@example.com', password: PASSWORD })
  const off = async () => (await client()('GET', '/games')).body.off // signed out, like the landing page
  assert.deepEqual(await off(), [])

  const r = await admin('PATCH', `/admin/games/${key}`, { enabled: false })
  assert.equal(r.status, 200)
  assert.equal(r.body.games.find((g) => g.key === key).enabled, false)
  assert.deepEqual(await off(), [key])

  // Patients are not offered it.
  await makeUser('carer@example.com')
  const carer = client()
  await carer('POST', '/auth/login', { email: 'carer@example.com', password: PASSWORD })
  const { id } = (await carer('POST', '/patients', { displayName: 'Amma' })).body.patient
  assert.equal((await carer('GET', `/patients/${id}/suggestions/current`)).body.suggestion.gameKey, 'identify-object')

  await admin('PATCH', `/admin/games/${key}`, { enabled: false }) // no change, so nothing new is recorded
  const { changes } = (await admin('PATCH', `/admin/games/${key}`, { enabled: true })).body
  assert.deepEqual(changes.map((c) => [c.gameKey, c.enabled, c.by]), [[key, true, 'Game Admin'], [key, false, 'Game Admin']])
  assert.deepEqual(await off(), [])

  assert.equal((await admin('PATCH', '/admin/games/chess', { enabled: false })).status, 404)
  assert.equal((await admin('PATCH', `/admin/games/${key}`, { enabled: 'no' })).status, 400)
  for (const other of GAME_KEYS.filter((k) => k !== key)) {
    assert.equal((await admin('PATCH', `/admin/games/${other}`, { enabled: false })).status, 200)
  }
  assert.equal((await admin('PATCH', `/admin/games/${key}`, { enabled: false })).status, 400, 'the last game stays on')

  assert.equal((await carer('GET', '/admin/games')).status, 403)
  assert.equal((await carer('PATCH', `/admin/games/${key}`, { enabled: true })).status, 403)
  assert.equal((await client()('PATCH', `/admin/games/${key}`, { enabled: true })).status, 401)
})
