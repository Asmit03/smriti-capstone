// Google's token check is replaced with a fake, so these tests never call Google.
// Needs MONGO_URI (backend/.env). Uses its own database so it can run beside auth.test.js.
import './helpers/env-google.js'
import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { config } from '../src/config.js'
import { connectAndWipeTestDb } from './helpers/safe-db.js'
import { createApp } from '../src/app.js'
import { googleAuth } from '../src/lib/google.js'
import { User } from '../src/models/User.js'
import { mailer } from '../src/lib/mailer.js'

mailer.send = async () => {} // no real email in tests

let server, base
const CRED = 'x'.repeat(40) // shape only; the fake verifier ignores it
let fake // what "Google" says about the current token

async function post(path, body, cookie = '') {
  const res = await fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(cookie && { cookie }) },
    body: JSON.stringify(body),
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null, cookie: res.headers.getSetCookie?.()[0]?.split(';')[0] }
}

before(async () => {
  config.googleClientId = 'test-client-id.apps.googleusercontent.com'
  googleAuth.verify = async () => {
    if (!fake) throw new Error('bad token')
    return fake
  }
  await connectAndWipeTestDb()
  await User.init()
  server = createApp().listen(0)
  base = `http://127.0.0.1:${server.address().port}/api/v1`
})
after(async () => {
  server.close()
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
})
beforeEach(() => {
  fake = { sub: 'g-111', email: 'Meera@Gmail.test', emailVerified: true, name: 'Meera Das' }
})

test('first Google sign-in without a role says to sign up first', async () => {
  const r = await post('/auth/google', { credential: CRED })
  assert.equal(r.status, 404)
  assert.equal(r.body.code, 'no_account')
  assert.equal(await User.countDocuments(), 0)
})

test('signup via Google needs consent, then creates a signed-in account with no password', async () => {
  assert.equal((await post('/auth/google', { credential: CRED, role: 'caregiver' })).status, 400)
  const r = await post('/auth/google', { credential: CRED, role: 'caregiver', consentAccepted: true })
  assert.equal(r.status, 201)
  assert.equal(r.body.user.email, 'meera@gmail.test')
  assert.equal(r.body.user.displayName, 'Meera Das')
  assert.equal(r.body.user.role, 'caregiver')
  assert.ok(r.cookie?.startsWith(config.cookieName))
  const stored = await User.findOne({ email: 'meera@gmail.test' }).select('+passwordHash')
  assert.equal(stored.passwordHash, undefined)
  assert.equal(stored.googleId, 'g-111')
})

test('returning Google user signs in; the role in the request cannot change it', async () => {
  const r = await post('/auth/google', { credential: CRED, role: 'caregiver', consentAccepted: true })
  assert.equal(r.status, 200)
  assert.equal(r.body.user.role, 'caregiver')
  assert.equal(await User.countDocuments({ email: 'meera@gmail.test' }), 1)
})

test('a Google-only account cannot be entered with a password, and recovery codes do not apply', async () => {
  assert.equal((await post('/auth/login', { email: 'meera@gmail.test', password: 'anything123' })).status, 401)
  const reset = await post('/auth/reset-password', { email: 'meera@gmail.test', recoveryCode: 'AAAA-BBBB-CCCC-DDDD', newPassword: 'brandnew123' })
  assert.equal(reset.status, 400)
})

test('linking Google to an existing password account removes the old password and sessions (pre-hijack defence)', async () => {
  await User.create({
    email: 'ravi@gmail.test', displayName: 'Ravi', role: 'caregiver',
    passwordHash: await bcrypt.hash('password123', 4), recoveryCodeHash: await bcrypt.hash('AAAABBBBCCCCDDDD', 4),
  })
  const before = await post('/auth/login', { email: 'ravi@gmail.test', password: 'password123' })
  await new Promise((r) => setTimeout(r, 1100)) // JWT times have 1-second resolution

  fake = { sub: 'g-222', email: 'ravi@gmail.test', emailVerified: true, name: 'Ravi K' }
  const r = await post('/auth/google', { credential: CRED })
  assert.equal(r.status, 200)
  assert.equal(r.body.user.role, 'caregiver')
  assert.equal(await User.countDocuments({ email: 'ravi@gmail.test' }), 1)

  const stored = await User.findOne({ email: 'ravi@gmail.test' }).select('+passwordHash +recoveryCodeHash')
  assert.equal(stored.googleId, 'g-222')
  assert.equal(stored.passwordHash, undefined)
  assert.equal(stored.recoveryCodeHash, undefined)
  assert.equal((await post('/auth/login', { email: 'ravi@gmail.test', password: 'password123' })).status, 401)
  const old = await fetch(base + '/me', { headers: { cookie: before.cookie } })
  assert.equal(old.status, 401) // the session opened before linking is gone
  const fresh = await fetch(base + '/me', { headers: { cookie: r.cookie } })
  assert.equal(fresh.status, 200) // the Google session works
})

test('Google signup refuses patient and admin roles', async () => {
  fake = { sub: 'g-444', email: 'role@gmail.test', emailVerified: true, name: 'Role Test' }
  for (const role of ['patient', 'admin']) {
    const r = await post('/auth/google', { credential: CRED, role, consentAccepted: true })
    assert.equal(r.status, 400)
  }
  assert.equal(await User.countDocuments({ email: 'role@gmail.test' }), 0)
})

test('an unverified Google email is refused', async () => {
  fake = { sub: 'g-333', email: 'fake@gmail.test', emailVerified: false, name: 'Fake' }
  assert.equal((await post('/auth/google', { credential: CRED, role: 'caregiver', consentAccepted: true })).status, 401)
  assert.equal(await User.countDocuments({ email: 'fake@gmail.test' }), 0)
})

test('an invalid token is refused', async () => {
  fake = null
  assert.equal((await post('/auth/google', { credential: CRED })).status, 401)
})

test('a disabled account cannot sign in with Google', async () => {
  await User.updateOne({ email: 'meera@gmail.test' }, { status: 'disabled' })
  assert.equal((await post('/auth/google', { credential: CRED })).status, 401)
})

test('when no Google client ID is configured the endpoint says so and providers shows none', async () => {
  const saved = config.googleClientId
  config.googleClientId = ''
  assert.equal((await post('/auth/google', { credential: CRED })).status, 503)
  const p = await (await fetch(base + '/auth/providers')).json()
  assert.equal(p.google, null)
  config.googleClientId = saved
  assert.equal((await (await fetch(base + '/auth/providers')).json()).google, saved)
})
