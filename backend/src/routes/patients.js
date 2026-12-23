import { Router } from 'express'
import bcrypt from 'bcryptjs'
import rateLimit from 'express-rate-limit'
import { PatientProfile } from '../models/PatientProfile.js'
import { audit } from '../models/AuditLog.js'
import { requireAuth, requireRole, requireVerified } from '../middleware/auth.js'
import { parse, createPatientSchema, updatePatientSchema, verifyPinSchema, createGameSessionSchema, suggestionResponseSchema } from '../validators/auth.js'
import { GameSession } from '../models/GameSession.js'
import { gamesOff } from '../models/GameSetting.js'
import { SuggestionResponse } from '../models/SuggestionResponse.js'
import { CaregiverLink } from '../models/CaregiverLink.js'
import { Reminder, ReminderEvent } from '../models/Reminder.js'
import { MemoryItem } from '../models/MemoryItem.js'
import { loadMine } from '../lib/loadMine.js'
import memoryRoutes from './memories.js'
import reminderRoutes from './reminders.js'
import sharingRoutes from './sharing.js'
import { buildSummary } from '../lib/summary.js'
import { buildSuggestion, DECLINE_HOURS, RULE_VERSION, SUGGESTION_DAYS } from '../lib/suggestion.js'

const router = Router()
router.use('/patients', requireAuth, requireRole('caregiver'), requireVerified)
// After the line above, so these have the same sign-in checks.
router.use(sharingRoutes)
router.use(reminderRoutes)
router.use(memoryRoutes)

// A 4-digit PIN has only 10,000 combinations, so guessing is limited per client.
const pinLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many PIN attempts. Please wait a few minutes and try again.' },
})

router.get('/patients', async (req, res) => {
  const list = await PatientProfile.find({ caregivers: req.user._id }).select('+pinHash').sort({ createdAt: 1 })
  res.json({ patients: list.map((p) => p.toPublic(p.pinHash, req.user._id)) })
})

router.post('/patients', async (req, res) => {
  const data = parse(createPatientSchema, req.body, res)
  if (!data) return
  if ((await PatientProfile.countDocuments({ caregivers: req.user._id })) >= 20) {
    return res.status(400).json({ error: 'You can add up to 20 profiles' })
  }
  const profile = await PatientProfile.create({
    displayName: data.displayName,
    avatar: data.avatar,
    pinHash: data.pin ? await bcrypt.hash(data.pin, 10) : undefined,
    caregivers: [req.user._id],
    createdBy: req.user._id,
  })
  await audit(req, { actorId: req.user._id, action: 'patient.create', outcome: 'success', detail: profile._id.toString() })
  res.status(201).json({ patient: profile.toPublic(data.pin, req.user._id) })
})

router.patch('/patients/:id', async (req, res) => {
  const profile = await loadMine(req, res)
  if (!profile) return
  const data = parse(updatePatientSchema, req.body, res)
  if (!data) return
  if (data.displayName !== undefined) profile.displayName = data.displayName
  if (data.avatar !== undefined) profile.avatar = data.avatar
  if (data.pin === null) profile.pinHash = undefined
  else if (data.pin !== undefined) profile.pinHash = await bcrypt.hash(data.pin, 10)
  await profile.save()
  await audit(req, { actorId: req.user._id, action: 'patient.update', outcome: 'success', detail: profile._id.toString() })
  res.json({ patient: profile.toPublic(profile.pinHash, req.user._id) })
})

// Only the caregiver who created the profile can delete it.
router.delete('/patients/:id', async (req, res) => {
  const profile = await loadMine(req, res)
  if (!profile) return
  if (!profile.createdBy.equals(req.user._id)) {
    return res.status(403).json({ error: 'Only the caregiver who created this profile can delete it' })
  }
  await GameSession.deleteMany({ patientId: profile._id }) // their play history goes with the profile
  await SuggestionResponse.deleteMany({ patientId: profile._id })
  await ReminderEvent.deleteMany({ patientId: profile._id })
  await Reminder.deleteMany({ patientId: profile._id })
  await MemoryItem.deleteMany({ patientId: profile._id })
  await CaregiverLink.deleteMany({ patientId: profile._id })
  await profile.deleteOne()
  await audit(req, { actorId: req.user._id, action: 'patient.delete', outcome: 'success', detail: profile._id.toString() })
  res.status(204).end()
})

