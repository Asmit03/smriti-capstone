import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Card, Button } from '../../components/ui.jsx'
import { Field, FormError } from '../auth/FormParts.jsx'
import CaregiverShell from '../dashboard/CaregiverShell.jsx'
import { usePatients } from '../patients/PatientContext.jsx'
import PatientSelect from '../patients/PatientSelect.jsx'
import { useReminders } from './useReminders.js'
import { formatTime, repeatLabel, STATES, WEEKDAYS } from './format.js'

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6]
const REPEATS = [['daily', 'Every day'], ['days', 'Some days'], ['once', 'Just once']]
const chip = (on) => `min-h-12 rounded-full px-5 font-bold ring-2 ${on ? 'bg-brand-50 text-brand-700 ring-brand-600' : 'bg-white ring-sand'}`

// Add (no `reminder`) or edit (with `reminder`) form.
function ReminderForm({ reminder, onSave, onDone }) {
  const [title, setTitle] = useState(reminder?.title || '')
  const [note, setNote] = useState(reminder?.note || '')
  const [time, setTime] = useState(reminder?.time || '')
  const [repeat, setRepeat] = useState(reminder?.date ? 'once' : reminder && reminder.days.length < 7 ? 'days' : 'daily')
  const [days, setDays] = useState(reminder?.days || [])
  const [date, setDate] = useState(reminder?.date || '')
  const [error, setError] = useState({ message: '', field: '' })
  const [busy, setBusy] = useState(false)
  const timezone = reminder?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone

  const submit = async (e) => {
    e.preventDefault()
    setError({ message: '', field: '' })
    setBusy(true)
    const schedule = repeat === 'once' ? { date } : { days: repeat === 'daily' ? EVERY_DAY : days }
    try {
      await onSave({ title, note, time, timezone, ...schedule })
      onDone()
    } catch (err) {
      setError({ message: err.message, field: err.field })
      setBusy(false)
    }
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <FormError>{error.message}</FormError>
      <Field label="Reminder" required maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} error={error.field === 'title'} placeholder="For example: Have a glass of water" />
      <Field label="A few kind words (optional)" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} error={error.field === 'note'} placeholder="For example: The blue cup is in the kitchen" />
      <div className="max-w-xs">
        <Field label="Time" type="time" required value={time} onChange={(e) => setTime(e.target.value)} error={error.field === 'time'} />
      </div>
      <div role="radiogroup" aria-label="How often" className="flex flex-wrap gap-2">
        {REPEATS.map(([key, label]) => (
          <button key={key} type="button" role="radio" aria-checked={repeat === key} onClick={() => setRepeat(key)} className={chip(repeat === key)}>{label}</button>
        ))}
      </div>
      {repeat === 'days' && (
        <div role="group" aria-label="Days" className="flex flex-wrap gap-2">
          {WEEKDAYS.map((label, d) => (
            <button
              key={label}
              type="button"
              aria-pressed={days.includes(d)}
              onClick={() => setDays((old) => (old.includes(d) ? old.filter((x) => x !== d) : [...old, d]))}
              className={chip(days.includes(d))}
            >{label}</button>
          ))}
        </div>
      )}
      {repeat === 'once' && (
        <div className="max-w-xs">
          <Field label="Date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} error={error.field === 'date'} />
        </div>
      )}
      <p className="text-sm text-ink-soft">Time zone: {timezone}</p>
      <div className="flex gap-3">
        <Button type="submit" disabled={busy}>{busy ? 'Saving...' : reminder ? 'Save changes' : 'Add reminder'}</Button>
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  )
}

export default function RemindersPage() {
  const { patients } = usePatients()
  const [params, setParams] = useSearchParams()
  const viewing = patients?.find((p) => p.id === params.get('patient')) || patients?.[0]
  const { data, send } = useReminders(viewing?.id)
  const [editing, setEditing] = useState(null) // 'new' | reminder id | null
  const [error, setError] = useState('')

  const show = (id) => {
    setEditing(null)
    setError('')
    setParams({ patient: id }, { replace: true })
  }
  const remove = async (r) => {
    if (!window.confirm(`Remove the reminder "${r.title}"?`)) return
    setError('')
    try { await send(`/${r.id}`, { method: 'DELETE' }) } catch (err) { setError(err.message) }
  }

  return (
    <CaregiverShell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-ink-soft">Caregiver view</p>
          <h1 className="text-3xl font-bold">Reminders</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {viewing && <PatientSelect patients={patients} viewing={viewing} onChange={show} />}
          {viewing && editing !== 'new' && <Button onClick={() => setEditing('new')}>+ Add reminder</Button>}
        </div>
      </div>
      <p className="mt-2 max-w-2xl text-ink-soft">
        Reminders appear in Smriti, on the patient&apos;s own screen, while it is open. No message, sound or phone alert is
        sent, so please do not rely on them for medicines or anything urgent.
      </p>

      <div className="mt-6 space-y-4">
        <FormError>{error}</FormError>
        {patients === null && <p className="text-ink-soft">Loading...</p>}
        {patients?.length === 0 && (
          <Card><p className="mb-4 text-lg">Add a patient first, then you can set reminders for them.</p><Button to="/caregiver/patients">+ Add a patient</Button></Card>
        )}
        {viewing && editing === 'new' && (
          <Card>
            <h2 className="mb-4 text-xl font-bold">New reminder for {viewing.displayName}</h2>
            <ReminderForm onSave={(body) => send('', { method: 'POST', body })} onDone={() => setEditing(null)} />
          </Card>
        )}
        {viewing && data === undefined && <p className="text-ink-soft">Loading...</p>}
        {data === null && <Card><p>We could not load the reminders. We will try again in a minute.</p></Card>}
        {data?.reminders.length === 0 && editing !== 'new' && <Card><p className="text-lg">No reminders yet for {viewing.displayName}.</p></Card>}

        {data?.reminders.map((r) => (
          <Card key={r.id}>
            {editing === r.id ? (
              <ReminderForm reminder={r} onSave={(body) => send(`/${r.id}`, { method: 'PUT', body })} onDone={() => setEditing(null)} />
            ) : (
              <div className="flex flex-wrap items-center gap-4">
                <span className="w-24 text-lg font-bold">{formatTime(r.time)}</span>
                <div className="min-w-48 flex-1">
                  <div className="text-lg font-bold break-words">{r.title}</div>
                  {r.note && <div className="text-ink-soft break-words">{r.note}</div>}
                  <div className="text-sm text-ink-soft">{repeatLabel(r)}{r.today && ` · Today: ${STATES[r.today.state].label}`}</div>
                </div>
                <Button variant="secondary" className="!min-h-10 !px-4 text-sm" aria-label={`Edit ${r.title}`} onClick={() => setEditing(r.id)}>Edit</Button>
                <Button variant="secondary" className="!min-h-10 !px-4 text-sm" aria-label={`Remove ${r.title}`} onClick={() => remove(r)}>Remove</Button>
              </div>
            )}
          </Card>
        ))}
      </div>
    </CaregiverShell>
  )
}
