import { config } from './config.js'
import { connectDb } from './lib/db.js'
import { createApp } from './app.js'

try {
  await connectDb()
} catch (err) {
  console.error(`\n${err.message}\n`)
  process.exit(1)
}

createApp().listen(config.port, () => {
  console.log(`Smriti API listening on http://localhost:${config.port}`)
})
