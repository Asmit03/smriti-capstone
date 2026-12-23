import { useEffect, useState } from 'react'
import { Card, Button } from '../../components/ui.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import { usePatients } from '../patients/PatientContext.jsx'
import { api } from '../../lib/api.js'
import { useSuggestion } from '../games/useSuggestion.js'
import PatientSelect from '../patients/PatientSelect.jsx'
import { useMemories } from '../memories/useMemories.js'
import { useReminders } from '../reminders/useReminders.js'
import { formatTime, STATES } from '../reminders/format.js'
import CaregiverShell from './CaregiverShell.jsx'

// Everything here is real: the numbers, chart and suggestion come from the games the patient played, the
// reminders from their answers, and the memories from what the caregiver added.
const tints = ['bg-brand-100', 'bg-sun-100', 'bg-sky-100', 'bg-berry-100']

function buildStats(summary, reminders) {
  const week = reminders?.week
  const diff = summary.thisWeek - summary.lastWeek
  return [
    { label: 'Activities this week', value: String(summary.thisWeek), note: summary.lastWeek ? `${diff >= 0 ? '+' : ''}${diff} from last week` : 'Played in the last 7 days' },
    { label: 'Finished to the end', value: `${summary.completed} of ${summary.thisWeek}`, note: 'Stopping early is perfectly fine' },
    { label: 'Average time', value: !summary.thisWeek ? '-' : summary.averageSeconds < 60 ? 'Under a minute' : `${Math.round(summary.averageSeconds / 60)} min`, note: 'Per activity' },
    { label: 'Reminders done', value: week?.total ? `${week.done} of ${week.total}` : '-', note: 'In the last 7 days' },
  ]
}

