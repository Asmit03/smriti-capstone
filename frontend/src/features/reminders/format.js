export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export const STATES = {
  upcoming: { label: 'Upcoming', tint: 'bg-sand text-ink-soft' },
  due: { label: 'Waiting', tint: 'bg-sun-100 text-ink' },
  snoozed: { label: 'Later', tint: 'bg-sky-100 text-ink' },
  done: { label: '✓ Done', tint: 'bg-brand-100 text-brand-700' },
  dismissed: { label: 'Not today', tint: 'bg-sand text-ink-soft' },
}

// '13:05' -> '1:05 PM'
export function formatTime(time) {
  const [h, m] = time.split(':')
  return `${h % 12 || 12}:${m} ${h < 12 ? 'AM' : 'PM'}`
}

export function repeatLabel({ days, date }) {
  if (date) return `Once, ${new Date(`${date}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`
  return days.length === 7 ? 'Every day' : days.map((d) => WEEKDAYS[d]).join(', ')
}
