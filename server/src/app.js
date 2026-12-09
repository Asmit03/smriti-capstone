import express from 'express'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { config } from './config.js'
import authRoutes from './routes/auth.js'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  app.use(helmet())
  app.use(express.json({ limit: '100kb' }))
  app.use(cookieParser())

  // The client talks to /api through the Vite dev proxy (same origin), so no CORS is needed.
  // Block cross-site state changes anyway: reject browser requests from other origins.
  app.use((req, res, next) => {
    const origin = req.get('origin')
    if (origin && origin !== config.clientOrigin && req.method !== 'GET') {
      return res.status(403).json({ error: 'Origin not allowed' })
    }
    next()
  })

  app.get('/api/v1/health', (req, res) => res.json({ ok: true }))
  app.use('/api/v1', authRoutes)

  app.use((req, res) => res.status(404).json({ error: 'Not found' }))
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err)
    res.status(500).json({ error: 'Something went wrong. Please try again.' })
  })
  return app
}
