import jwt from 'jsonwebtoken'
import { config } from '../config.js'
import { User } from '../models/User.js'
import { demoBlocked } from '../lib/demo.js'

export function signSession(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, config.jwtSecret, {
    expiresIn: `${config.sessionDays}d`,
  })
}

export function setSessionCookie(res, user) {
  res.cookie(config.cookieName, signSession(user), {
    httpOnly: true, // not readable by page scripts
    sameSite: 'lax',
    secure: config.isProd,
    maxAge: config.sessionDays * 24 * 60 * 60 * 1000,
  })
}

export function clearSessionCookie(res) {
  res.clearCookie(config.cookieName, { httpOnly: true, sameSite: 'lax', secure: config.isProd })
}

// Loads req.user from the session cookie. Always re-reads the user so a disabled
// account or changed role takes effect immediately.
export async function requireAuth(req, res, next) {
  const token = req.cookies?.[config.cookieName]
  if (!token) return res.status(401).json({ error: 'Not signed in' })
  try {
    const payload = jwt.verify(token, config.jwtSecret)
    const user = await User.findById(payload.sub)
    const changed = user?.passwordChangedAt ? Math.floor(user.passwordChangedAt.getTime() / 1000) : 0
    if (!user || user.status !== 'active' || demoBlocked(user.email) || payload.iat < changed) {
      clearSessionCookie(res)
      return res.status(401).json({ error: 'Not signed in' })
    }
    req.user = user
    next()
  } catch {
    clearSessionCookie(res)
    res.status(401).json({ error: 'Not signed in' })
  }
}

// Use after requireAuth on routes that hold people's data: the email must be confirmed first.
export const requireVerified = (req, res, next) =>
  req.user.emailVerified
    ? next()
    : res.status(403).json({ error: 'Please verify your email address first', code: 'email_unverified' })

export const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'Not allowed' })
