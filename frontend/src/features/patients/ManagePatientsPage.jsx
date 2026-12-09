import { useState } from 'react'
import { Card, Button } from '../../components/ui.jsx'
import { Field, FormError } from '../auth/FormParts.jsx'
import CaregiverShell from '../dashboard/CaregiverShell.jsx'
import { usePatients, AVATARS } from './PatientContext.jsx'

function AvatarPicker({ value, onChange }) {
  return (
    <div role="radiogroup" aria-label="Picture" className="flex flex-wrap gap-2">
      {AVATARS.map((a) => (
        <button
          key={a}
          type="button"
          role="radio"
          aria-checked={value === a}
          onClick={() => onChange(a)}
          className={`h-14 w-14 rounded-2xl text-3xl ${value === a ? 'bg-brand-50 ring-2 ring-brand-600' : 'bg-white ring-1 ring-sand'}`}
        >
          {a}
        </button>
      ))}
    </div>
  )
}

// Add (no `profile`) or edit (with `profile`) form.
function ProfileForm({ profile, onDone }) {
  const { create, update } = usePatients()
  const [name, setName] = useState(profile?.displayName || '')
  const [avatar, setAvatar] = useState(profile?.avatar || AVATARS[0])
  const [pin, setPin] = useState('')
  const [removePin, setRemovePin] = useState(false)
  const [error, setError] = useState({ message: '', field: '' })
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError({ message: '', field: '' })
    setBusy(true)
    try {
      const fields = { displayName: name, avatar }
      if (pin) fields.pin = pin
      if (profile) {
        if (removePin) fields.pin = null
        await update(profile.id, fields)
      } else {
        await create(fields)
      }
      onDone()
    } catch (err) {
      setError({ message: err.message, field: err.field })
      setBusy(false)
    }
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <FormError>{error.message}</FormError>
      <Field label="Name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} error={error.field === 'displayName'} placeholder="For example: Amma" />
      <div>
        <span className="mb-1 block text-base font-bold">Picture</span>
        <AvatarPicker value={avatar} onChange={setAvatar} />
      </div>
      <Field
        label={profile?.hasPin ? 'New PIN (optional)' : '4-digit PIN (optional)'}
        inputMode="numeric"
        pattern="\d{4}"
        maxLength={4}
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
        error={error.field === 'pin'}
        placeholder="Leave empty for none"
      />
      {profile?.hasPin && (
        <label className="flex items-center gap-3 text-base">
          <input type="checkbox" checked={removePin} onChange={(e) => setRemovePin(e.target.checked)} className="h-5 w-5 accent-brand-600" />
          Remove the PIN
        </label>
      )}
      <div className="flex gap-3">
        <Button type="submit" disabled={busy}>{busy ? 'Saving...' : profile ? 'Save changes' : 'Add profile'}</Button>
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  )
}

export default function ManagePatientsPage() {
  const { patients, remove } = usePatients()
  const [editing, setEditing] = useState(null) // 'new' | profile id | null
  const [error, setError] = useState('')

  const confirmRemove = async (p) => {
    if (!window.confirm(`Delete ${p.displayName}'s profile? This cannot be undone.`)) return
    setError('')
    try { await remove(p.id) } catch (err) { setError(err.message) }
  }

  return (
    <CaregiverShell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-ink-soft">Caregiver view</p>
          <h1 className="text-3xl font-bold">Patients</h1>
        </div>
        <div className="flex gap-3">
          <Button variant="secondary" to="/who">Hand over to patient</Button>
          {editing !== 'new' && <Button onClick={() => setEditing('new')}>+ Add a patient</Button>}
        </div>
      </div>
      <p className="mt-2 max-w-2xl text-ink-soft">
        Each person you care for gets a profile. They do not need an email or password: they tap their picture on the
        &quot;Who is playing?&quot; screen, and a PIN is optional.
      </p>

      <div className="mt-6 space-y-4">
        <FormError>{error}</FormError>
        {editing === 'new' && <Card><h2 className="mb-4 text-xl font-bold">New patient</h2><ProfileForm onDone={() => setEditing(null)} /></Card>}

        {patients === null && <p className="text-ink-soft">Loading...</p>}
        {patients?.length === 0 && editing !== 'new' && (
          <Card><p className="text-lg">No patients yet. Add the first one to get started.</p></Card>
        )}

        {patients?.map((p) => (
          <Card key={p.id}>
            {editing === p.id ? (
              <ProfileForm profile={p} onDone={() => setEditing(null)} />
            ) : (
              <div className="flex flex-wrap items-center gap-4">
                <span className="grid h-14 w-14 place-items-center rounded-full bg-sun-100 text-3xl" aria-hidden>{p.avatar}</span>
                <div className="flex-1">
                  <div className="text-lg font-bold">{p.displayName}</div>
                  <div className="text-sm text-ink-soft">{p.hasPin ? '🔒 PIN set' : 'No PIN'}</div>
                </div>
                <Button variant="secondary" className="!min-h-10 !px-4 text-sm" onClick={() => setEditing(p.id)}>Edit</Button>
                <Button variant="secondary" className="!min-h-10 !px-4 text-sm" onClick={() => confirmRemove(p)}>Delete</Button>
              </div>
            )}
          </Card>
        ))}
      </div>
    </CaregiverShell>
  )
}
