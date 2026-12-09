import { Router } from 'express'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import rateLimit from 'express-rate-limit'
import { PatientProfile } from '../models/PatientProfile.js'
import { audit } from '../models/AuditLog.js'
import { requireAuth, requireRole, requireVerified } from '../middleware/auth.js'
import { parse, createPatientSchema, updatePatientSchema, verifyPinSchema } from '../validators/auth.js'

const router = Router()
router.use('/patients', requireAuth, requireRole('caregiver'), requireVerified)

// A 4-digit PIN has only 10,000 combinations, so guessing is limited per client.
const pinLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many PIN attempts. Please wait a few minutes and try again.' },
})

// Loads a profile the signed-in caregiver may access, or sends 404 (same answer whether it
// does not exist or belongs to someone else, so ids can't be probed).
async function loadMine(req, res) {
  const { id } = req.params
  const profile = mongoose.isValidObjectId(id)
    ? await PatientProfile.findOne({ _id: id, caregivers: req.user._id }).select('+pinHash')
    : null
  if (!profile) {
    res.status(404).json({ error: 'Profile not found' })
    return null
  }
  return profile
}

router.get('/patients', async (req, res) => {
  const list = await PatientProfile.find({ caregivers: req.user._id }).select('+pinHash').sort({ createdAt: 1 })
  res.json({ patients: list.map((p) => p.toPublic(p.pinHash)) })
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
  res.status(201).json({ patient: profile.toPublic(data.pin) })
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
  res.json({ patient: profile.toPublic(profile.pinHash) })
})

// Only the caregiver who created the profile can delete it.
router.delete('/patients/:id', async (req, res) => {
  const profile = await loadMine(req, res)
  if (!profile) return
  if (!profile.createdBy.equals(req.user._id)) {
    return res.status(403).json({ error: 'Only the caregiver who created this profile can delete it' })
  }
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

export default router
