// Makes an existing, verified account an admin, or removes admin rights.
// Usage:
//   npm run make-admin -- someone@example.com            give admin
//   npm run make-admin -- someone@example.com --remove   take it away (back to caregiver)
// The person must sign up on the site and verify their email first. They need to sign in again
// afterwards to see the admin area.
import mongoose from 'mongoose'
import { config } from '../config.js'
import { connectDb, redactUri } from '../lib/db.js'
import { setAdmin } from '../lib/admin.js'

const args = process.argv.slice(2)
const remove = args.includes('--remove')
const email = args.find((a) => !a.startsWith('--'))
if (!email) {
  console.error('Usage: npm run make-admin -- <email> [--remove]')
  process.exit(1)
}

try {
  await connectDb()
} catch (err) {
  console.error(`\n${err.message}\n`)
  process.exit(1)
}
console.log('database:', redactUri(config.mongoUri))
const result = await setAdmin(email, { remove })
console.log(result.message)
await mongoose.disconnect()
process.exit(result.ok ? 0 : 1)
