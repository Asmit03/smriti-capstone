// Needs MONGO_URI (backend/.env). Uses its own database `smriti_test_memories`, never the main one.
import './helpers/env-memories.js'
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { config } from '../src/config.js'
import { connectAndWipeTestDb } from './helpers/safe-db.js'
import { createApp } from '../src/app.js'
import { User } from '../src/models/User.js'
import { PatientProfile } from '../src/models/PatientProfile.js'
import { MAX_PHOTO_BYTES, MemoryItem } from '../src/models/MemoryItem.js'
import { AuditLog } from '../src/models/AuditLog.js'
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
    const bytes = Buffer.from(await res.arrayBuffer())
    const json = res.headers.get('content-type')?.includes('json')
    return { status: res.status, headers: res.headers, bytes, body: json ? JSON.parse(bytes) : null }
  }
}

async function caregiverWithPatient(email) {
  const api = client()
  await api('POST', '/auth/register', { displayName: 'Care Giver', email, password: 'password123', role: 'caregiver', consentAccepted: true })
  await User.updateOne({ email }, { emailVerified: true })
  const id = (await api('POST', '/patients', { displayName: 'Amma' })).body.patient.id
  return { api, id, url: `/patients/${id}/memories` }
}

// Starts like a JPEG and has the wanted size; the server does not decode pictures.
const jpeg = (size, fill = 1) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(size - 3, fill)])
const memory = (over = {}) => ({ title: 'Meera', text: 'Your sister. You grew up together.', photo: jpeg(1000).toString('base64'), ...over })
const photoPath = (m) => m.photoUrl.replace('/api/v1', '')

before(async () => {
  await connectAndWipeTestDb()
  await Promise.all([User.init(), PatientProfile.init(), MemoryItem.init()])
  server = createApp().listen(0)
  base = `http://127.0.0.1:${server.address().port}/api/v1`
})
after(async () => {
  server.close()
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
})

test('a caregiver adds, edits and removes a memory, and the photo is really deleted', async () => {
  const { api, url } = await caregiverWithPatient('m1@example.test')
  const big = jpeg(MAX_PHOTO_BYTES) // the largest allowed photo must fit through the body limit
  const created = await api('POST', url, memory({ photo: big.toString('base64') }))
  assert.equal(created.status, 201)
  const [m] = created.body.memories
  assert.deepEqual([m.title, m.text, m.photo], ['Meera', 'Your sister. You grew up together.', undefined])

  const photo = await api('GET', photoPath(m))
  assert.ok(photo.bytes.equals(big))
  assert.equal(photo.headers.get('content-type'), 'image/jpeg')
  assert.equal(photo.headers.get('cache-control'), 'private, no-store')

  const renamed = (await api('PUT', `${url}/${m.id}`, { title: 'Meera didi', text: '' })).body.memories[0]
  assert.deepEqual([renamed.title, renamed.text], ['Meera didi', ''])
  assert.ok((await api('GET', photoPath(renamed))).bytes.equals(big), 'the photo stays when none is sent')

  const fresh = jpeg(500, 2)
  const replaced = (await api('PUT', `${url}/${m.id}`, memory({ photo: fresh.toString('base64') }))).body.memories[0]
  assert.notEqual(replaced.photoUrl, renamed.photoUrl)
  assert.ok((await api('GET', photoPath(replaced))).bytes.equals(fresh))

  assert.deepEqual((await api('DELETE', `${url}/${m.id}`)).body.memories, [])
  assert.equal(await MemoryItem.countDocuments({ _id: m.id }), 0)
  assert.equal((await api('GET', photoPath(m))).status, 404)
  const log = await AuditLog.find({ detail: m.id }).sort({ createdAt: 1 })
  assert.deepEqual(log.map((l) => l.action), ['memory.create', 'memory.update', 'memory.update', 'memory.delete'])
})

test('bad memories are rejected, and there is a limit per profile', async () => {
  const { api, id, url } = await caregiverWithPatient('m2@example.test')
  const bad = [
    { title: ' ' }, { title: 'x'.repeat(81) }, { text: 'x'.repeat(301) }, { photo: undefined }, { photo: '' }, { photo: 'not base64!' },
    { photo: Buffer.from('<svg onload="alert(1)">').toString('base64') }, { photo: jpeg(MAX_PHOTO_BYTES + 1).toString('base64') }, { extra: 1 },
  ]
  for (const b of bad) assert.equal((await api('POST', url, memory(b))).status, 400, JSON.stringify(b).slice(0, 80))

  const createdBy = new mongoose.Types.ObjectId()
  await MemoryItem.insertMany(Array.from({ length: 19 }, () => ({ patientId: id, createdBy, title: 'x', photo: jpeg(10) })))
  assert.equal((await api('POST', url, memory())).status, 201)
  assert.equal((await api('POST', url, memory())).status, 400)
})

test("memories are private to the profile's caregiver and go away with the profile", async () => {
  const owner = await caregiverWithPatient('m3@example.test')
  const other = await caregiverWithPatient('m4@example.test')
  const [m] = (await owner.api('POST', owner.url, memory())).body.memories
  for (const path of [owner.url, photoPath(m)]) {
    assert.equal((await client()('GET', path)).status, 401)
    assert.equal((await other.api('GET', path)).status, 404)
  }
  assert.equal((await other.api('POST', owner.url, memory())).status, 404)
  // Another caregiver's memory id under their own profile must not work either.
  assert.equal((await other.api('GET', `${other.url}/${m.id}/photo`)).status, 404)
  assert.equal((await other.api('PUT', `${other.url}/${m.id}`, { title: 'Mine' })).status, 404)
  assert.equal((await other.api('DELETE', `${other.url}/${m.id}`)).status, 404)

  await owner.api('DELETE', `/patients/${owner.id}`)
  assert.equal(await MemoryItem.countDocuments({ patientId: owner.id }), 0)
})
