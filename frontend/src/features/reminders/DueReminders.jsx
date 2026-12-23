import { useState } from 'react'
import { Button } from '../../components/ui.jsx'
import { useReminders } from './useReminders.js'
import { formatTime } from './format.js'

// The reminders waiting for the person right now, on their own home screen. They never interrupt a game,
// make no sound, and any answer is fine.
export default function DueReminders({ patientId }) {
  const { data, send } = useReminders(patientId)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const due = data?.reminders.filter((r) => r.today?.state === 'due') || []

  const answer = async (r, action, thanks) => {
    setBusy(true)
    setMessage('')
    try {
      await send(`/${r.id}/action`, { method: 'POST', body: { action, day: r.today.day } })
      setMessage(thanks)
    } catch {
      setMessage('That was not saved. Please try once more.')
    }
    setBusy(false)
  }

  return (
    <section aria-label="Reminders" aria-live="polite">
      {due.map((r) => (
        <div key={r.id} className="mb-4 flex flex-wrap items-center gap-4 rounded-card bg-sun-100 p-5 ring-1 ring-sand">
          <span className="text-5xl" aria-hidden>⏰</span>
          <div className="min-w-56 flex-1">
            <p className="text-lg text-ink-soft">{formatTime(r.time)}</p>
            <p className="text-2xl font-bold break-words">{r.title}</p>
            {r.note && <p className="mt-1 text-lg break-words">{r.note}</p>}
          </div>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" disabled={busy} onClick={() => answer(r, 'done', `Thank you. “${r.title}” is marked as done.`)}>✓ Done</Button>
            <Button size="lg" variant="secondary" disabled={busy} onClick={() => answer(r, 'snooze', `All right. “${r.title}” will come back in 30 minutes.`)}>Later</Button>
            <Button size="lg" variant="secondary" disabled={busy} onClick={() => answer(r, 'dismiss', `That is fine. “${r.title}” is put away for today.`)}>Not today</Button>
          </div>
        </div>
      ))}
      {message && <p className="mb-4 rounded-2xl bg-brand-50 px-5 py-3 text-lg">{message}</p>}
    </section>
  )
}
