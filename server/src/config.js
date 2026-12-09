const isProd = process.env.NODE_ENV === 'production'

if (isProd && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production')
}

export const config = {
  isProd,
  port: Number(process.env.PORT) || 4000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/smriti',
  // Dev-only fallback so teammates can run without a .env. Never used in production.
  jwtSecret: process.env.JWT_SECRET || 'dev-only-insecure-secret',
  // From Google Cloud Console (see server/README.md). Not a secret, but sign-in stays off until it is set.
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  cookieName: 'smriti_session',
  sessionDays: 7,
}
