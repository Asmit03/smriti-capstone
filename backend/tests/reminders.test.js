// Needs MONGO_URI (backend/.env). Uses its own database `smriti_test_reminders`, never the main one.
import './helpers/env-reminders.js'
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { config } from '../src/config.js'
import { connectAndWipeTestDb } from './helpers/safe-db.js'
import { createApp } from '../src/app.js'
import { User } from '../src/models/User.js'
import { PatientProfile } from '../src/models/PatientProfile.js'
import { Reminder, ReminderEvent } from '../src/models/Reminder.js'
import { AuditLog } from '../src/models/AuditLog.js'
import { mailer } from '../src/lib/mailer.js'
import { addDays, buildReminders, localNow } from '../src/lib/reminders.js'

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
  return { api, id, url: `/patients/${id}/reminders` }
}

const TZ = 'Asia/Kolkata'
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6]
const water = (over = {}) => ({ title: 'Have a glass of water', time: '10:00', timezone: TZ, days: EVERY_DAY, ...over })

before(async () => {
  await connectAndWipeTestDb()
  await Promise.all([User.init(), PatientProfile.init(), Reminder.init(), ReminderEvent.init()])
  server = createApp().listen(0)
  base = `http://127.0.0.1:${server.address().port}/api/v1`
})
after(async () => {
  server.close()
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
})

// ---- the schedule rules (no database). 24 Dec 2026 is a Thursday; 04:30 UTC is 10:00 in India.
const at = (iso) => new Date(iso)
const rem = (over = {}) => ({ _id: 'r1', title: 'Water', note: '', time: '10:00', timezone: TZ, days: EVERY_DAY, date: null, scheduledFrom: at('2026-12-01T00:00:00Z'), ...over })
const stateAt = (now, r = rem(), events = []) => buildReminders([r], events, at(now)).reminders[0].today?.state

test('a reminder becomes due at its own local time', () => {
  assert.deepEqual(localNow(TZ, at('2026-12-23T19:00:00Z')), { day: '2026-12-24', time: '00:30' })
  assert.equal(stateAt('2026-12-24T04:29:00Z'), 'upcoming')
  assert.equal(stateAt('2026-12-24T04:30:00Z'), 'due')
  assert.equal(stateAt('2026-12-24T14:00:00Z', rem({ timezone: 'America/New_York' })), 'upcoming', '09:00 there')
  assert.equal(stateAt('2026-12-24T15:00:00Z', rem({ timezone: 'America/New_York' })), 'due', '10:00 there')
})

test('weekday and one-time reminders appear only on their day', () => {
  const now = '2026-12-24T05:00:00Z'
  assert.equal(stateAt(now, rem({ days: [4] })), 'due')
  assert.equal(stateAt(now, rem({ days: [1, 5] })), undefined)
  assert.equal(stateAt(now, rem({ days: [], date: '2026-12-24' })), 'due')
  assert.equal(stateAt(now, rem({ days: [], date: '2026-12-25' })), undefined)
})

test('a new reminder does not start as late', () => {
  assert.equal(stateAt('2026-12-24T09:00:00Z', rem({ scheduledFrom: at('2026-12-24T08:00:00Z') })), undefined)
  assert.equal(stateAt('2026-12-25T09:00:00Z', rem({ scheduledFrom: at('2026-12-24T08:00:00Z') })), 'due')
})

test('answers change the state for that day only, and a snooze comes back', () => {
  const now = '2026-12-24T05:00:00Z'
  const ev = (state, over = {}) => [{ reminderId: 'r1', day: '2026-12-24', state, ...over }]
  assert.equal(stateAt(now, rem(), ev('done')), 'done')
  assert.equal(stateAt(now, rem(), ev('dismissed')), 'dismissed')
  assert.equal(stateAt(now, rem(), ev('snoozed', { snoozedUntil: at('2026-12-24T05:10:00Z') })), 'snoozed')
  assert.equal(stateAt(now, rem(), ev('snoozed', { snoozedUntil: at('2026-12-24T04:59:00Z') })), 'due')
  assert.equal(stateAt('2026-12-25T05:00:00Z', rem(), ev('done')), 'due')
})

test('the week counts seven days, without times that have not come yet', () => {
  const done = [{ reminderId: 'r1', day: '2026-12-23', state: 'done' }, { reminderId: 'r1', day: '2026-12-22', state: 'dismissed' }, { reminderId: 'r1', day: '2026-12-10', state: 'done' }]
  assert.deepEqual(buildReminders([rem()], done, at('2026-12-24T04:00:00Z')).week, { done: 1, total: 6 })
  assert.deepEqual(buildReminders([rem()], done, at('2026-12-24T05:00:00Z')).week, { done: 1, total: 7 })
  assert.deepEqual(buildReminders([rem({ scheduledFrom: at('2026-12-23T00:00:00Z') })], done, at('2026-12-24T05:00:00Z')).week, { done: 1, total: 2 })
})

