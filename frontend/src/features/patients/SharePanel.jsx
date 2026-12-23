import { useEffect, useState } from 'react'
import { Button } from '../../components/ui.jsx'
import { api } from '../../lib/api.js'
import { Field, FormError } from '../auth/FormParts.jsx'
import { usePatients } from './PatientContext.jsx'

const small = '!min-h-10 !px-4 text-sm'
const AGREED = { patient: 'the patient', representative: 'someone who can decide for them' }
const when = (at, options = { dateStyle: 'medium' }) => new Date(at).toLocaleString(undefined, options)

// Who can open this profile. The caregiver who created it can also invite and remove people.
// If the consent wording changes, change SHARE_TEXT_VERSION in backend/src/routes/sharing.js too.
export function SharePanel({ profile, onClose }) {
  const [data, setData] = useState(null)
  const [consentBy, setConsentBy] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const path = `/patients/${profile.id}/sharing`

  useEffect(() => {
    let cancelled = false
    api(path)
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(err.message))
    return () => { cancelled = true }
  }, [path])

  const run = async (work) => {
    setBusy(true)
    setError('')
    try { setData(await work()) } catch (err) { setError(err.message) }
    setBusy(false)
  }
  const invite = (e) => {
    e.preventDefault()
    run(async () => {
      const d = await api(`${path}/invite`, { method: 'POST', body: { consentBy, confirmed } })
      setConsentBy('')
      setConfirmed(false)
      return d
    })
  }
  const removePerson = (p) => {
    if (!window.confirm(`Remove ${p.name}? They will no longer be able to open ${profile.displayName}'s profile.`)) return
    run(async () => {
      await api(`${path}/people/${p.id}`, { method: 'DELETE' })
      return api(path)
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Who can open {profile.displayName}&apos;s profile</h2>
        <Button variant="secondary" className={small} onClick={onClose}>Close</Button>
      </div>
      <FormError>{error}</FormError>
      {!data && !error && <p className="text-ink-soft">Loading...</p>}
      {data && (
        <ul className="divide-y divide-sand">
          {data.people.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-40 flex-1">
                <div className="font-bold break-words">{p.name}{p.isYou && ' (you)'}</div>
                <div className="text-sm text-ink-soft">
                  {p.isOwner ? 'Created this profile' : p.since ? `Since ${when(p.since)}. Agreed by ${AGREED[p.consentBy]}.` : 'Has access'}
                </div>
              </div>
              {profile.isOwner && !p.isOwner && (
                <Button variant="secondary" className={small} disabled={busy} onClick={() => removePerson(p)}>Remove<span className="sr-only"> {p.name}</span></Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {data?.inviteExpiresAt && profile.isOwner && (
        <div className="rounded-2xl bg-sun-100 p-5" role="status">
          {data.code ? (
            <>
              <p className="font-bold">Invite code</p>
              <p className="my-1 font-mono text-3xl font-bold tracking-widest">{data.code.slice(0, 4)}-{data.code.slice(4)}</p>
              <p>Give it to the other caregiver yourself. They sign in, open Patients and choose &quot;Enter an invite code&quot;. It is only shown now, and works once.</p>
            </>
          ) : (
            <p>An invite is waiting to be used. If the code was lost, make a new one below and the old one stops working.</p>
          )}
          <p className="mt-1 text-sm">Works until {when(data.inviteExpiresAt, { dateStyle: 'medium', timeStyle: 'short' })}.</p>
          <Button variant="secondary" className={`mt-3 ${small}`} disabled={busy} onClick={() => run(() => api(`${path}/invite`, { method: 'DELETE' }))}>Cancel this invite</Button>
        </div>
      )}

      {data && !data.code && profile.isOwner && (
        <form className="space-y-3 rounded-2xl bg-cream p-5" onSubmit={invite}>
          <h3 className="text-lg font-bold">Invite another caregiver</h3>
          <p className="text-ink-soft">
            They will see {profile.displayName}&apos;s activity, reminders and memories, including photos. They can change them, edit
            the profile and hand over the screen. They cannot delete the profile or share it further.
          </p>
          <fieldset>
            <legend className="mb-1 font-bold">Who agreed to this?</legend>
            {[['patient', `${profile.displayName} agreed`], ['representative', `Someone who can decide for ${profile.displayName} agreed`]].map(([value, label]) => (
              <label key={value} className="flex min-h-11 items-center gap-3">
                <input type="radio" name={`consent-${profile.id}`} required checked={consentBy === value} onChange={() => setConsentBy(value)} className="h-5 w-5 shrink-0 accent-brand-600" />
                {label}
              </label>
            ))}
          </fieldset>
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" required checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="h-5 w-5 shrink-0 accent-brand-600" />
            I explained what will be shared, and that it can be stopped at any time.
          </label>
          <Button type="submit" disabled={busy}>{busy ? 'Please wait...' : 'Make an invite code'}</Button>
        </form>
      )}
    </div>
  )
}

export function JoinForm({ onDone, onCancel }) {
  const { refresh } = usePatients()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { name } = await api('/patients/join', { method: 'POST', body: { code } })
      await refresh().catch(() => {}) // joined either way; a reload shows it
      onDone(name)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <h2 className="text-xl font-bold">Enter an invite code</h2>
      <p className="text-ink-soft">Another caregiver can make this code for you from their own Patients page.</p>
      <FormError>{error}</FormError>
      <div className="max-w-xs">
        <Field label="Invite code" required autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={12} value={code} onChange={(e) => setCode(e.target.value)} error={error} placeholder="ABCD-2345" />
      </div>
      <div className="flex gap-3">
        <Button type="submit" disabled={busy}>{busy ? 'Checking...' : 'Join'}</Button>
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}
