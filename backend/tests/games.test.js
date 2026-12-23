// Needs MONGO_URI (backend/.env). Uses its own database `smriti_test_games`, never the main one.
import './helpers/env-games.js'
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { config } from '../src/config.js'
import { connectAndWipeTestDb } from './helpers/safe-db.js'
import { createApp } from '../src/app.js'
import { User } from '../src/models/User.js'
import { PatientProfile } from '../src/models/PatientProfile.js'
import { GameSession } from '../src/models/GameSession.js'
import { mailer } from '../src/lib/mailer.js'
import { buildSummary } from '../src/lib/summary.js'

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

async function caregiverWithPatient(email) {
  const api = client()
  await api('POST', '/auth/register', { displayName: 'Care Giver', email, password: 'password123', role: 'caregiver', consentAccepted: true })
  await User.updateOne({ email }, { emailVerified: true })
  const id = (await api('POST', '/patients', { displayName: 'Amma' })).body.patient.id
  return { api, id }
}

let n = 0
const session = (over = {}) => {
  const end = new Date()
  return {
    clientEventId: `evt-${Date.now()}-${++n}-aaaa`,
    gameKey: 'picture-matching',
    level: 1,
    startedAt: new Date(end.getTime() - 120_000).toISOString(),
    endedAt: end.toISOString(),
    outcome: 'completed',
    metrics: { attempts: 8, correct: 4, total: 4, hintsUsed: 0, skips: 0, durationSeconds: 120 },
    ...over,
  }
}

before(async () => {
  await connectAndWipeTestDb()
  await User.init()
  await PatientProfile.init()
  await GameSession.init()
  server = createApp().listen(0)
  base = `http://127.0.0.1:${server.address().port}/api/v1`
})
after(async () => {
  server.close()
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
})

test('saving a finished game stores it with a computed accuracy', async () => {
  const { api, id } = await caregiverWithPatient('g1@example.test')
  const r = await api('POST', `/patients/${id}/game-sessions`, session())
  assert.equal(r.status, 201)
  const stored = await GameSession.findOne({ patientId: id })
  assert.equal(stored.metrics.accuracy, 0.5) // 4 matches in 8 tries
  assert.equal(stored.outcome, 'completed')
})

test('Identify the Object sessions are accepted and stored under their own game key', async () => {
  const { api, id } = await caregiverWithPatient('g1b@example.test')
  const r = await api('POST', `/patients/${id}/game-sessions`, session({ gameKey: 'identify-object', level: 2, metrics: { attempts: 7, correct: 5, total: 5, hintsUsed: 1, skips: 0, durationSeconds: 90 } }))
  assert.equal(r.status, 201)
  const stored = await GameSession.findOne({ patientId: id, gameKey: 'identify-object' })
  assert.equal(stored.level, 2)
  assert.equal(Number(stored.metrics.accuracy.toFixed(2)), 0.71) // 5 right answers in 7 taps
})

test('Complete the Sequence sessions are accepted', async () => {
  const { api, id } = await caregiverWithPatient('g1c@example.test')
  const r = await api('POST', `/patients/${id}/game-sessions`, session({ gameKey: 'complete-sequence' }))
  assert.equal(r.status, 201)
  assert.equal(await GameSession.countDocuments({ patientId: id, gameKey: 'complete-sequence' }), 1)
})

test('sending the same session twice creates only one', async () => {
  const { api, id } = await caregiverWithPatient('g2@example.test')
  const s = session()
  assert.equal((await api('POST', `/patients/${id}/game-sessions`, s)).status, 201)
  const again = await api('POST', `/patients/${id}/game-sessions`, s)
  assert.equal(again.status, 200)
  assert.equal(again.body.duplicate, true)
  assert.equal(await GameSession.countDocuments({ patientId: id }), 1)
})

