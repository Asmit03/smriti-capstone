import mongoose from 'mongoose'
import { config } from '../config.js'

// Connection string with the username and password removed, safe to print.
export function redactUri(uri) {
  try {
    const u = new URL(uri)
    u.username = ''
    u.password = ''
    u.search = '' // options can carry secrets or junk; host and database name are enough to debug
    return u.toString()
  } catch {
    return '(invalid connection string)'
  }
}

export async function connectDb() {
  if (!config.mongoUri) {
    throw new Error(
      'MONGO_URI is not set.\nCreate backend/.env with your MongoDB Atlas connection string. See backend/README.md ("Database setup").',
    )
  }
  try {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 })
  } catch (err) {
    throw new Error(
      `Could not connect to MongoDB at ${redactUri(config.mongoUri)}\n(${err.message})\n\n` +
        'Common causes with Atlas:\n' +
        '  - your current IP address is not in Atlas > Network Access\n' +
        '  - wrong database-user password (special characters in it must be URL-encoded)\n' +
        '  - no internet connection',
    )
  }
}
