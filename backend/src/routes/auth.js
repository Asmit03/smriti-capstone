import { Router } from 'express'
import bcrypt from 'bcryptjs'
import rateLimit from 'express-rate-limit'
import { User } from '../models/User.js'
import { audit } from '../models/AuditLog.js'
import { requireAuth, setSessionCookie, clearSessionCookie } from '../middleware/auth.js'
import { parse, registerSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema, googleSchema, updateMeSchema, verifyEmailSchema } from '../validators/auth.js'
import { issueVerification, MAX_ATTEMPTS, RESEND_SECONDS } from '../lib/verification.js'
import { config } from '../config.js'
import { googleAuth } from '../lib/google.js'
import { issuePasswordReset, findByResetToken, clearPasswordReset, recentlySent } from '../lib/passwordReset.js'
import { demoBlocked } from '../lib/demo.js'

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

// Stricter than sign-in. Used for requests that send an email (verification codes, reset links).
const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
})

// Separate budget for using a reset link, so asking for links cannot lock someone out of using one.
const resetUseLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
})

router.post('/auth/register', authLimiter, async (req, res) => {
  const data = parse(registerSchema, req.body, res)
  if (!data) return

  if (demoBlocked(data.email)) {
    return res.status(400).json({ error: 'Please use a real email address', field: 'email' })
  }
  if (await User.exists({ email: data.email })) {
    return res.status(409).json({ error: 'An account with this email already exists', field: 'email' })
  }

  const user = await User.create({
    email: data.email,
    displayName: data.displayName,
    role: data.role,
    emailVerified: false,
    passwordHash: await bcrypt.hash(data.password, 12),
    consent: { acceptedAt: new Date(), textVersion: CONSENT_TEXT_VERSION },
  })
  await audit(req, { actorId: user._id, action: 'auth.register', outcome: 'success' })
  setSessionCookie(res, user)
  // If email is down the account still exists; the person can ask for a new code on the verify page.
  try {
    await issueVerification(user)
  } catch (err) {
    console.error('could not send verification email:', err.message)
  }
  res.status(201).json({ user: user.toPublic() })
})

// Confirms the 6-digit code that was emailed. Wrong guesses are counted, and after MAX_ATTEMPTS
// the code is dead and a new one must be requested, so a 6-digit code can't be brute-forced.
router.post('/auth/verify-email', requireAuth, authLimiter, async (req, res) => {
  const data = parse(verifyEmailSchema, req.body, res)
  if (!data) return
  const user = await User.findById(req.user._id).select('+emailVerifyHash')
  if (user.emailVerified) return res.json({ user: user.toPublic() })

  const usable = user.emailVerifyHash && user.emailVerifyExpires > new Date() && user.emailVerifyAttempts < MAX_ATTEMPTS
  if (!usable) {
    return res.status(400).json({ error: 'That code has expired. Please ask for a new one.', code: 'code_expired' })
  }
  if (!(await bcrypt.compare(data.code, user.emailVerifyHash))) {
    user.emailVerifyAttempts += 1
    await user.save()
    await audit(req, { actorId: user._id, action: 'auth.verify_email', outcome: 'failure' })
    return res.status(400).json({ error: 'That code is not correct', field: 'code' })
  }
  user.emailVerified = true
  user.set('emailVerifyHash', undefined)
  user.set('emailVerifyExpires', undefined)
  user.emailVerifyAttempts = 0
  await user.save()
  await audit(req, { actorId: user._id, action: 'auth.verify_email', outcome: 'success' })
  res.json({ user: user.toPublic() })
})

router.post('/auth/resend-verification', requireAuth, resetLimiter, async (req, res) => {
  const user = req.user
  if (user.emailVerified) return res.json({ user: user.toPublic() })
  const wait = user.emailVerifySentAt ? RESEND_SECONDS - (Date.now() - user.emailVerifySentAt.getTime()) / 1000 : 0
  if (wait > 0) {
    return res.status(429).json({ error: `Please wait ${Math.ceil(wait)} seconds before asking for another code.` })
  }
  try {
    await issueVerification(user)
  } catch (err) {
    console.error('could not send verification email:', err.message)
    return res.status(503).json({ error: 'We could not send the email right now. Please try again later.' })
  }
  res.json({ ok: true })
})

router.post('/auth/login', authLimiter, async (req, res) => {
  const data = parse(loginSchema, req.body, res)
  if (!data) return

  const user = await User.findOne({ email: data.email }).select('+passwordHash')
  const ok = await bcrypt.compare(data.password, user?.passwordHash ?? DUMMY_HASH)

  if (!user || !ok || user.status !== 'active' || demoBlocked(user.email)) {
    await audit(req, { actorId: user?._id, action: 'auth.login', outcome: 'failure' })
    // Same message for every failure, so emails can't be probed.
    return res.status(401).json({ error: 'Email or password is not correct' })
  }

  await audit(req, { actorId: user._id, action: 'auth.login', outcome: 'success' })
  setSessionCookie(res, user)
  res.json({ user: user.toPublic() })
})

