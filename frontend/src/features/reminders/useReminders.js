import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../../lib/api.js'

const REFRESH_MS = 60 * 1000 // a reminder shows up within a minute of its time

// Reminders of one patient profile, refreshed every minute while the screen is open.
// data is undefined while loading and null when the first load failed; later failures keep the last list.
export function useReminders(patientId) {
  const [loaded, setLoaded] = useState({ id: null })
  const latest = useRef(0) // only the newest request may update the screen

  const send = useCallback(async (path = '', options) => {
    const ticket = ++latest.current
    const data = await api(`/patients/${patientId}/reminders${path}`, options)
    if (ticket === latest.current) setLoaded({ id: patientId, data })
  }, [patientId])

  useEffect(() => {
    if (!patientId) return
    let cancelled = false
    const load = () => send().catch(() => {
      if (!cancelled) setLoaded((old) => (old.id === patientId && old.data ? old : { id: patientId, data: null }))
    })
    load()
    const timer = setInterval(load, REFRESH_MS)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [patientId, send])

  return { data: loaded.id === patientId ? loaded.data : undefined, send }
}
