import mongoose from 'mongoose'
import { config } from './config.js'
import { createApp } from './app.js'

try {
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 })
} catch (err) {
  console.error(`\nCould not connect to MongoDB at ${config.mongoUri}`)
  console.error('Is it running? From the repo root run:  docker compose up -d\n')
  process.exit(1)
}

createApp().listen(config.port, () => {
  console.log(`Smriti API listening on http://localhost:${config.port}`)
})