// Emails a one-time link for choosing a new password. The answer is the same whether or not the
// email has an account, so this cannot be used to find out who is signed up.
router.post('/auth/forgot-password', resetLimiter, async (req, res) => {
  const data = parse(forgotPasswordSchema, req.body, res)
  if (!data) return

  const user = await User.findOne({ email: data.email })
  if (user && user.status === 'active' && !demoBlocked(user.email) && !recentlySent(user)) {
    try {
      await issuePasswordReset(user)
      await audit(req, { actorId: user._id, action: 'auth.password_reset_requested', outcome: 'success' })
    } catch (err) {
      console.error('could not send password reset email:', err.message)
      return res.status(503).json({ error: 'We could not send the email right now. Please try again later.' })
    }
  }
  res.json({ ok: true })
})

// Sets a new password from the emailed link. The link works once; afterwards every other session is
// signed out. Opening the link also proves the person owns the email address.
router.post('/auth/reset-password', resetUseLimiter, async (req, res) => {
  const data = parse(resetPasswordSchema, req.body, res)
  if (!data) return

  const user = await findByResetToken(data.token)
  if (!user || user.status !== 'active' || demoBlocked(user.email)) {
    await audit(req, { actorId: user?._id, action: 'auth.password_reset', outcome: 'failure' })
    return res.status(400).json({
      error: 'This reset link has expired or was already used. Please ask for a new one.',
      code: 'reset_link_invalid',
    })
  }

  user.passwordHash = await bcrypt.hash(data.newPassword, 12)
  user.passwordChangedAt = new Date()
  user.emailVerified = true
  clearPasswordReset(user)
  await user.save()
  await audit(req, { actorId: user._id, action: 'auth.password_reset', outcome: 'success' })
  clearSessionCookie(res)
  res.json({ ok: true })
})

// Tells the browser whether Google sign-in is set up (the client ID is public by design).
router.get('/auth/providers', (req, res) => {
  res.json({ google: config.googleClientId || null })
})

router.post('/auth/google', authLimiter, async (req, res) => {
  if (!config.googleClientId) return res.status(503).json({ error: 'Google sign-in is not set up yet' })
  const data = parse(googleSchema, req.body, res)
  if (!data) return

  let g
  try {
    g = await googleAuth.verify(data.credential)
  } catch {
    await audit(req, { action: 'auth.google', outcome: 'failure', detail: 'invalid token' })
    return res.status(401).json({ error: 'Google sign-in did not work. Please try again.' })
  }
  if (!g.emailVerified || !g.email) {
    return res.status(401).json({ error: 'Your Google email address is not verified' })
  }
  const email = g.email.toLowerCase()

  let user = (await User.findOne({ googleId: g.sub })) || (await User.findOne({ email }))
  if (user) {
    if (user.status !== 'active') return res.status(401).json({ error: 'Email or password is not correct' })
    // Google has verified this email, so attach it to the existing account. Email is not verified at
    // normal signup, so someone else could have registered it first with a password they know.
    // Linking therefore removes that password and any reset link, and signs out older sessions.
    if (!user.googleId) {
      user.googleId = g.sub
      user.emailVerified = true // Google has confirmed this person owns the address
      user.set('passwordHash', undefined)
      clearPasswordReset(user)
      user.passwordChangedAt = new Date()
      await user.save()
    }
    await audit(req, { actorId: user._id, action: 'auth.google', outcome: 'success' })
    setSessionCookie(res, user)
    return res.json({ user: user.toPublic() })
  }

  // New person: we need to know their role and that they accepted the terms.
  if (!data.role) {
    return res.status(404).json({ error: 'No account found for this Google email. Please sign up first.', code: 'no_account' })
  }
  if (data.consentAccepted !== true) {
    return res.status(400).json({ error: 'Please accept the terms to continue', field: 'consentAccepted' })
  }
  user = await User.create({
    email,
    googleId: g.sub,
    emailVerified: true,
    displayName: (g.name || email.split('@')[0]).slice(0, 80),
    role: data.role,
    consent: { acceptedAt: new Date(), textVersion: CONSENT_TEXT_VERSION },
  })
  await audit(req, { actorId: user._id, action: 'auth.google_register', outcome: 'success' })
  setSessionCookie(res, user)
  res.status(201).json({ user: user.toPublic() })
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
