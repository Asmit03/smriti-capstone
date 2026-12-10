import { config } from '../config.js'

// The seed script's demo accounts all live under this domain (`.test` is reserved, so no real person
// can own it) and share a password that is written in the README. They are for local development and
// classroom demos only, so the live site refuses them unless ALLOW_DEMO_ACCOUNTS=true is set.
export const DEMO_DOMAIN = 'demo.test'

export const isDemoEmail = (email) => typeof email === 'string' && email.toLowerCase().endsWith(`@${DEMO_DOMAIN}`)

export const demoBlocked = (email) => !config.allowDemoAccounts && isDemoEmail(email)