export default function DashboardPage() {
  const { user } = useAuth()
  const { patients } = usePatients()
  const [viewId, setViewId] = useState('')
  const viewing = patients?.find((p) => p.id === viewId) || patients?.[0]
  const viewingId = viewing?.id
  const { suggestion } = useSuggestion(viewingId)
  // The summary remembers which profile it belongs to, so switching profiles never shows the old numbers.
  const [loaded, setLoaded] = useState({ id: null, summary: null })
  const summary = viewingId && loaded.id === viewingId ? loaded.summary : null

  useEffect(() => {
    if (!viewingId) return
    let cancelled = false
    api(`/patients/${viewingId}/summary?tz=${new Date().getTimezoneOffset()}`)
      .then((d) => !cancelled && setLoaded({ id: viewingId, summary: d.summary }))
      .catch(() => !cancelled && setLoaded({ id: viewingId, summary: null }))
    return () => { cancelled = true }
  }, [viewingId])
  const { data: reminders } = useReminders(viewingId)
  const { data: memories } = useMemories(viewingId)
  const todays = reminders?.reminders.filter((r) => r.today) || []
  const stats = summary ? buildStats(summary, reminders) : []
  const maxDay = summary ? Math.max(1, ...summary.days.map((d) => d.count)) : 1
  return (
    <CaregiverShell>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-ink-soft">Caregiver view</p>
            <h1 className="text-3xl font-bold">Hello, {user.displayName.split(' ')[0]} 👋</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {viewing ? (
              <PatientSelect patients={patients} viewing={viewing} onChange={setViewId} />
            ) : (
              patients && <Button variant="secondary" to="/caregiver/patients">+ Add a patient</Button>
            )}
            <Button to="/who">Hand over to patient</Button>
          </div>
        </div>

        <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Summary">
          {!viewing && patients && (
            <Card className="sm:col-span-2 xl:col-span-4"><p className="text-lg">Add a patient to see their activity here.</p></Card>
          )}
          {viewing && !summary && <Card className="sm:col-span-2 xl:col-span-4"><p className="text-ink-soft">Loading...</p></Card>}
          {stats.map((s, i) => (
            <Card key={s.label}>
              <div className={`mb-3 h-2 w-12 rounded-full ${tints[i]}`} />
              <div className="text-sm font-bold text-ink-soft">{s.label}</div>
              <div className="mt-1 font-display text-3xl font-bold">{s.value}</div>
              <div className="text-sm text-ink-soft">{s.note}</div>
            </Card>
          ))}
        </section>
        {summary && summary.thisWeek === 0 && (
          <p className="mt-4 rounded-2xl bg-sky-100 px-5 py-3 text-ink-soft">No activities in the last 7 days yet. A short game is always available from "Hand over to patient".</p>
        )}

        <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <h2 className="text-xl font-bold">Activities this week</h2>
            <p className="text-sm text-ink-soft">Number of activities played each day</p>
            <div className="mt-6 flex h-48 items-end gap-1 sm:gap-3">
              {(summary?.days || []).map((d) => (
                <div key={d.date} className="flex h-full flex-1 flex-col items-center gap-2">
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className={`w-full rounded-t-xl ${d.count ? 'bg-brand-500' : 'bg-sand'}`}
                      style={{ height: `${Math.max(d.count / maxDay, 0.06) * 100}%` }}
                      role="img"
                      aria-label={`${d.label}: ${d.count} activities`}
                    />
                  </div>
                  <span className="text-xs font-bold text-ink-soft sm:text-sm">{d.label}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <h2 className="text-xl font-bold">Suggested for today</h2>
            {suggestion ? (
              <>
                <div className="mt-4 flex items-center gap-3 rounded-2xl bg-brand-50 p-4">
                  <span className="text-3xl" aria-hidden>{suggestion.icon}</span>
                  <div><div className="font-bold">{suggestion.name}</div><div className="text-sm text-ink-soft">Level: {suggestion.levelName}</div></div>
                </div>
                <p className="mt-3 text-sm text-ink-soft">{viewing.displayName} will see: “{suggestion.reason}”</p>
                <p className="mt-3 text-xs text-ink-soft">Rule {suggestion.ruleId}. Based on recent activity only. Not a health assessment.</p>
              </>
            ) : (
              <p className="mt-3 text-ink-soft">{viewing && suggestion === undefined ? 'Loading...' : 'No suggestion right now. Any game can still be chosen.'}</p>
            )}
          </Card>

          <Card className="xl:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">Today's reminders</h2>
              {viewing && <Button variant="secondary" className="!min-h-10 !px-4 text-sm" to={`/caregiver/reminders?patient=${viewing.id}`}>Manage reminders</Button>}
            </div>
            {todays.length === 0 && (
              <p className="mt-4 text-ink-soft">
                {viewing && reminders === undefined ? 'Loading...' : reminders === null ? 'We could not load the reminders. We will try again in a minute.' : 'Nothing for today.'}
              </p>
            )}
            <ul className="mt-4 divide-y divide-sand">
              {todays.map((r) => (
                <li key={r.id} className="flex items-center gap-4 py-3">
                  <span className="w-20 shrink-0 text-sm font-bold text-ink-soft">{formatTime(r.time)}</span>
                  <span className="min-w-0 flex-1 font-bold break-words">{r.title}</span>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold ${STATES[r.today.state].tint}`}>{STATES[r.today.state].label}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">Memory prompts</h2>
              {viewing && <Button variant="secondary" className="!min-h-10 !px-4 text-sm" to={`/caregiver/memories?patient=${viewing.id}`}>Manage<span className="sr-only"> memories</span></Button>}
            </div>
            {!memories?.length && (
              <p className="mt-4 text-ink-soft">
                {viewing && memories === undefined ? 'Loading...' : memories === null ? 'We could not load the memories.' : 'No memories yet. Add a familiar photo and a few kind words.'}
              </p>
            )}
            <ul className="mt-4 space-y-3">
              {memories?.slice(0, 3).map((m) => (
                <li key={m.id} className="flex items-center gap-3 rounded-2xl bg-cream p-3">
                  <img src={m.photoUrl} alt="" className="h-12 w-12 shrink-0 rounded-xl bg-white object-cover" />
                  <div className="min-w-0"><div className="font-bold break-words">{m.title}</div><div className="truncate text-sm text-ink-soft">{m.text}</div></div>
                </li>
              ))}
            </ul>
            {memories?.length > 3 && <p className="mt-3 text-sm text-ink-soft">And {memories.length - 3} more.</p>}
          </Card>
        </div>
    </CaregiverShell>
  )
}
