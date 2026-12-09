import { Router } from 'express'
import bcrypt from 'bcryptjs'
import rateLimit from 'express-rate-limit'
import { User } from '../models/User.js'
import { audit } from '../models/AuditLog.js'
import { requireAuth, setSessionCookie, clearSessionCookie } from '../middleware/auth.js'
import { parse, registerSchema, loginSchema, updateMeSchema } from '../validators/auth.js'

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

router.post('/auth/register', authLimiter, async (req, res) => {
  const data = parse(registerSchema, req.body, res)
  if (!data) return

  if (await User.exists({ email: data.email })) {
    return res.status(409).json({ error: 'An account with this email already exists', field: 'email' })
  }

  const user = await User.create({
    email: data.email,
    displayName: data.displayName,
    role: data.role,
    passwordHash: await bcrypt.hash(data.password, 12),
    consent: { acceptedAt: new Date(), textVersion: CONSENT_TEXT_VERSION },
  })
  await audit(req, { actorId: user._id, action: 'auth.register', outcome: 'success' })
  setSessionCookie(res, user)
  res.status(201).json({ user: user.toPublic() })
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
