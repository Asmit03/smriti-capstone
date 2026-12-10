import { User } from '../models/User.js'
import { AuditLog } from '../models/AuditLog.js'
import { isDemoEmail } from './demo.js'

// Gives an existing account the admin role, or takes it away (back to caregiver).
// There is deliberately no web page for this: admins are made from the command line by someone who
// already has the database connection string (see `npm run make-admin`).
// Returns { ok, message } so the script can print it and tests can check it.
export async function setAdmin(email, { remove = false } = {}) {
  const user = await User.findOne({ email: String(email).trim().toLowerCase() })
  if (!user) return { ok: false, message: `No account with the email ${email}. Sign up on the site first.` }

  if (remove) {
    if (user.role !== 'admin') return { ok: false, message: `${user.email} is not an admin.` }
    user.role = 'caregiver'
  } else {
    if (user.role === 'admin') return { ok: false, message: `${user.email} is already an admin.` }
    if (isDemoEmail(user.email)) return { ok: false, message: 'Demo accounts cannot be made admins: their password is public.' }
    if (user.status !== 'active') return { ok: false, message: `${user.email} is disabled.` }
    if (!user.emailVerified) return { ok: false, message: `${user.email} has not verified its email yet. Verify it first.` }
    user.role = 'admin'
  }
  await user.save()
  await AuditLog.create({ actorId: user._id, action: remove ? 'admin.revoke' : 'admin.grant', outcome: 'success', detail: 'cli' })
  return { ok: true, message: remove ? `${user.email} is no longer an admin (now a caregiver).` : `${user.email} is now an admin.` }
}
