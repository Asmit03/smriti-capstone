import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Card, Button } from '../../components/ui.jsx'
import { api } from '../../lib/api.js'
import { FormError } from '../auth/FormParts.jsx'
import CaregiverShell from '../dashboard/CaregiverShell.jsx'
import { games } from '../games/gameCatalog.js'
import { playable } from '../games/registry.js'
import { usePatients } from '../patients/PatientContext.jsx'
import PatientSelect from '../patients/PatientSelect.jsx'

const dayOf = (s) => new Date(s.endedAt).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const timeOf = (s) => new Date(s.endedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
const lasted = (seconds) => (seconds < 60 ? 'under a minute' : `${Math.round(seconds / 60)} min`)

function describe(s) {
  const level = playable[s.gameKey]?.levels.find((l) => l.level === s.level)?.name
  const hints = s.hintsUsed ? `${s.hintsUsed} ${s.hintsUsed === 1 ? 'hint' : 'hints'}` : ''
  return [level && `Level: ${level}`, lasted(s.durationSeconds), hints].filter(Boolean).join(' · ')
}

// Remounted for each patient (see `key` below), so one person's history never shows under another's name.
function History({ patient }) {
  const [sessions, setSessions] = useState(null)
  const [more, setMore] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const path = `/patients/${patient.id}/game-sessions`

  useEffect(() => {
    let cancelled = false
    api(path)
      .then((d) => { if (!cancelled) { setSessions(d.sessions); setMore(d.more) } })
      .catch((err) => !cancelled && setError(err.message))
    return () => { cancelled = true }
  }, [path])

  const older = async () => {
    setBusy(true)
    setError('')
    try {
      const d = await api(`${path}?before=${encodeURIComponent(sessions.at(-1).endedAt)}`)
      setSessions((old) => [...old, ...d.sessions])
      setMore(d.more)
    } catch (err) { setError(err.message) }
    setBusy(false)
  }

  const days = new Map()
  for (const s of sessions || []) days.set(dayOf(s), [...(days.get(dayOf(s)) || []), s])
  return (
    <div className="mt-6 max-w-3xl space-y-4">
      {!sessions && !error && <p className="text-ink-soft">Loading...</p>}
      {sessions?.length === 0 && (
        <Card><p className="mb-4 text-lg">{patient.displayName} has not played yet. Games appear here after they are played.</p><Button to="/who">Hand over to patient</Button></Card>
      )}
      {[...days].map(([day, list]) => (
        <Card key={day}>
          <h2 className="text-xl font-bold">{day}</h2>
          <ul className="mt-2 divide-y divide-sand">
            {list.map((s) => {
              const game = games.find((g) => g.key === s.gameKey)
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                  <span className="text-3xl" aria-hidden>{game?.icon}</span>
                  <div className="min-w-40 flex-1">
                    <div className="font-bold">{game?.name || s.gameKey}</div>
                    <div className="text-sm text-ink-soft">{timeOf(s)} · {describe(s)}</div>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-sm font-bold ${s.outcome === 'completed' ? 'bg-brand-100' : 'bg-sand'}`}>
                    {s.outcome === 'completed' ? 'Finished' : 'Stopped early'}
                  </span>
                </li>
              )
            })}
          </ul>
        </Card>
      ))}
      <FormError>{error}</FormError>
      {more && <Button variant="secondary" onClick={older} disabled={busy}>{busy ? 'Loading...' : 'Show older games'}</Button>}
    </div>
  )
}

export default function ActivityPage() {
  const { patients } = usePatients()
  const [params, setParams] = useSearchParams()
  const viewing = patients?.find((p) => p.id === params.get('patient')) || patients?.[0]
  return (
    <CaregiverShell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-ink-soft">Caregiver view</p>
          <h1 className="text-3xl font-bold">Activity</h1>
        </div>
        {viewing && <PatientSelect patients={patients} viewing={viewing} onChange={(id) => setParams({ patient: id }, { replace: true })} />}
      </div>
      <p className="mt-2 max-w-2xl text-ink-soft">
        The games played on this profile. This is a record of time spent together, not a score or a health assessment.
        Stopping early is perfectly fine.
      </p>
      {patients === null && <p className="mt-6 text-ink-soft">Loading...</p>}
      {patients?.length === 0 && (
        <Card className="mt-6"><p className="mb-4 text-lg">Add a patient first, then their games will appear here.</p><Button to="/caregiver/patients">+ Add a patient</Button></Card>
      )}
      {viewing && <History key={viewing.id} patient={viewing} />}
    </CaregiverShell>
  )
}
