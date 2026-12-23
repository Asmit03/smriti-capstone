import { useEffect, useState } from 'react'
import { api } from '../../lib/api.js'
import { games } from './gameCatalog.js'
import { playable } from './registry.js'

// Adds what the screens show: the game's name and icon, and the level's name.
function describe(suggestion) {
  const game = suggestion && games.find((g) => g.key === suggestion.gameKey)
  const level = game && playable[game.key]?.levels.find((l) => l.level === suggestion.level)
  return level ? { ...suggestion, name: game.name, icon: game.icon, levelName: level.name } : null
}

// The current idea for a patient profile. suggestion is undefined while loading and null when there is none
// (or it could not be loaded: an idea is optional, so the screen simply goes without it).
export function useSuggestion(patientId) {
  const [loaded, setLoaded] = useState({ id: null })

  useEffect(() => {
    if (!patientId) return
    let cancelled = false
    api(`/patients/${patientId}/suggestions/current`)
      .then((d) => !cancelled && setLoaded({ id: patientId, suggestion: describe(d.suggestion) }))
      .catch(() => !cancelled && setLoaded({ id: patientId, suggestion: null }))
    return () => { cancelled = true }
  }, [patientId])

  const suggestion = loaded.id === patientId ? loaded.suggestion : undefined

  // response: 'accepted' | 'declined'. After "declined" the next idea takes its place.
  const respond = async (response) => {
    const { ruleId, gameKey, level } = suggestion
    try {
      const d = await api(`/patients/${patientId}/suggestions/responses`, { method: 'POST', body: { ruleId, gameKey, level, response } })
      if (response === 'declined') setLoaded({ id: patientId, suggestion: describe(d.suggestion) })
    } catch {
      // Not stored, but "Not today" must still work for the person: put the idea away.
      if (response === 'declined') setLoaded({ id: patientId, suggestion: null })
    }
  }

  return { suggestion, respond }
}