// ---- the API
test('a caregiver adds, edits and removes a reminder, and each change is in the audit log', async () => {
  const { api, id, url } = await caregiverWithPatient('r1@example.test')
  const created = await api('POST', url, water({ note: 'A small one is fine', days: [3, 1, 1] }))
  assert.equal(created.status, 201)
  const [r] = created.body.reminders
  assert.deepEqual([r.title, r.note, r.time, r.days], ['Have a glass of water', 'A small one is fine', '10:00', [1, 3]])

  const edited = await api('PUT', `${url}/${r.id}`, water({ title: 'Lunch', time: '13:00' }))
  assert.equal(edited.status, 200)
  assert.deepEqual([edited.body.reminders[0].title, edited.body.reminders[0].time], ['Lunch', '13:00'])

  assert.deepEqual((await api('DELETE', `${url}/${r.id}`)).body.reminders, [])
  assert.equal((await Reminder.findById(r.id)).status, 'archived')
  assert.equal((await api('PUT', `${url}/${r.id}`, water())).status, 404)
  const log = await AuditLog.find({ detail: r.id }).sort({ createdAt: 1 })
  assert.deepEqual(log.map((l) => l.action), ['reminder.create', 'reminder.update', 'reminder.archive'])
  assert.equal(await Reminder.countDocuments({ patientId: id }), 1)
})

test('bad reminders are rejected', async () => {
  const { api, url } = await caregiverWithPatient('r2@example.test')
  const { day } = localNow(TZ)
  const bad = [
    { title: '  ' }, { title: 'x'.repeat(81) }, { time: '25:00' }, { time: '9:00' }, { timezone: 'Mars/Base' }, { days: [] }, { days: [7] },
    { date: addDays(day, 1) }, { days: [], date: '2030-02-30' }, { days: [], date: addDays(day, -1) }, { extra: 1 },
  ]
  for (const b of bad) assert.equal((await api('POST', url, water(b))).status, 400, JSON.stringify(b))
  assert.equal((await api('POST', url, water({ days: [], date: addDays(day, 1) }))).status, 201)
})

// Makes the reminder due now: midnight every day, set up long ago.
async function dueReminder(api, url) {
  const [r] = (await api('POST', url, water({ time: '00:00' }))).body.reminders
  await Reminder.updateOne({ _id: r.id }, { scheduledFrom: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) })
  return r.id
}

test('the patient can snooze, then mark done; done is final and counted once', async () => {
  const { api, url } = await caregiverWithPatient('r3@example.test')
  const rid = await dueReminder(api, url)
  const { day } = localNow(TZ)
  const act = (action, d = day) => api('POST', `${url}/${rid}/action`, { action, day: d })
  assert.equal((await api('GET', url)).body.reminders[0].today.state, 'due')
  assert.equal((await act('snooze')).body.reminders[0].today.state, 'snoozed')
  assert.equal((await act('dismiss')).body.reminders[0].today.state, 'dismissed')
  const done = await act('done')
  assert.equal(done.body.reminders[0].today.state, 'done')
  assert.deepEqual(done.body.week, { done: 1, total: 7 })
  assert.equal((await act('dismiss')).body.reminders[0].today.state, 'done')
  assert.equal(await ReminderEvent.countDocuments({ reminderId: rid }), 1)
  assert.equal((await act('done', addDays(day, -1))).status, 409, 'a screen left open since yesterday')
  assert.equal((await act('explode')).status, 400)

  // A new title keeps today's answer; a new time starts fresh.
  assert.equal((await api('PUT', `${url}/${rid}`, water({ time: '00:00', title: 'Tea' }))).body.reminders[0].today.state, 'done')
  await api('PUT', `${url}/${rid}`, water({ time: '23:59' }))
  assert.equal(await ReminderEvent.countDocuments({ reminderId: rid }), 0)
})

test("reminders are private to the profile's caregiver and go away with the profile", async () => {
  const owner = await caregiverWithPatient('r4@example.test')
  const other = await caregiverWithPatient('r5@example.test')
  const rid = await dueReminder(owner.api, owner.url)
  const { day } = localNow(TZ)
  assert.equal((await client()('GET', owner.url)).status, 401)
  assert.equal((await other.api('GET', owner.url)).status, 404)
  assert.equal((await other.api('POST', owner.url, water())).status, 404)
  // Another caregiver's reminder id under their own profile must not work either.
  assert.equal((await other.api('PUT', `${other.url}/${rid}`, water())).status, 404)
  assert.equal((await other.api('DELETE', `${other.url}/${rid}`)).status, 404)
  assert.equal((await other.api('POST', `${other.url}/${rid}/action`, { action: 'done', day })).status, 404)

  await owner.api('POST', `${owner.url}/${rid}/action`, { action: 'done', day })
  await owner.api('DELETE', `/patients/${owner.id}`)
  assert.equal(await Reminder.countDocuments({ patientId: owner.id }), 0)
  assert.equal(await ReminderEvent.countDocuments({ patientId: owner.id }), 0)
})
