import { randomInt } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { mailer } from './mailer.js'

export const CODE_MINUTES = 15
export const MAX_ATTEMPTS = 5
export const RESEND_SECONDS = 60

const generateCode = () => String(randomInt(1_000_000)).padStart(6, '0')

// Creates a fresh 6-digit code for the user (only its hash is stored), saves it and emails it.
export async function issueVerification(user) {
  const code = generateCode()
  user.emailVerifyHash = await bcrypt.hash(code, 10)
  user.emailVerifyExpires = new Date(Date.now() + CODE_MINUTES * 60 * 1000)
  user.emailVerifyAttempts = 0
  user.emailVerifySentAt = new Date()
  await user.save()
  await mailer.send({
    to: user.email,
    subject: 'Your Smriti verification code',
    text:
      `Hello ${user.displayName},\n\nYour Smriti verification code is: ${code}\n\n` +
      `It works for ${CODE_MINUTES} minutes. If you did not create a Smriti account, you can ignore this email.\n`,
  })
}
