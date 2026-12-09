import { createContext, useContext, useState } from 'react'

// FAKE auth for the prototype: stores the chosen role in localStorage.
// Replace the internals with real API calls later; keep the { user, login, logout } shape
// so the rest of the app doesn't change.
const AuthContext = createContext(null)
const KEY = 'smriti.user'

export const ROLE_HOME = { patient: '/play', caregiver: '/caregiver', admin: '/admin' }

const NAMES = { patient: 'Sample Patient', caregiver: 'Sample Caregiver', admin: 'Sample Admin' }

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null }
  })

  const login = (role) => {
    const u = { role, name: NAMES[role] }
    localStorage.setItem(KEY, JSON.stringify(u))
    setUser(u)
    return u
  }
  const logout = () => {
    localStorage.removeItem(KEY)
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
