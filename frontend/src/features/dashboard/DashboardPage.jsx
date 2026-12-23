import { useEffect, useState } from 'react'
import { Card, Button } from '../../components/ui.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import { usePatients } from '../patients/PatientContext.jsx'
import { api } from '../../lib/api.js'
import { useSuggestion } from '../games/useSuggestion.js'
import CaregiverShell from './CaregiverShell.jsx'

// Reminders and memory prompts below are still sample data (those modules are not built yet).
// The summary numbers, the weekly chart and the suggestion come from the games the patient actually played.
const tints = ['bg-brand-100', 'bg-sun-100', 'bg-sky-100', 'bg-berry-100']

function buildStats(summary) {
  const diff = summary.thisWeek - summary.lastWeek
  return [
    { label: 'Activities this week', value: String(summary.thisWeek), note: summary.lastWeek ? `${diff >= 0 ? '+' : ''}${diff} from last week` : 'Played in the last 7 days' },
    { label: 'Finished to the end', value: `${summary.completed} of ${summary.thisWeek}`, note: 'Stopping early is perfectly fine' },
    { label: 'Average time', value: !summary.thisWeek ? '-' : summary.averageSeconds < 60 ? 'Under a minute' : `${Math.round(summary.averageSeconds / 60)} min`, note: 'Per activity' },
    { label: 'Reminders done', value: '12 of 14', note: 'Sample data', sample: true },
  ]
}

const reminders = [
  { time: '8:00 AM', title: 'Have a glass of water', state: 'Done' },
  { time: '10:30 AM', title: 'Short walk in the garden', state: 'Done' },
  { time: '1:00 PM', title: 'Lunch with family', state: 'Upcoming' },
  { time: '6:00 PM', title: 'Call Meena', state: 'Upcoming' },
]

const memories = [
  { icon: '👵', title: 'Grandchildren at Bihu', text: 'Photo prompt, shown on Tuesdays' },
  { icon: '🏡', title: 'The house in Shillong', text: 'Photo prompt, shown daily' },
]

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
  const stats = summary ? buildStats(summary) : []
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
              <label className="flex items-center gap-3 rounded-full bg-white py-2 pl-2 pr-5 ring-1 ring-sand">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-sun-100 text-xl" aria-hidden>{viewing.avatar}</span>
                <span className="leading-tight">
                  <span className="block text-sm text-ink-soft">Showing</span>
                  <select
                    aria-label="Patient"
                    value={viewing.id}
                    onChange={(e) => setViewId(e.target.value)}
                    className="bg-transparent font-bold"
                  >
                    {patients.map((p) => <option key={p.id} value={p.id}>{p.displayName}</option>)}
                  </select>
                </span>
              </label>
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

        <div className="mt-6 grid gap-6 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <h2 className="text-xl font-bold">Activities this week</h2>
            <p className="text-sm text-ink-soft">Number of activities played each day</p>
            <div className="mt-6 flex h-48 items-end gap-3">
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
                  <span className="text-sm font-bold text-ink-soft">{d.label}</span>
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
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Today's reminders <span className="ml-2 rounded-full bg-sand px-2 py-0.5 text-xs font-bold text-ink-soft">Sample</span></h2>
              <Button variant="secondary" className="!min-h-10 !px-4 text-sm">+ Add reminder</Button>
            </div>
            <ul className="mt-4 divide-y divide-sand">
              {reminders.map((r) => (
                <li key={r.title} className="flex items-center gap-4 py-3">
                  <span className="w-20 text-sm font-bold text-ink-soft">{r.time}</span>
                  <span className="flex-1 font-bold">{r.title}</span>
                  <span className={`rounded-full px-3 py-1 text-sm font-bold ${r.state === 'Done' ? 'bg-brand-100 text-brand-700' : 'bg-sun-100 text-ink'}`}>
                    {r.state === 'Done' ? '✓ ' : ''}{r.state}
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Memory prompts <span className="ml-2 rounded-full bg-sand px-2 py-0.5 text-xs font-bold text-ink-soft">Sample</span></h2>
            </div>
            <ul className="mt-4 space-y-3">
              {memories.map((m) => (
                <li key={m.title} className="flex gap-3 rounded-2xl bg-cream p-3">
                  <span className="grid h-12 w-12 place-items-center rounded-xl bg-white text-2xl" aria-hidden>{m.icon}</span>
                  <div><div className="font-bold">{m.title}</div><div className="text-sm text-ink-soft">{m.text}</div></div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
    </CaregiverShell>
  )
}
