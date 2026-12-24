// Needs MONGO_URI (backend/.env). Uses its own database `smriti_test_auth` on the same cluster, never the main one.
import './helpers/env-auth.js'
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { config } from '../src/config.js'
import { connectAndWipeTestDb } from './helpers/safe-db.js'
import { createApp, isAllowedOrigin } from '../src/app.js'
import bcrypt from 'bcryptjs'
import { User } from '../src/models/User.js'
import { mailer } from '../src/lib/mailer.js'

const sent = [] // emails the app would have sent
mailer.send = async (mail) => { sent.push(mail) } // no real email in tests

let server, base

// Tiny cookie-aware client.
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
    return { status: res.status, body: text ? JSON.parse(text) : null, setCookie: set }
  }
}

const good = { displayName: 'Asha', email: 'Asha@Example.test', password: 'password123', role: 'caregiver', consentAccepted: true }

before(async () => {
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

test('register creates a user, signs in, and never returns the password hash', async () => {
  const api = client()
  const r = await api('POST', '/auth/register', good)
  assert.equal(r.status, 201)
  assert.equal(r.body.user.email, 'asha@example.test') // normalised
  assert.equal(r.body.user.role, 'caregiver')
  assert.equal(JSON.stringify(r.body).includes('passwordHash'), false)
  assert.match(r.setCookie, /HttpOnly/i)
  assert.equal((await api('GET', '/me')).body.user.displayName, 'Asha')
})

test('duplicate email (any letter case) is rejected', async () => {
  const r = await client()('POST', '/auth/register', { ...good, email: 'ASHA@example.test' })
  assert.equal(r.status, 409)
})

test('patients cannot sign up, but an existing patient account can still sign in', async () => {
  const r = await client()('POST', '/auth/register', { ...good, email: 'p@example.test', role: 'patient' })
  assert.equal(r.status, 400)
  assert.equal(await User.countDocuments({ email: 'p@example.test' }), 0)
  // Accounts made before this rule (like the demo patient) keep working.
  await User.create({ email: 'oldpatient@example.test', displayName: 'Old Patient', role: 'patient', passwordHash: await bcrypt.hash('password123', 4) })
  const login = await client()('POST', '/auth/login', { email: 'oldpatient@example.test', password: 'password123' })
  assert.equal(login.status, 200)
  assert.equal(login.body.user.role, 'patient')
})

test('admin cannot be self-registered', async () => {
  const r = await client()('POST', '/auth/register', { ...good, email: 'x@example.test', role: 'admin' })
  assert.equal(r.status, 400)
})

test('weak password and missing consent are rejected', async () => {
  const api = client()
  assert.equal((await api('POST', '/auth/register', { ...good, email: 'a1@example.test', password: 'short' })).status, 400)
  assert.equal((await api('POST', '/auth/register', { ...good, email: 'a2@example.test', consentAccepted: false })).status, 400)
})

test('login works, and wrong password / unknown email give the same generic error', async () => {
  const ok = await client()('POST', '/auth/login', { email: 'asha@example.test', password: 'password123' })
  assert.equal(ok.status, 200)
  const wrong = await client()('POST', '/auth/login', { email: 'asha@example.test', password: 'nope-nope' })
  const unknown = await client()('POST', '/auth/login', { email: 'ghost@example.test', password: 'password123' })
  assert.equal(wrong.status, 401)
  assert.equal(unknown.status, 401)
  assert.deepEqual(wrong.body, unknown.body)
})

test('/me requires sign-in and logout ends the session', async () => {
  assert.equal((await client()('GET', '/me')).status, 401)
  const api = client()
  await api('POST', '/auth/login', { email: 'asha@example.test', password: 'password123' })
  assert.equal((await api('GET', '/me')).status, 200)
  assert.equal((await api('POST', '/auth/logout')).status, 204)
  assert.equal((await api('GET', '/me')).status, 401)
})

test('preferences are remembered across separate sign-ins', async () => {
  const a = client()
  await a('POST', '/auth/login', { email: 'asha@example.test', password: 'password123' })
  const patched = await a('PATCH', '/me', { preferences: { sound: false, textSize: 'large', language: 'hi' } })
  assert.equal(patched.status, 200)
  const b = client() // a brand-new browser
  await b('POST', '/auth/login', { email: 'asha@example.test', password: 'password123' })
  const me = (await b('GET', '/me')).body.user
  assert.equal(me.preferences.sound, false)
  assert.equal(me.preferences.textSize, 'large')
  assert.equal(me.preferences.language, 'hi')
})

test('PATCH /me cannot change role or other protected fields', async () => {
  const api = client()
  await api('POST', '/auth/login', { email: 'asha@example.test', password: 'password123' })
  assert.equal((await api('PATCH', '/me', { role: 'admin' })).status, 400)
  assert.equal((await api('PATCH', '/me', { preferences: { textSize: 'huge' } })).status, 400)
  assert.equal((await api('PATCH', '/me', { preferences: { language: 'xx' } })).status, 400)
  assert.equal((await api('GET', '/me')).body.user.role, 'caregiver')
})

test('a disabled account is signed out immediately', async () => {
  const api = client()
  await api('POST', '/auth/login', { email: 'asha@example.test', password: 'password123' })
  await User.updateOne({ email: 'asha@example.test' }, { status: 'disabled' })
  assert.equal((await api('GET', '/me')).status, 401)
  const again = await client()('POST', '/auth/login', { email: 'asha@example.test', password: 'password123' })
  assert.equal(again.status, 401)
})

test('register no longer returns a recovery code', async () => {
  const r = await client()('POST', '/auth/register', { ...good, email: 'rc@example.test' })
  assert.equal(r.status, 201)
  assert.equal('recoveryCode' in r.body, false)
})

// Asks for a reset link and returns the token from the email that was "sent" (or null if none was).
async function requestReset(email) {
  sent.length = 0
  const r = await client()('POST', '/auth/forgot-password', { email })
  assert.equal(r.status, 200)
  assert.deepEqual(r.body, { ok: true })
  const mail = sent.find((m) => m.to === email.toLowerCase())
  return mail ? new URL(mail.text.match(/https?:\/\/\S+/)[0]).searchParams.get('token') : null
}

test('forgot password: same answer for unknown emails, and a link is emailed to real ones', async () => {
  const email = 'reset@example.test'
  await client()('POST', '/auth/register', { ...good, email })
  assert.equal(await requestReset('nobody@example.test'), null) // no email, same { ok: true }

  const token = await requestReset(email)
  assert.match(token, /^[A-Za-z0-9_-]{40,}$/)
  assert.match(sent[0].text, /\/reset-password\?token=/)
  const stored = await User.findOne({ email }).select('+passwordResetHash')
  assert.notEqual(stored.passwordResetHash, token) // only a hash is kept
  assert.ok(stored.passwordResetExpires > new Date())
})

test('reset link: wrong token fails, short password does not use it up, it works once, ends old sessions', async () => {
  const email = 'once@example.test'
  const open = client()
  await open('POST', '/auth/register', { ...good, email })
  assert.equal((await open('GET', '/me')).status, 200)
  const token = await requestReset(email)
  await new Promise((r) => setTimeout(r, 1100)) // JWT times have 1-second resolution

  const bad = await client()('POST', '/auth/reset-password', { token: 'x'.repeat(43), newPassword: 'brandnew123' })
  assert.equal(bad.status, 400)
  assert.equal(bad.body.code, 'reset_link_invalid')
  assert.equal((await client()('POST', '/auth/reset-password', { token, newPassword: 'short' })).status, 400)

  const ok = await client()('POST', '/auth/reset-password', { token, newPassword: 'brandnew123' })
  assert.equal(ok.status, 200)
  assert.equal((await open('GET', '/me')).status, 401) // session from before the reset is gone
  assert.equal((await client()('POST', '/auth/login', { email, password: good.password })).status, 401)
  assert.equal((await client()('POST', '/auth/login', { email, password: 'brandnew123' })).status, 200)

  const again = await client()('POST', '/auth/reset-password', { token, newPassword: 'another12345' })
  assert.equal(again.status, 400) // used links are dead
  assert.equal(again.body.code, 'reset_link_invalid')
})

test('reset link: expires, only the newest link works, and requests are throttled per account', async () => {
  const email = 'expiry@example.test'
  await client()('POST', '/auth/register', { ...good, email })
  const first = await requestReset(email)
  assert.equal(await requestReset(email), null) // asked again within a minute: no second email

  await User.updateOne({ email }, { passwordResetSentAt: new Date(Date.now() - 120_000) })
  const second = await requestReset(email)
  assert.ok(second)
  assert.equal((await client()('POST', '/auth/reset-password', { token: first, newPassword: 'brandnew123' })).status, 400) // replaced

  await User.updateOne({ email }, { passwordResetExpires: new Date(Date.now() - 1000) })
  assert.equal((await client()('POST', '/auth/reset-password', { token: second, newPassword: 'brandnew123' })).status, 400) // expired
})

test('reset link confirms the email address and does not work for disabled accounts', async () => {
  const email = 'unverified@example.test'
  await client()('POST', '/auth/register', { ...good, email }) // new accounts start unverified
  const token = await requestReset(email)
  assert.equal((await client()('POST', '/auth/reset-password', { token, newPassword: 'brandnew123' })).status, 200)
  assert.equal((await User.findOne({ email })).emailVerified, true)

  const off = 'off@example.test'
  await client()('POST', '/auth/register', { ...good, email: off })
  const offToken = await requestReset(off)
  await User.updateOne({ email: off }, { status: 'disabled' })
  assert.equal((await client()('POST', '/auth/reset-password', { token: offToken, newPassword: 'brandnew123' })).status, 400)
  assert.equal(await requestReset(off), null) // disabled accounts get no email
})

test('origin check: any localhost port is fine in development, other sites are blocked', async () => {
  for (const o of ['http://localhost:5173', 'http://localhost:5174', 'http://127.0.0.1:5175']) assert.equal(isAllowedOrigin(o), true, o)
  for (const o of ['https://evil.example', 'http://localhost.evil.example', 'http://evil.example:5173', 'null', 'not a url']) assert.equal(isAllowedOrigin(o), false, o)

  const post = (origin) => fetch(base + '/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email: 'nobody@example.test', password: 'whatever123' }),
  })
  assert.equal((await post('http://localhost:5174')).status, 401) // reaches the login handler
  assert.equal((await post('https://evil.example')).status, 403) // blocked before it
})
