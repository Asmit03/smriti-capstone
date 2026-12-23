import express from 'express'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { config } from './config.js'
import authRoutes from './routes/auth.js'
import gameRoutes from './routes/games.js'
import patientRoutes from './routes/patients.js'

// Production: only CLIENT_ORIGIN. Development: also any localhost / 127.0.0.1 port, because Vite
// moves to 5174, 5175... when 5173 is busy (for example when two people or two windows run it).
export function isAllowedOrigin(origin) {
  if (origin === config.clientOrigin) return true
  if (config.isProd) return false
  try {
    const { protocol, hostname } = new URL(origin)
    return protocol === 'http:' && (hostname === 'localhost' || hostname === '127.0.0.1')
  } catch {
    return false
  }
}

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  // On Vercel, requests arrive through Vercel's proxy; trust its X-Forwarded-For so the sign-in rate
  // limits count each visitor's real address instead of the proxy's.
  if (process.env.VERCEL) app.set('trust proxy', 1)
  app.use(helmet())
  // Memories carry a photo, so only they may send a bigger body.
  app.use('/api/v1/patients/:id/memories', express.json({ limit: '700kb' }))
  app.use(express.json({ limit: '100kb' }))
  app.use(cookieParser())

  // The client talks to /api through the Vite dev proxy (same origin), so no CORS is needed.
  // Block cross-site state changes anyway: reject browser requests from other origins.
  app.use((req, res, next) => {
    const origin = req.get('origin')
    if (origin && req.method !== 'GET' && !isAllowedOrigin(origin)) {
      return res.status(403).json({ error: 'Origin not allowed' })
    }
    next()
  })

  app.get('/api/v1/health', (req, res) => res.json({ ok: true }))
  app.use('/api/v1', authRoutes)
  app.use('/api/v1', gameRoutes)
  app.use('/api/v1', patientRoutes)

  app.use((req, res) => res.status(404).json({ error: 'Not found' }))
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err)
    res.status(500).json({ error: 'Something went wrong. Please try again.' })
  })
  return app
}
