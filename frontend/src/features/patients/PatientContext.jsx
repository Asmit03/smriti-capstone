import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from '../../lib/api.js'
import { sync } from '../../lib/offlineQueue.js'
import { useAuth } from '../auth/AuthContext.jsx'

// The caregiver's patient profiles and which one is "playing" on this device right now.
// Profiles live on the server; only the active profile's id is remembered in this browser tab.
const PatientContext = createContext(null)

export const AVATARS = ['👵', '👴', '🧓', '👩', '👨', '🌼', '🌻', '🌿', '🐦', '🦋']
const ACTIVE_KEY = 'smriti.activePatient'

export function PatientProvider({ children }) {
  const { user } = useAuth()
  const isCaregiver = user?.role === 'caregiver'
  const authChecked = user !== undefined
  const [patients, setPatients] = useState(null) // null = not loaded yet
  const [activeId, setActiveId] = useState(() => sessionStorage.getItem(ACTIVE_KEY))

  const refresh = useCallback(async () => {
    const d = await api('/patients')
    setPatients(d.patients)
    return d.patients
  }, [])

  useEffect(() => {
    // Still checking who is signed in (user === undefined): wait. Clearing now would forget who is
    // playing every time the page is refreshed.
    if (!authChecked) return
    if (!isCaregiver) {
      // Signed out (or not a caregiver): forget the profiles and who was playing on this device.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- a one-off reset when the signed-in person changes
      setPatients(null)
      setActiveId(null)
      sessionStorage.removeItem(ACTIVE_KEY)
      return
    }
    refresh().catch(() => setPatients([]))
  }, [authChecked, isCaregiver, refresh])

  // Games finished without a connection wait on this device. Send them after sign-in, when the connection
  // returns, and once a minute, because a server that was down gives no signal when it is back.
  const caregiverId = isCaregiver ? user.id : null
  useEffect(() => {
    if (!caregiverId) return
    const send = () => sync(caregiverId).catch(() => {}) // still on the device; tried again later
    send()
    window.addEventListener('online', send)
    const timer = setInterval(send, 60_000)
    return () => {
      window.removeEventListener('online', send)
      clearInterval(timer)
    }
  }, [caregiverId])

  const select = useCallback((id) => {
    setActiveId(id)
    if (id) sessionStorage.setItem(ACTIVE_KEY, id)
    else sessionStorage.removeItem(ACTIVE_KEY)
  }, [])

  const create = useCallback(async (fields) => {
    const d = await api('/patients', { method: 'POST', body: fields })
    setPatients((list) => [...(list || []), d.patient])
    return d.patient
  }, [])

  const update = useCallback(async (id, fields) => {
    const d = await api(`/patients/${id}`, { method: 'PATCH', body: fields })
    setPatients((list) => (list || []).map((p) => (p.id === id ? d.patient : p)))
    return d.patient
  }, [])

  const remove = useCallback(async (id) => {
    await api(`/patients/${id}`, { method: 'DELETE' })
    setPatients((list) => (list || []).filter((p) => p.id !== id))
    setActiveId((cur) => {
      if (cur !== id) return cur
      sessionStorage.removeItem(ACTIVE_KEY)
      return null
    })
  }, [])

  const verifyPin = useCallback((id, pin) => api(`/patients/${id}/verify-pin`, { method: 'POST', body: { pin } }), [])

  const active = patients?.find((p) => p.id === activeId) || null

  return (
    <PatientContext.Provider value={{ patients, active, select, create, update, remove, verifyPin, refresh }}>
      {children}
    </PatientContext.Provider>
  )
}

export const usePatients = () => useContext(PatientContext)