// Checks the PIN for opening a profile on a shared device. Profiles without a PIN open freely.
router.post('/patients/:id/verify-pin', pinLimiter, async (req, res) => {
  const profile = await loadMine(req, res)
  if (!profile) return
  const data = parse(verifyPinSchema, req.body, res)
  if (!data) return
  if (profile.pinHash && !(await bcrypt.compare(data.pin, profile.pinHash))) {
    await audit(req, { actorId: req.user._id, action: 'patient.pin', outcome: 'failure', detail: profile._id.toString() })
    return res.status(401).json({ error: 'That PIN is not correct', field: 'pin' })
  }
  res.json({ ok: true })
})

// Saves one finished game. Safe to send twice: the same clientEventId returns the stored session
// instead of creating a second one.
router.post('/patients/:id/game-sessions', async (req, res) => {
  const profile = await loadMine(req, res)
  if (!profile) return
  const data = parse(createGameSessionSchema, req.body, res)
  if (!data) return

  const existing = await GameSession.findOne({ clientEventId: data.clientEventId })
  if (existing) {
    return existing.patientId.equals(profile._id)
      ? res.status(200).json({ saved: true, duplicate: true })
      : res.status(409).json({ error: 'That session id is already used' })
  }

  const { metrics } = data
  await GameSession.create({
    ...data,
    patientId: profile._id,
    recordedBy: req.user._id,
    metrics: { ...metrics, accuracy: metrics.attempts ? Math.min(1, metrics.correct / metrics.attempts) : 0 },
  })
  res.status(201).json({ saved: true })
})

// Play history for the caregiver, newest first, one page at a time. Pass the last `endedAt` as `before` for the next page.
const HISTORY_PAGE = 20
router.get('/patients/:id/game-sessions', async (req, res) => {
  const profile = await loadMine(req, res)
  if (!profile) return
  const before = req.query.before === undefined ? null : new Date(String(req.query.before))
  if (before && Number.isNaN(before.getTime())) return res.status(400).json({ error: 'That date is not valid' })
  const found = await GameSession.find({ patientId: profile._id, ...(before && { endedAt: { $lt: before } }) })
    .sort({ endedAt: -1 })
    .limit(HISTORY_PAGE + 1)
    .select('gameKey level endedAt outcome metrics')
  res.json({
    sessions: found.slice(0, HISTORY_PAGE).map((s) => ({
      id: s._id.toString(),
      gameKey: s.gameKey,
      level: s.level,
      endedAt: s.endedAt,
      outcome: s.outcome,
      durationSeconds: s.metrics.durationSeconds,
      hintsUsed: s.metrics.hintsUsed,
    })),
    more: found.length > HISTORY_PAGE,
  })
})

// Last 7 days of participation for the dashboard. `tz` is the browser's Date.getTimezoneOffset().
router.get('/patients/:id/summary', async (req, res) => {
  const profile = await loadMine(req, res)
  if (!profile) return
  const tz = Number.isFinite(Number(req.query.tz)) ? Math.max(-840, Math.min(840, Number(req.query.tz))) : 0
  const since = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000)
  const sessions = await GameSession.find({ patientId: profile._id, endedAt: { $gte: since } }).select('endedAt outcome metrics.durationSeconds')
  res.json({ summary: buildSummary(sessions, new Date(), tz) })
})

async function currentSuggestion(patientId) {
  const hoursAgo = (h) => new Date(Date.now() - h * 60 * 60 * 1000)
  const [sessions, declined, off] = await Promise.all([
    GameSession.find({ patientId, endedAt: { $gte: hoursAgo(SUGGESTION_DAYS * 24) } }).sort({ endedAt: -1 }).select('gameKey level outcome metrics'),
    SuggestionResponse.distinct('gameKey', { patientId, response: 'declined', createdAt: { $gte: hoursAgo(DECLINE_HOURS) } }),
    gamesOff(),
  ])
  return buildSuggestion(sessions, declined, off)
}

// One optional idea for what to play next, with the rule and the plain-language reason behind it.
router.get('/patients/:id/suggestions/current', async (req, res) => {
  const profile = await loadMine(req, res)
  if (!profile) return
  res.json({ suggestion: await currentSuggestion(profile._id) })
})

// Stores "Try it" or "Not today" and answers with the next suggestion (null when there is nothing left to offer).
router.post('/patients/:id/suggestions/responses', async (req, res) => {
  const profile = await loadMine(req, res)
  if (!profile) return
  const data = parse(suggestionResponseSchema, req.body, res)
  if (!data) return
  await SuggestionResponse.create({ ...data, ruleVersion: RULE_VERSION, patientId: profile._id })
  res.status(201).json({ suggestion: await currentSuggestion(profile._id) })
})

export default router
