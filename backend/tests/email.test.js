// Needs MONGO_URI (backend/.env). Uses its own database `smriti_test_email`, never the main one.
import './helpers/env-email.js'
import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { config } from '../src/config.js'
import { connectAndWipeTestDb } from './helpers/safe-db.js'
import { createApp } from '../src/app.js'
import { User } from '../src/models/User.js'
import { mailer } from '../src/lib/mailer.js'

let server, base
let sent = [] // emails "sent" during a test

mailer.send = async (mail) => { sent.push(mail) }
const lastCode = () => sent.at(-1).text.match(/code is: (\d{6})/)[1]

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

let n = 0
async function newCaregiver() {
  const api = client()
  const email = `cg${++n}@example.test`
  const r = await api('POST', '/auth/register', { displayName: 'Care Giver', email, password: 'password123', role: 'caregiver', consentAccepted: true })
  assert.equal(r.status, 201)
  return { api, email }
}

before(async () => {
  await connectAndWipeTestDb()
  await User.init()
  server = createApp().listen(0)
  base = `http://127.0.0.1:${server.address().port}/api/v1`
})
beforeEach(() => { sent = [] })
after(async () => {
  server.close()
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
})

test('signup emails a 6-digit code, never returns it, and starts unverified', async () => {
  const api = client()
  const r = await api('POST', '/auth/register', { displayName: 'Asha', email: 'asha@example.test', password: 'password123', role: 'caregiver', consentAccepted: true })
  assert.equal(r.body.user.emailVerified, false)
  assert.equal(sent.length, 1)
  assert.equal(sent[0].to, 'asha@example.test')
  assert.match(lastCode(), /^\d{6}$/)
  assert.equal(JSON.stringify(r.body).includes(lastCode()), false)
  assert.equal(JSON.stringify(r.body).includes('emailVerifyHash'), false)
})

test('data routes are locked until the email is verified', async () => {
  const { api } = await newCaregiver()
  const locked = await api('GET', '/patients')
  assert.equal(locked.status, 403)
  assert.equal(locked.body.code, 'email_unverified')
  assert.equal((await api('GET', '/me')).body.user.emailVerified, false) // can still see who they are
})

test('the right code verifies the account and unlocks data routes; it works once', async () => {
  const { api } = await newCaregiver()
  const code = lastCode()
  const ok = await api('POST', '/auth/verify-email', { code })
  assert.equal(ok.status, 200)
  assert.equal(ok.body.user.emailVerified, true)
  assert.equal((await api('GET', '/patients')).status, 200)
  // Verifying again is harmless; the stored code is gone.
  assert.equal((await api('POST', '/auth/verify-email', { code })).status, 200)
  const u = await User.findOne({ email: ok.body.user.email }).select('+emailVerifyHash')
  assert.equal(u.emailVerifyHash, undefined)
})

test('a wrong code is refused; after 5 wrong tries even the right code stops working', async () => {
  const { api } = await newCaregiver()
  const code = lastCode()
  const wrong = code === '000000' ? '111111' : '000000'
  for (let i = 0; i < 5; i++) assert.equal((await api('POST', '/auth/verify-email', { code: wrong })).status, 400)
  const dead = await api('POST', '/auth/verify-email', { code })
  assert.equal(dead.status, 400)
  assert.equal(dead.body.code, 'code_expired')
})

test('an expired code is refused', async () => {
  const { api, email } = await newCaregiver()
  const code = lastCode()
  await User.updateOne({ email }, { emailVerifyExpires: new Date(Date.now() - 1000) })
  assert.equal((await api('POST', '/auth/verify-email', { code })).body.code, 'code_expired')
})

test('code must be exactly 6 digits', async () => {
  const { api } = await newCaregiver()
  assert.equal((await api('POST', '/auth/verify-email', { code: '12345' })).status, 400)
  assert.equal((await api('POST', '/auth/verify-email', { code: 'abcdef' })).status, 400)
})

test('resend: waits 60 seconds, then sends a new code that replaces the old one', async () => {
  const { api, email } = await newCaregiver()
  const oldCode = lastCode()
  const tooSoon = await api('POST', '/auth/resend-verification')
  assert.equal(tooSoon.status, 429)
  assert.equal(sent.length, 1)

  await User.updateOne({ email }, { emailVerifySentAt: new Date(Date.now() - 61 * 1000) })
  assert.equal((await api('POST', '/auth/resend-verification')).status, 200)
  assert.equal(sent.length, 2)
  const newCode = lastCode()
  if (newCode !== oldCode) assert.equal((await api('POST', '/auth/verify-email', { code: oldCode })).status, 400)
  assert.equal((await api('POST', '/auth/verify-email', { code: newCode })).status, 200)
})

test('verification needs a signed-in user', async () => {
  assert.equal((await client()('POST', '/auth/verify-email', { code: '123456' })).status, 401)
  assert.equal((await client()('POST', '/auth/resend-verification')).status, 401)
})

test('if email sending fails, signup still works and resend reports the problem', async () => {
  const original = mailer.send
  mailer.send = async () => { throw new Error('smtp down') }
  try {
    const { api, email } = await newCaregiver()
    assert.equal((await api('GET', '/me')).status, 200)
    await User.updateOne({ email }, { emailVerifySentAt: new Date(Date.now() - 61 * 1000) })
    assert.equal((await api('POST', '/auth/resend-verification')).status, 503)
  } finally {
    mailer.send = original
  }
})

test('accounts created before verification existed count as verified', async () => {
  await User.collection.insertOne({ email: 'old@example.test', displayName: 'Old', role: 'caregiver', status: 'active' })
  assert.equal((await User.findOne({ email: 'old@example.test' })).emailVerified, true)
})
