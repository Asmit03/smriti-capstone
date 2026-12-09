// Neutral weekly summary for the caregiver dashboard: participation only, no scores that judge the person
// and no health words (SRS FR-09). Pure function so it is easy to test.
const DAY = 24 * 60 * 60 * 1000
const LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// tzOffsetMinutes is what the browser reports (Date.getTimezoneOffset): minutes to ADD to local time to get UTC.
export function buildSummary(sessions, now = new Date(), tzOffsetMinutes = 0) {
  const localDay = (d) => Math.floor((d.getTime() - tzOffsetMinutes * 60 * 1000) / DAY) // whole days since 1970, local
  const today = localDay(now)

  const days = []
  for (let i = 6; i >= 0; i--) {
    const day = today - i
    const weekday = new Date(day * DAY).getUTCDay()
    days.push({ date: new Date(day * DAY).toISOString().slice(0, 10), label: LABELS[weekday], count: 0 })
  }

  let thisWeek = 0
  let lastWeek = 0
  let completed = 0
  let seconds = 0
  for (const s of sessions) {
    const age = today - localDay(s.endedAt)
    if (age < 0) continue
    if (age <= 6) {
      thisWeek++
      days[6 - age].count++
      if (s.outcome === 'completed') completed++
      seconds += s.metrics.durationSeconds
    } else if (age <= 13) {
      lastWeek++
    }
  }

  return {
    days,
    thisWeek,
    lastWeek,
    completed,
    averageSeconds: thisWeek ? Math.round(seconds / thisWeek) : 0,
  }
}
