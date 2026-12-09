import mongoose from 'mongoose'
import { config } from '../../src/config.js'

// Connects to the test database and WIPES it. Refuses to run against anything that is not a test database.
export async function connectAndWipeTestDb() {
  if (!/_test(_|$)/.test(new URL(config.mongoUri).pathname)) {
    throw new Error(`Refusing to wipe "${config.mongoUri}": database name must contain "_test"`)
  }
  await mongoose.connect(config.mongoUri)
  await mongoose.connection.dropDatabase()
}
