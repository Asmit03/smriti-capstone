import { OAuth2Client } from 'google-auth-library'
import { config } from '../config.js'

// Verifies the "credential" (a signed ID token) that Google's sign-in button gives the browser.
// Google signs it; we check the signature, expiry and that it was issued for OUR client ID.
// Kept as a mutable object so tests can replace `verify` without calling Google.
let client
export const googleAuth = {
  async verify(credential) {
    client ??= new OAuth2Client()
    const ticket = await client.verifyIdToken({ idToken: credential, audience: config.googleClientId })
    const p = ticket.getPayload()
    return { sub: p.sub, email: p.email, emailVerified: p.email_verified === true, name: p.name }
  },
}
