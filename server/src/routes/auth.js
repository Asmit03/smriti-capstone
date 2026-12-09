import { Router } from 'express'
import bcrypt from 'bcryptjs'
import rateLimit from 'express-rate-limit'
import { User } from '../models/User.js'
import { audit } from '../models/AuditLog.js'
import { requireAuth, setSessionCookie, clearSessionCookie } from '../middleware/auth.js'
import { parse, registerSchema, loginSchema, resetPasswordSchema, updateMeSchema } from '../validators/auth.js'
import { generateRecoveryCode, hashRecoveryCode, checkRecoveryCode } from '../lib/recovery.js'

const router = Router()

const CONSENT_TEXT_VERSION = 'v1.0'
// Used to keep login timing similar whether or not the email exists.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10)

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
})

// Stricter than sign-in: recovery codes are guessed against one account at a time.
const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
})

router.post('/auth/register', authLimiter, async (req, res) => {
  const data = parse(registerSchema, req.body, res)
  if (!data) return

  if (await User.exists({ email: data.email })) {
    return res.status(409).json({ error: 'An account with this email already exists', field: 'email' })
  }

  const recoveryCode = generateRecoveryCode()
  const user = await User.create({
    recoveryCodeHash: await hashRecoveryCode(recoveryCode),
    email: data.email,
    displayName: data.displayName,
    role: data.role,
    passwordHash: await bcrypt.hash(data.password, 12),
    consent: { acceptedAt: new Date(), textVersion: CONSENT_TEXT_VERSION },
  })
  await audit(req, { actorId: user._id, action: 'auth.register', outcome: 'success' })
  setSessionCookie(res, user)
  // The recovery code is shown to the person once and only its hash is kept.
  res.status(201).json({ user: user.toPublic(), recoveryCode })
})

router.post('/auth/login', authLimiter, async (req, res) => {
  const data = parse(loginSchema, req.body, res)
  if (!data) return

  const user = await User.findOne({ email: data.email }).select('+passwordHash')
  const ok = await bcrypt.compare(data.password, user?.passwordHash ?? DUMMY_HASH)

  if (!user || !ok || user.status !== 'active') {
    await audit(req, { actorId: user?._id, action: 'auth.login', outcome: 'failure' })
    // Same message for every failure, so emails can't be probed.
    return res.status(401).json({ error: 'Email or password is not correct' })
  }

  await audit(req, { actorId: user._id, action: 'auth.login', outcome: 'success' })
  setSessionCookie(res, user)
  res.json({ user: user.toPublic() })
})

router.post('/auth/reset-password', resetLimiter, async (req, res) => {
  const data = parse(resetPasswordSchema, req.body, res)
  if (!data) return

  const user = await User.findOne({ email: data.email }).select('+recoveryCodeHash')
  let ok = false
  if (user?.recoveryCodeHash) ok = await checkRecoveryCode(data.recoveryCode, user.recoveryCodeHash)
  else await bcrypt.compare('x', DUMMY_HASH) // keep timing similar when the account doesn't exist

  if (!user || !ok || user.status !== 'active') {
    await audit(req, { actorId: user?._id, action: 'auth.password_reset', outcome: 'failure' })
    return res.status(400).json({ error: 'The email or recovery code is not correct' })
  }

  // A recovery code works once: reset the password, rotate the code, and sign out every other session.
  const newRecoveryCode = generateRecoveryCode()
  user.passwordHash = await bcrypt.hash(data.newPassword, 12)
  user.recoveryCodeHash = await hashRecoveryCode(newRecoveryCode)
  user.passwordChangedAt = new Date()
  await user.save()
  await audit(req, { actorId: user._id, action: 'auth.password_reset', outcome: 'success' })
  clearSessionCookie(res)
  res.json({ recoveryCode: newRecoveryCode })
})

router.post('/auth/logout', (req, res) => {
  clearSessionCookie(res)
  res.status(204).end()
})

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user.toPublic() })
})

router.patch('/me', requireAuth, async (req, res) => {
  const data = parse(updateMeSchema, req.body, res)
  if (!data) return
  if (data.displayName) req.user.displayName = data.displayName
  if (data.preferences) {
    for (const [k, v] of Object.entries(data.preferences)) req.user.set(`preferences.${k}`, v)
  }
  await req.user.save()
  res.json({ user: req.user.toPublic() })
})

export default router
