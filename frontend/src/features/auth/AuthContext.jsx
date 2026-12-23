import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, ApiError } from '../../lib/api.js'

// Real auth: the server keeps the session in an httpOnly cookie. This context only mirrors
// "who is signed in" for the UI. user === undefined while we check, null when signed out.
const AuthContext = createContext(null)

export const ROLE_HOME = { patient: '/play', caregiver: '/caregiver', admin: '/admin' }

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined)

  useEffect(() => {
    let cancelled = false
    api('/me')
      .then((d) => !cancelled && setUser(d.user))
      .catch((e) => {
        // 401 = not signed in. Any other error (server down) also shows the signed-out UI.
        if (!cancelled) setUser(null)
        if (!(e instanceof ApiError) || e.status !== 401) console.warn('Could not check session:', e.message)
      })
    return () => { cancelled = true }
  }, [])

  // Text size, contrast and motion are done in theme.css, from these attributes on <html>.
  useEffect(() => {
    const { textSize = 'normal', highContrast, reducedMotion } = user?.preferences || {}
    Object.assign(document.documentElement.dataset, {
      text: textSize,
      contrast: highContrast ? 'high' : 'normal',
      motion: reducedMotion ? 'less' : 'normal',
    })
  }, [user])

  const login = useCallback(async (email, password) => {
    const d = await api('/auth/login', { method: 'POST', body: { email, password } })
    setUser(d.user)
    return d.user
  }, [])

  // Creates the account and signs in. New accounts must then confirm their email (see RequireRole).
  const register = useCallback(async (fields) => {
    const d = await api('/auth/register', { method: 'POST', body: fields })
    setUser(d.user)
    return d.user
  }, [])
  // Sign in (or sign up, when role + consentAccepted are given) with a Google ID token.
  const googleSignIn = useCallback(async (credential, extra = {}) => {
    const d = await api('/auth/google', { method: 'POST', body: { credential, ...extra } })
    setUser(d.user)
    return d.user
  }, [])

  const verifyEmail = useCallback(async (code) => {
    const d = await api('/auth/verify-email', { method: 'POST', body: { code } })
    setUser(d.user)
    return d.user
  }, [])
  const resendVerification = useCallback(() => api('/auth/resend-verification', { method: 'POST' }), [])

  const logout = useCallback(async () => {
    try { await api('/auth/logout', { method: 'POST' }) } finally { setUser(null) }
  }, [])

  // Saves settings on the server so they follow the person to any device.
  const updatePreferences = useCallback(async (preferences) => {
    const d = await api('/me', { method: 'PATCH', body: { preferences } })
    setUser(d.user)
    return d.user
  }, [])

  return (
    <AuthContext.Provider value={{ user, login, register, googleSignIn, verifyEmail, resendVerification, logout, updatePreferences }}>{children}</AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
