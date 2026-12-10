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

mailer.send = async () => {} // no real email in tests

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
  const patched = await a('PATCH', '/me', { preferences: { sound: false, textSize: 'large' } })
  assert.equal(patched.status, 200)
  const b = client() // a brand-new browser
  await b('POST', '/auth/login', { email: 'asha@example.test', password: 'password123' })
  const me = (await b('GET', '/me')).body.user
  assert.equal(me.preferences.sound, false)
  assert.equal(me.preferences.textSize, 'large')
})

test('PATCH /me cannot change role or other protected fields', async () => {
  const api = client()
  await api('POST', '/auth/login', { email: 'asha@example.test', password: 'password123' })
  assert.equal((await api('PATCH', '/me', { role: 'admin' })).status, 400)
  assert.equal((await api('PATCH', '/me', { preferences: { textSize: 'huge' } })).status, 400)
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

test('register returns a one-time recovery code and never stores it in plain text', async () => {
  const r = await client()('POST', '/auth/register', { ...good, email: 'rc@example.test' })
  assert.match(r.body.recoveryCode, /^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/)
  const stored = await User.findOne({ email: 'rc@example.test' }).select('+recoveryCodeHash')
  assert.notEqual(stored.recoveryCodeHash, r.body.recoveryCode)
  assert.equal(JSON.stringify((await client()('POST', '/auth/login', { email: 'rc@example.test', password: good.password })).body).includes('recoveryCode'), false)
})

test('forgot password: recovery code resets it once, rotates the code, and ends old sessions', async () => {
  const email = 'reset@example.test'
  const { body } = await client()('POST', '/auth/register', { ...good, email })

  // wrong code and unknown email give the same generic error
  const bad = await client()('POST', '/auth/reset-password', { email, recoveryCode: 'AAAA-BBBB-CCCC-DDDD', newPassword: 'brandnew123' })
  const ghost = await client()('POST', '/auth/reset-password', { email: 'nobody@example.test', recoveryCode: body.recoveryCode, newPassword: 'brandnew123' })
  assert.equal(bad.status, 400)
  assert.deepEqual(bad.body, ghost.body)
  assert.equal((await client()('POST', '/auth/login', { email, password: good.password })).status, 200) // password unchanged

  // too-short new password is rejected and does not use up the code
  assert.equal((await client()('POST', '/auth/reset-password', { email, recoveryCode: body.recoveryCode, newPassword: 'short' })).status, 400)

  // lowercase / no dashes still works
  const typed = body.recoveryCode.toLowerCase().replaceAll('-', '')
  const ok = await client()('POST', '/auth/reset-password', { email, recoveryCode: typed, newPassword: 'brandnew123' })
  assert.equal(ok.status, 200)
  assert.notEqual(ok.body.recoveryCode, body.recoveryCode)

  assert.equal((await client()('POST', '/auth/login', { email, password: good.password })).status, 401) // old password dead
  assert.equal((await client()('POST', '/auth/login', { email, password: 'brandnew123' })).status, 200)
  // the used code no longer works
  assert.equal((await client()('POST', '/auth/reset-password', { email, recoveryCode: body.recoveryCode, newPassword: 'another12345' })).status, 400)
  // the new code does
  assert.equal((await client()('POST', '/auth/reset-password', { email, recoveryCode: ok.body.recoveryCode, newPassword: 'another12345' })).status, 200)
})

test('a password reset signs out sessions that were open before it', async () => {
  const email = 'sessions@example.test'
  const open = client()
  const { body } = await open('POST', '/auth/register', { ...good, email })
  assert.equal((await open('GET', '/me')).status, 200)
  await new Promise((r) => setTimeout(r, 1100)) // JWT times have 1-second resolution
  await client()('POST', '/auth/reset-password', { email, recoveryCode: body.recoveryCode, newPassword: 'brandnew123' })
  assert.equal((await open('GET', '/me')).status, 401)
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