test('bad sessions are rejected', async () => {
  const { api, id } = await caregiverWithPatient('g3@example.test')
  const post = (over) => api('POST', `/patients/${id}/game-sessions`, session(over))
  assert.equal((await post({ gameKey: 'chess' })).status, 400)
  assert.equal((await post({ level: 9 })).status, 400)
  assert.equal((await post({ outcome: 'won' })).status, 400)
  assert.equal((await post({ metrics: { attempts: 1, correct: 5, total: 4, durationSeconds: 5 } })).status, 400)
  assert.equal((await post({ metrics: { attempts: 1, correct: 1, total: 4, durationSeconds: 99999 } })).status, 400)
  assert.equal((await post({ startedAt: '2030-01-01T00:00:00Z', endedAt: '2029-01-01T00:00:00Z' })).status, 400)
  assert.equal((await post({ endedAt: '2999-01-01T00:00:00Z' })).status, 400)
  assert.equal((await post({ extra: 1 })).status, 400)
  assert.equal(await GameSession.countDocuments({ patientId: id }), 0)
})

test("a caregiver cannot save to or read another caregiver's patient", async () => {
  const owner = await caregiverWithPatient('g4@example.test')
  const other = await caregiverWithPatient('g5@example.test')
  assert.equal((await other.api('POST', `/patients/${owner.id}/game-sessions`, session())).status, 404)
  assert.equal((await other.api('GET', `/patients/${owner.id}/summary`)).status, 404)
  assert.equal((await client()('POST', `/patients/${owner.id}/game-sessions`, session())).status, 401)
})

test('the same event id cannot be reused for a different patient', async () => {
  const a = await caregiverWithPatient('g6@example.test')
  const other = (await a.api('POST', '/patients', { displayName: 'Baba' })).body.patient.id
  const s = session()
  assert.equal((await a.api('POST', `/patients/${a.id}/game-sessions`, s)).status, 201)
  assert.equal((await a.api('POST', `/patients/${other}/game-sessions`, s)).status, 409)
})

test('summary counts this week, last week, completed, average minutes and per-day bars', async () => {
  const { api, id } = await caregiverWithPatient('g7@example.test')
  const daysAgo = (d) => new Date(Date.now() - d * 24 * 60 * 60 * 1000)
  const add = (d, over = {}) => {
    const end = daysAgo(d)
    return api('POST', `/patients/${id}/game-sessions`, session({ startedAt: new Date(end.getTime() - 240_000).toISOString(), endedAt: end.toISOString(), metrics: { attempts: 6, correct: 3, total: 3, durationSeconds: 240 }, ...over }))
  }
  await add(0)
  await add(0)
  await add(2, { outcome: 'stopped' })
  await add(9)
  const { summary } = (await api('GET', `/patients/${id}/summary?tz=0`)).body
  assert.equal(summary.thisWeek, 3)
  assert.equal(summary.lastWeek, 1)
  assert.equal(summary.completed, 2)
  assert.equal(summary.averageSeconds, 240)
  assert.equal(summary.days.length, 7)
  assert.equal(summary.days.at(-1).count, 2)
  assert.equal(JSON.stringify(summary).match(/diagnos|decline|score/i), null)
})

test('buildSummary uses the browser time zone for "today"', () => {
  // 23:30 UTC on 10 Dec is already 11 Dec in India (UTC+5:30, offset -330).
  const sessions = [{ endedAt: new Date('2026-12-10T23:30:00Z'), outcome: 'completed', metrics: { durationSeconds: 60 } }]
  const now = new Date('2026-12-10T23:45:00Z')
  assert.equal(buildSummary(sessions, now, 0).days.at(-1).date, '2026-12-10')
  assert.equal(buildSummary(sessions, now, -330).days.at(-1).date, '2026-12-11')
  assert.equal(buildSummary(sessions, now, -330).days.at(-1).count, 1)
})

test('deleting a profile deletes its play history', async () => {
  const { api, id } = await caregiverWithPatient('g8@example.test')
  await api('POST', `/patients/${id}/game-sessions`, session())
  assert.equal((await api('DELETE', `/patients/${id}`)).status, 204)
  assert.equal(await GameSession.countDocuments({ patientId: id }), 0)
})
