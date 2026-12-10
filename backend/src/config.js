const isProd = process.env.NODE_ENV === 'production'

if (isProd && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production')
}

export const config = {
  isProd,
  port: Number(process.env.PORT) || 4000,
  // MongoDB Atlas connection string. Required: set it in backend/.env (see backend/README.md).
  mongoUri: process.env.MONGO_URI || '',
  // Dev-only fallback so teammates can run without a .env. Never used in production.
  jwtSecret: process.env.JWT_SECRET || 'dev-only-insecure-secret',
  // From Google Cloud Console (see server/README.md). Not a secret, but sign-in stays off until it is set.
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  // Outgoing email (verification codes). Without SMTP_HOST, development prints the email to the backend
  // console instead of sending it; production refuses to run without it. See backend/README.md.
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || process.env.SMTP_USER || 'Smriti <no-reply@smriti.invalid>',
  },
  // The seed's demo accounts (@demo.test, public password) are refused in production unless this is set.
  // Development and tests always allow them.
  allowDemoAccounts: !isProd || process.env.ALLOW_DEMO_ACCOUNTS === 'true',
  cookieName: 'smriti_session',
  sessionDays: 7,
}
