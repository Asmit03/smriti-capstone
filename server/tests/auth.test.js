// Needs MongoDB running (docker compose up -d). Uses its own database, `smriti_test`.
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/smriti_test'

import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { config } from '../src/config.js'
import { createApp } from '../src/app.js'
import { User } from '../src/models/User.js'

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
  await mongoose.connect(config.mongoUri)
  await mongoose.connection.dropDatabase()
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
