// Creates/reset demo accounts. TEST DATA ONLY: never run against real data.
// Usage: npm run seed
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { config } from '../config.js'
import { User } from '../models/User.js'
import { generateRecoveryCode, hashRecoveryCode } from '../lib/recovery.js'

const DEMO_PASSWORD = 'demo1234'
const demo = [
  { email: 'patient@demo.test', displayName: 'Demo Patient', role: 'patient' },
  { email: 'caregiver@demo.test', displayName: 'Demo Caregiver', role: 'caregiver' },
  { email: 'admin@demo.test', displayName: 'Demo Admin', role: 'admin' },
]

await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 })
const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12)
for (const u of demo) {
  const recoveryCode = generateRecoveryCode()
  await User.findOneAndUpdate(
    { email: u.email },
    { ...u, passwordHash, recoveryCodeHash: await hashRecoveryCode(recoveryCode), passwordChangedAt: undefined, status: 'active', consent: { acceptedAt: new Date(), textVersion: 'v1.0' } },
    { upsert: true },
  )
  console.log(`seeded ${u.role.padEnd(9)} ${u.email.padEnd(20)} recovery code: ${recoveryCode}`)
}
console.log(`\nAll demo accounts use the password: ${DEMO_PASSWORD}`)
await mongoose.disconnect()
