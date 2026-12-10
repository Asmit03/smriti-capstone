// Vercel serverless entry point: runs the same Express app as `npm start` in backend/.
// vercel.json sends every /api/* request here. The MongoDB connection is opened on the first request
// and reused while this function instance stays warm.
import { connectDb } from '../backend/src/lib/db.js'
import { createApp } from '../backend/src/app.js'

const app = createApp()
let ready = null

export default async function handler(req, res) {
  try {
    ready ??= connectDb()
    await ready
  } catch (err) {
    ready = null // try again on the next request instead of failing forever
    console.error(err.message)
    return res.status(503).json({ error: 'The service is starting up. Please try again in a moment.' })
  }
  return app(req, res)
}
