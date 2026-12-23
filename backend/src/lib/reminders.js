// Works out which reminders are due, from their wall-clock schedule. Pure functions so they are easy to test.
export const SNOOZE_MINUTES = 30
const DAY = 24 * 60 * 60 * 1000

// The date and time on the wall in a time zone: { day: '2026-12-24', time: '09:05' }
export function localNow(timezone, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(now)
  const get = (type) => parts.find((p) => p.type === type).value
  return { day: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` }
}

export const addDays = (day, n) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10)

// Is the reminder scheduled on this local day (and not before its schedule was set)?
export function occursOn(reminder, day) {
  const onThisDay = reminder.date ? reminder.date === day : reminder.days.includes(new Date(day).getUTCDay())
  if (!onThisDay) return false
  const from = localNow(reminder.timezone, reminder.scheduledFrom)
  return `${day} ${reminder.time}` >= `${from.day} ${from.time}`
}

// today: null when it is not scheduled today, else { day, state } with state one of
// upcoming | due | snoozed | done | dismissed.
function today(reminder, event, now) {
  const local = localNow(reminder.timezone, now)
  if (!occursOn(reminder, local.day)) return null
  let state = local.time >= reminder.time ? 'due' : 'upcoming'
  if (event?.state === 'snoozed') state = event.snoozedUntil > now ? 'snoozed' : 'due'
  else if (event) state = event.state
  return { day: local.day, state }
}

// events: this profile's answers for at least the last 8 days.
// week counts the last 7 days including today, leaving out times that have not come yet.
export function buildReminders(reminders, events, now = new Date()) {
  const answers = new Map(events.map((e) => [`${e.reminderId} ${e.day}`, e]))
  const week = { done: 0, total: 0 }
  const list = reminders.map((r) => {
    const local = localNow(r.timezone, now)
    for (let i = 0; i < 7; i++) {
      const day = addDays(local.day, -i)
      const done = answers.get(`${r._id} ${day}`)?.state === 'done'
      if (!occursOn(r, day) || (!done && i === 0 && r.time > local.time)) continue
      week.total++
      if (done) week.done++
    }
    return {
      id: String(r._id),
      title: r.title,
      note: r.note,
      time: r.time,
      timezone: r.timezone,
      days: [...r.days],
      date: r.date,
      today: today(r, answers.get(`${r._id} ${local.day}`), now),
    }
  })
  list.sort((a, b) => a.time.localeCompare(b.time) || a.title.localeCompare(b.title))
  return { reminders: list, week }
}
