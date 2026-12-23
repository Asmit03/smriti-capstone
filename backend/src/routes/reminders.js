import { Router } from 'express'
import mongoose from 'mongoose'
import { Reminder, ReminderEvent } from '../models/Reminder.js'
import { audit } from '../models/AuditLog.js'
import { loadMine } from '../lib/loadMine.js'
import { addDays, buildReminders, localNow, occursOn, SNOOZE_MINUTES } from '../lib/reminders.js'
import { parse, reminderSchema, reminderActionSchema } from '../validators/auth.js'

// Mounted inside patients.js, which already requires a signed-in, verified caregiver.
const router = Router()
const MAX_REMINDERS = 30

async function sendReminders(res, patientId, status = 200) {
  const since = addDays(new Date().toISOString().slice(0, 10), -8) // a spare day, for any time zone
  const [reminders, events] = await Promise.all([
    Reminder.find({ patientId, status: 'active' }),
    ReminderEvent.find({ patientId, day: { $gte: since } }),
  ])
  res.status(status).json(buildReminders(reminders, events))
}

async function loadReminder(req, res, patientId) {
  const { reminderId } = req.params
  const reminder = mongoose.isValidObjectId(reminderId)
    ? await Reminder.findOne({ _id: reminderId, patientId, status: 'active' })
    : null
  if (!reminder) res.status(404).json({ error: 'Reminder not found' })
  return reminder
}

// A one-time reminder must still be ahead. Sends 400 and returns true when it is not.
function alreadyPassed(data, res) {
  const now = localNow(data.timezone)
  if (!data.date || `${data.date} ${data.time}` >= `${now.day} ${now.time}`) return false
  res.status(400).json({ error: 'That time has already passed. Please choose a later one.', field: 'date' })
  return true
}

// Every route answers with the whole up-to-date list, so the screen never has to guess.
router.get('/patients/:id/reminders', async (req, res) => {
  const profile = await loadMine(req, res)
  if (profile) await sendReminders(res, profile._id)
})

router.post('/patients/:id/reminders', async (req, res) => {
  const profile = await loadMine(req, res)
  if (!profile) return
  const data = parse(reminderSchema, req.body, res)
  if (!data || alreadyPassed(data, res)) return
  if ((await Reminder.countDocuments({ patientId: profile._id, status: 'active' })) >= MAX_REMINDERS) {
    return res.status(400).json({ error: `You can have up to ${MAX_REMINDERS} reminders. Please remove one first.` })
  }
  const reminder = await Reminder.create({ ...data, patientId: profile._id, createdBy: req.user._id, scheduledFrom: new Date() })
  await audit(req, { actorId: req.user._id, action: 'reminder.create', outcome: 'success', detail: reminder._id.toString() })
  await sendReminders(res, profile._id, 201)
})

router.put('/patients/:id/reminders/:reminderId', async (req, res) => {
  const profile = await loadMine(req, res)
  if (!profile) return
  const reminder = await loadReminder(req, res, profile._id)
  if (!reminder) return
  const data = parse(reminderSchema, req.body, res)
  if (!data) return
  const schedule = (r) => JSON.stringify([r.time, r.timezone, r.date, [...r.days]])
  if (schedule(data) !== schedule(reminder)) {
    if (alreadyPassed(data, res)) return
    // A new time starts fresh: today's earlier answer was about the old one.
    await ReminderEvent.deleteOne({ reminderId: reminder._id, day: localNow(data.timezone).day })
    reminder.scheduledFrom = new Date()
  }
  reminder.set(data)
  await reminder.save()
  await audit(req, { actorId: req.user._id, action: 'reminder.update', outcome: 'success', detail: reminder._id.toString() })
  await sendReminders(res, profile._id)
})

// Removing archives it: the patient and caregiver no longer see it, but the record stays.
router.delete('/patients/:id/reminders/:reminderId', async (req, res) => {
  const profile = await loadMine(req, res)
  if (!profile) return
  const reminder = await loadReminder(req, res, profile._id)
  if (!reminder) return
  reminder.status = 'archived'
  await reminder.save()
  await audit(req, { actorId: req.user._id, action: 'reminder.archive', outcome: 'success', detail: reminder._id.toString() })
  await sendReminders(res, profile._id)
})

// The patient's answer. `day` is the day shown on their screen, so a page left open overnight cannot
// mark the next day's reminder.
router.post('/patients/:id/reminders/:reminderId/action', async (req, res) => {
  const profile = await loadMine(req, res)
  if (!profile) return
  const reminder = await loadReminder(req, res, profile._id)
  if (!reminder) return
  const data = parse(reminderActionSchema, req.body, res)
  if (!data) return
  const { day } = localNow(reminder.timezone)
  if (data.day !== day || !occursOn(reminder, day)) {
    return res.status(409).json({ error: 'That reminder is not for today any more' })
  }
  const state = { done: 'done', dismiss: 'dismissed', snooze: 'snoozed' }[data.action]
  const snoozedUntil = state === 'snoozed' ? new Date(Date.now() + SNOOZE_MINUTES * 60 * 1000) : null
  try {
    // "Done" is final: when it is already done nothing matches, and the unique index refuses a second one.
    await ReminderEvent.updateOne(
      { reminderId: reminder._id, day, state: { $ne: 'done' } },
      { $set: { state, snoozedUntil }, $setOnInsert: { patientId: profile._id } },
      { upsert: true },
    )
  } catch (err) {
    if (err.code !== 11000) throw err
  }
  await sendReminders(res, profile._id)
})

export default router
