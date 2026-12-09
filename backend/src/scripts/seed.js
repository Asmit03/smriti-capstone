// Creates/reset demo accounts. TEST DATA ONLY: never run against real data.
// Usage: npm run seed
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { config } from '../config.js'
import { connectDb, redactUri } from '../lib/db.js'
import { User } from '../models/User.js'
import { PatientProfile } from '../models/PatientProfile.js'
import { generateRecoveryCode, hashRecoveryCode } from '../lib/recovery.js'

const DEMO_PASSWORD = 'demo1234'
const demo = [
  { email: 'patient@demo.test', displayName: 'Demo Patient', role: 'patient' },
  { email: 'caregiver@demo.test', displayName: 'Demo Caregiver', role: 'caregiver' },
  { email: 'admin@demo.test', displayName: 'Demo Admin', role: 'admin' },
]

if (config.isProd) {
  console.error('Refusing to seed in production: demo accounts use a publicly documented password.')
  process.exit(1)
}
try {
  await connectDb()
} catch (err) {
  console.error(`
${err.message}
`)
  process.exit(1)
}
console.log('seeding:', redactUri(config.mongoUri), '\n')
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
// One demo patient profile for the demo caregiver (created once, left alone afterwards).
const cg = await User.findOne({ email: 'caregiver@demo.test' })
if (!(await PatientProfile.exists({ createdBy: cg._id, displayName: 'Amma' }))) {
  await PatientProfile.create({ displayName: 'Amma', avatar: '👵', caregivers: [cg._id], createdBy: cg._id })
  console.log('seeded patient profile "Amma" for caregiver@demo.test (no PIN)')
}
console.log(`\nAll demo accounts use the password: ${DEMO_PASSWORD}`)
await mongoose.disconnect()
