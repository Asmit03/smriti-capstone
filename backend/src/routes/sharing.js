import { createHash, randomInt } from 'node:crypto'
import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { audit } from '../models/AuditLog.js'
import { CaregiverLink } from '../models/CaregiverLink.js'
import { PatientProfile } from '../models/PatientProfile.js'
import { User } from '../models/User.js'
import { loadMine } from '../lib/loadMine.js'
import { parse, createInviteSchema, joinSchema } from '../validators/auth.js'

// Sharing a patient with another caregiver. Mounted inside patients.js, after its sign-in checks.
const router = Router()

const INVITE_HOURS = 48
const MAX_CAREGIVERS = 5
const SHARE_TEXT_VERSION = 'share-v1.0' // change it when the consent wording in SharePanel.jsx changes
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // no 0/O or 1/I/L, so a code can be read out loud

const newCode = () => Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join('')
const hash = (code) => createHash('sha256').update(code).digest('hex')

const joinLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many tries. Please wait a few minutes and try again.' },
})

async function loadOwned(req, res) {
  const profile = await loadMine(req, res)
  if (!profile || profile.createdBy.equals(req.user._id)) return profile
  res.status(403).json({ error: 'Only the caregiver who created this profile can share it' })
  return null
}

const cancelPending = (patientId, endedBy) =>
  CaregiverLink.updateMany({ patientId, status: 'pending' }, { $set: { status: 'ended', endedAt: new Date(), endedBy }, $unset: { codeHash: 1 } })

async function sharingView(profile, me) {
  const [people, links] = await Promise.all([
    User.find({ _id: { $in: profile.caregivers } }).select('displayName'),
    CaregiverLink.find({ patientId: profile._id, status: { $in: ['pending', 'active'] } }),
  ])
  const pending = links.find((l) => l.status === 'pending' && l.expiresAt > new Date())
  return {
    people: people.map((u) => {
      const link = links.find((l) => l.status === 'active' && u._id.equals(l.caregiverId))
      return {
        id: u._id.toString(),
        name: u.displayName,
        isYou: u._id.equals(me),
        isOwner: u._id.equals(profile.createdBy),
        since: link?.acceptedAt || null,
        consentBy: link?.consent.givenBy || null,
      }
    }),
    inviteExpiresAt: pending?.expiresAt || null,
  }
}

router.get('/patients/:id/sharing', async (req, res) => {
  const profile = await loadMine(req, res)
  if (profile) res.json(await sharingView(profile, req.user._id))
})

// Records the consent and makes a one-time code. A new code replaces the one before it.
router.post('/patients/:id/sharing/invite', async (req, res) => {
  const profile = await loadOwned(req, res)
  if (!profile) return
  const data = parse(createInviteSchema, req.body, res)
  if (!data) return
  if (profile.caregivers.length >= MAX_CAREGIVERS) {
    return res.status(400).json({ error: `A profile can have up to ${MAX_CAREGIVERS} caregivers` })
  }
  await cancelPending(profile._id, req.user._id)
  const code = newCode()
  await CaregiverLink.create({
    patientId: profile._id,
    invitedBy: req.user._id,
    consent: { givenBy: data.consentBy, recordedAt: new Date(), textVersion: SHARE_TEXT_VERSION },
    codeHash: hash(code),
    expiresAt: new Date(Date.now() + INVITE_HOURS * 60 * 60 * 1000),
  })
  await audit(req, { actorId: req.user._id, action: 'share.invite', outcome: 'success', detail: profile._id.toString() })
  res.status(201).json({ code, ...(await sharingView(profile, req.user._id)) })
})

router.delete('/patients/:id/sharing/invite', async (req, res) => {
  const profile = await loadOwned(req, res)
  if (!profile) return
  await cancelPending(profile._id, req.user._id)
  await audit(req, { actorId: req.user._id, action: 'share.cancel', outcome: 'success', detail: profile._id.toString() })
  res.json(await sharingView(profile, req.user._id))
})

router.post('/patients/join', joinLimiter, async (req, res) => {
  const data = parse(joinSchema, req.body, res)
  if (!data) return
  const me = req.user._id
  const usable = { codeHash: hash(data.code), status: 'pending', expiresAt: { $gt: new Date() } }
  const refuse = async () => {
    await audit(req, { actorId: me, action: 'share.accept', outcome: 'failure' })
    res.status(400).json({ error: 'That code does not work. It may have been used or be too old. Please ask for a new one.', field: 'code' })
  }

  const invite = await CaregiverLink.findOne(usable)
  const profile = invite && (await PatientProfile.findById(invite.patientId))
  if (!profile) return refuse()
  if (profile.caregivers.some((c) => c.equals(me))) {
    return res.status(400).json({ error: `You already have access to ${profile.displayName}`, field: 'code' })
  }
  if ((await PatientProfile.countDocuments({ caregivers: me })) >= 20) {
    return res.status(400).json({ error: 'You can have up to 20 profiles' })
  }
  // The update only matches while the invite is still pending, so two people cannot use one code.
  const link = await CaregiverLink.findOneAndUpdate(
    { _id: invite._id, ...usable },
    { $set: { status: 'active', caregiverId: me, acceptedAt: new Date() }, $unset: { codeHash: 1 } },
  )
  if (!link) return refuse()
  await PatientProfile.updateOne({ _id: profile._id }, { $addToSet: { caregivers: me } })
  await audit(req, { actorId: me, action: 'share.accept', outcome: 'success', detail: profile._id.toString() })
  res.status(201).json({ name: profile.displayName })
})

// The creator removes someone, or a caregiver leaves. Access ends with this request: every route reads `caregivers`.
router.delete('/patients/:id/sharing/people/:userId', async (req, res) => {
  const profile = await loadMine(req, res)
  if (!profile) return
  const me = req.user._id
  const { userId } = req.params
  if (!profile.createdBy.equals(me) && !me.equals(userId)) {
    return res.status(403).json({ error: 'Only the caregiver who created this profile can remove someone' })
  }
  if (profile.createdBy.equals(userId)) return res.status(400).json({ error: 'The caregiver who created this profile cannot be removed' })
  if (!profile.caregivers.some((c) => c.equals(userId))) return res.status(404).json({ error: 'That person does not have access' })
  await PatientProfile.updateOne({ _id: profile._id }, { $pull: { caregivers: userId } })
  await CaregiverLink.updateMany(
    { patientId: profile._id, caregiverId: userId, status: 'active' },
    { $set: { status: 'ended', endedAt: new Date(), endedBy: me } },
  )
  await audit(req, { actorId: me, action: 'share.end', outcome: 'success', detail: profile._id.toString() })
  res.status(204).end()
})

export default router
