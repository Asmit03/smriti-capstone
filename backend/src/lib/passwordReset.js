import { randomBytes, createHash } from 'node:crypto'
import { config } from '../config.js'
import { User } from '../models/User.js'
import { mailer } from './mailer.js'

export const RESET_MINUTES = 30
export const RESET_COOLDOWN_SECONDS = 60

// The link carries a long random token (256 bits). Only its SHA-256 hash is stored, so a copy of the
// database cannot be used to reset anyone's password. A fast hash is fine here because the token is
// random, not something a person chose.
const hashToken = (token) => createHash('sha256').update(token).digest('hex')

// True if a link was sent to this user less than RESET_COOLDOWN_SECONDS ago.
export const recentlySent = (user) =>
  !!user.passwordResetSentAt && Date.now() - user.passwordResetSentAt.getTime() < RESET_COOLDOWN_SECONDS * 1000

// Creates a new reset link for the user (replacing any earlier one), saves its hash and emails it.
export async function issuePasswordReset(user) {
  const token = randomBytes(32).toString('base64url')
  user.passwordResetHash = hashToken(token)
  user.passwordResetExpires = new Date(Date.now() + RESET_MINUTES * 60 * 1000)
  user.passwordResetSentAt = new Date()
  await user.save()
  const link = `${config.clientOrigin}/reset-password?token=${token}`
  await mailer.send({
    to: user.email,
    subject: 'Reset your Smriti password',
    text:
      `Hello ${user.displayName},\n\nSomeone (hopefully you) asked to reset the password for your Smriti account.\n\n` +
      `Open this link to choose a new password:\n${link}\n\n` +
      `The link works once, for ${RESET_MINUTES} minutes. If you did not ask for this, you can ignore this email: ` +
      'your password stays the same.\n',
  })
}

// The user whose unexpired reset link carries this token, or null.
export function findByResetToken(token) {
  if (typeof token !== 'string' || token.length < 20) return null
  return User.findOne({ passwordResetHash: hashToken(token), passwordResetExpires: { $gt: new Date() } })
}

export function clearPasswordReset(user) {
  user.set('passwordResetHash', undefined)
  user.set('passwordResetExpires', undefined)
}
