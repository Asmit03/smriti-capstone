import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../../lib/api.js'

// Memories of one patient profile. data is undefined while loading and null when loading failed.
export function useMemories(patientId) {
  const [loaded, setLoaded] = useState({ id: null })
  const latest = useRef(0) // only the newest request may update the screen

  const send = useCallback(async (path = '', options) => {
    const ticket = ++latest.current
    const { memories } = await api(`/patients/${patientId}/memories${path}`, options)
    if (ticket === latest.current) setLoaded({ id: patientId, data: memories })
  }, [patientId])

  useEffect(() => {
    if (!patientId) return
    let cancelled = false
    send().catch(() => !cancelled && setLoaded({ id: patientId, data: null }))
    return () => { cancelled = true }
  }, [patientId, send])

  return { data: loaded.id === patientId ? loaded.data : undefined, send }
}
