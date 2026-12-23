// "What to play next", from simple visible rules (docs/system-design.md, section 5). It looks only at how
// recent games were played. It never judges the person or their health. Pure function so it is easy to test.
import { GAME_KEYS } from '../models/GameSession.js'

export const RULE_VERSION = 1
export const SUGGESTION_DAYS = 7
export const DECLINE_HOURS = 24 // a game turned down with "Not today" is left alone this long

export const REASONS = {
  'R-01': 'You completed recent activities comfortably. Would you like to try one small extra step?',
  'R-02': 'Let’s keep this one simple, or take a break. You can choose.',
  'R-03': 'Would you prefer a different activity today?',
  'R-04': 'You can continue later, or choose a shorter activity.',
  'R-05': 'A short activity is available whenever you feel like it.',
  'R-06': 'Here is something a little different, if you feel like it.',
}

// Share of right tries that counts as comfortable or hard. Picture Matching is lower because turning over
// cards that do not match is a normal part of finding the pairs, even when it is going well.
const DEFAULT_LIMITS = { comfortable: 0.8, hard: 0.5 }
const LIMITS = { 'picture-matching': { comfortable: 0.6, hard: 0.3 } }
const limits = (s) => LIMITS[s.gameKey] || DEFAULT_LIMITS

const comfortable = (s) => s.metrics.accuracy >= limits(s).comfortable && s.metrics.hintsUsed <= 1 && !s.metrics.skips
const hard = (s) => s.metrics.attempts > 0 && (s.metrics.accuracy < limits(s).hard || s.metrics.hintsUsed >= 3)

// sessions: the last SUGGESTION_DAYS days, newest first. declined: game keys turned down in the last DECLINE_HOURS.
// off: game keys an administrator switched off.
// Returns null when every game was turned down: the person has said no, so nothing more is offered today.
export function buildSuggestion(sessions, declined = [], off = []) {
  const skip = [...declined, ...off]
  const make = (ruleId, gameKey, level) => ({ ruleId, ruleVersion: RULE_VERSION, gameKey, level, reason: REASONS[ruleId] })

  const last = sessions[0]
  if (last && !skip.includes(last.gameKey)) {
    const same = sessions.filter((s) => s.gameKey === last.gameKey && s.level === last.level)
    const finished = same.filter((s) => s.outcome === 'completed').slice(0, 3)
    const easier = Math.max(1, last.level - 1)
    if (last.outcome === 'completed' && last.level < 3 && finished.length === 3 && finished.every(comfortable)) {
      return make('R-01', last.gameKey, last.level + 1)
    }
    if (same.length >= 2 && same.slice(0, 2).every(hard)) return make('R-02', last.gameKey, easier)
    if (last.outcome === 'stopped') return make('R-04', last.gameKey, easier)
  }

  // Otherwise the game played longest ago; games not played at all come first. The sort keeps the catalog order for ties.
  const lastIndex = (key) => {
    const i = sessions.findIndex((s) => s.gameKey === key)
    return i === -1 ? Infinity : i
  }
  const [gameKey] = GAME_KEYS.filter((k) => !skip.includes(k)).sort((a, b) => (lastIndex(a) === lastIndex(b) ? 0 : lastIndex(b) - lastIndex(a)))
  if (!gameKey) return null
  const level = sessions.find((s) => s.gameKey === gameKey)?.level || 1
  return make(declined.length ? 'R-03' : last ? 'R-06' : 'R-05', gameKey, level)
}
