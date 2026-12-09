// Confirms the backend can reach the database and read/write it. Usage: npm run db:check
import mongoose from 'mongoose'
import { config } from '../config.js'
import { connectDb, redactUri } from '../lib/db.js'

try {
  await connectDb()
} catch (err) {
  console.error(`\n${err.message}\n`)
  process.exit(1)
}

const db = mongoose.connection.db
await db.admin().ping()
console.log('connected to:', redactUri(config.mongoUri))
console.log('database    :', db.databaseName)

// Write, read back and delete one throwaway document.
const probe = db.collection('_healthcheck')
const { insertedId } = await probe.insertOne({ at: new Date() })
const found = await probe.findOne({ _id: insertedId })
await probe.deleteOne({ _id: insertedId })
console.log('write + read:', found ? 'OK' : 'FAILED')

const users = await db.collection('users').countDocuments()
console.log('users stored:', users)
await mongoose.disconnect()
process.exit(found ? 0 : 1)
