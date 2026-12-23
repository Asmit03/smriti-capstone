import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Card, Button } from '../../components/ui.jsx'
import { Field, FormError } from '../auth/FormParts.jsx'
import CaregiverShell from '../dashboard/CaregiverShell.jsx'
import { usePatients } from '../patients/PatientContext.jsx'
import PatientSelect from '../patients/PatientSelect.jsx'
import { shrinkPhoto } from './shrinkPhoto.js'
import { useMemories } from './useMemories.js'

// Add (no `memory`) or edit (with `memory`) form.
function MemoryForm({ memory, onSave, onDone }) {
  const [title, setTitle] = useState(memory?.title || '')
  const [text, setText] = useState(memory?.text || '')
  const [photo, setPhoto] = useState('') // a newly chosen photo, base64
  const [error, setError] = useState({ message: '', field: '' })
  const [busy, setBusy] = useState(false)
  const preview = photo ? `data:image/jpeg;base64,${photo}` : memory?.photoUrl

  const choose = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setError({ message: '', field: '' })
    setBusy(true)
    try {
      setPhoto(await shrinkPhoto(file))
    } catch (err) {
      e.target.value = ''
      setPhoto('')
      setError({ message: err.message, field: 'photo' })
    }
    setBusy(false)
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!preview) return setError({ message: 'Please choose a photo', field: 'photo' })
    setError({ message: '', field: '' })
    setBusy(true)
    try {
      await onSave({ title, text, ...(photo && { photo }) })
      onDone()
    } catch (err) {
      setError({ message: err.message, field: err.field })
      setBusy(false)
    }
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <FormError>{error.message}</FormError>
      {preview && <img src={preview} alt="The chosen photo" className="max-h-60 rounded-2xl" />}
      <label className="block">
        <span className="mb-1 block text-base font-bold">{memory ? 'Change the photo (optional)' : 'Photo'}</span>
        <input
          type="file"
          accept="image/*"
          onChange={choose}
          aria-invalid={error.field === 'photo'}
          className="block w-full text-base file:mr-4 file:min-h-12 file:rounded-full file:border-0 file:bg-brand-50 file:px-5 file:font-bold file:text-brand-700"
        />
      </label>
      <Field label="Who or what is this?" required maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} error={error.field === 'title'} placeholder="For example: Meera, your sister" />
      <Field label="A few kind words (optional)" maxLength={300} value={text} onChange={(e) => setText(e.target.value)} error={error.field === 'text'} placeholder="For example: You grew up together in Shillong" />
      <div className="flex gap-3">
        <Button type="submit" disabled={busy}>{busy ? 'Please wait...' : memory ? 'Save changes' : 'Add memory'}</Button>
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  )
}

export default function MemoriesPage() {
  const { patients } = usePatients()
  const [params, setParams] = useSearchParams()
  const viewing = patients?.find((p) => p.id === params.get('patient')) || patients?.[0]
  const { data, send } = useMemories(viewing?.id)
  const [editing, setEditing] = useState(null) // 'new' | memory id | null
  const [error, setError] = useState('')

  const show = (id) => {
    setEditing(null)
    setError('')
    setParams({ patient: id }, { replace: true })
  }
  const remove = async (m) => {
    if (!window.confirm(`Remove "${m.title}"? The photo will be deleted and cannot be brought back.`)) return
    setError('')
    try { await send(`/${m.id}`, { method: 'DELETE' }) } catch (err) { setError(err.message) }
  }

  return (
    <CaregiverShell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-ink-soft">Caregiver view</p>
          <h1 className="text-3xl font-bold">Memories</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {viewing && <PatientSelect patients={patients} viewing={viewing} onChange={show} />}
          {viewing && editing !== 'new' && <Button onClick={() => setEditing('new')}>+ Add memory</Button>}
        </div>
      </div>
      <p className="mt-2 max-w-2xl text-ink-soft">
        Familiar faces and places, shown one at a time on the patient&apos;s own screen. Only the caregivers of this
        profile and the patient&apos;s own screen can see them. Please add only photos you are allowed to share.
      </p>

      <div className="mt-6 space-y-4">
        <FormError>{error}</FormError>
        {patients === null && <p className="text-ink-soft">Loading...</p>}
        {patients?.length === 0 && (
          <Card><p className="mb-4 text-lg">Add a patient first, then you can add memories for them.</p><Button to="/caregiver/patients">+ Add a patient</Button></Card>
        )}
        {viewing && editing === 'new' && (
          <Card>
            <h2 className="mb-4 text-xl font-bold">New memory for {viewing.displayName}</h2>
            <MemoryForm onSave={(body) => send('', { method: 'POST', body })} onDone={() => setEditing(null)} />
          </Card>
        )}
        {viewing && data === undefined && <p className="text-ink-soft">Loading...</p>}
        {data === null && <Card><p>We could not load the memories. Please refresh the page to try again.</p></Card>}
        {data?.length === 0 && editing !== 'new' && <Card><p className="text-lg">No memories yet for {viewing.displayName}.</p></Card>}

        {data?.map((m) => (
          <Card key={m.id}>
            {editing === m.id ? (
              <MemoryForm memory={m} onSave={(body) => send(`/${m.id}`, { method: 'PUT', body })} onDone={() => setEditing(null)} />
            ) : (
              <div className="flex flex-wrap items-center gap-4">
                <img src={m.photoUrl} alt="" className="h-20 w-20 rounded-2xl bg-sand object-cover" />
                <div className="min-w-48 flex-1">
                  <div className="text-lg font-bold break-words">{m.title}</div>
                  {m.text && <div className="text-ink-soft break-words">{m.text}</div>}
                </div>
                <Button variant="secondary" className="!min-h-10 !px-4 text-sm" aria-label={`Edit ${m.title}`} onClick={() => setEditing(m.id)}>Edit</Button>
                <Button variant="secondary" className="!min-h-10 !px-4 text-sm" aria-label={`Remove ${m.title}`} onClick={() => remove(m)}>Remove</Button>
              </div>
            )}
          </Card>
        ))}
      </div>
    </CaregiverShell>
  )
}
