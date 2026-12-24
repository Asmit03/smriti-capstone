import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Logo, Button } from '../../components/ui.jsx'
import { useT } from '../../lib/i18n.js'
import { Loading } from '../auth/RequireRole.jsx'
import { FormError } from '../auth/FormParts.jsx'
import { usePatients } from './PatientContext.jsx'

// Shared-device screen: the patient taps their own picture. The caregiver stays signed in behind it.
export default function WhoIsPlayingPage() {
  const t = useT()
  const { patients, select, verifyPin } = usePatients()
  const navigate = useNavigate()
  const [asking, setAsking] = useState(null) // profile waiting for its PIN
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')

  if (patients === null) return <Loading />

  const open = (p) => {
    select(p.id)
    navigate('/play')
  }

  const choose = (p) => {
    if (!p.hasPin) return open(p)
    setAsking(p)
    setPin('')
    setError('')
  }

  const submitPin = async (value) => {
    try {
      await verifyPin(asking.id, value)
      open(asking)
    } catch (err) {
      setError(err.message)
      setPin('')
    }
  }

  const press = (digit) => {
    if (pin.length >= 4) return
    const next = pin + digit
    setPin(next)
    setError('')
    if (next.length === 4) submitPin(next)
  }

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-5">
        <Logo />
        <Button variant="secondary" to="/caregiver">{t('Caregiver area')}</Button>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-16">
        {asking ? (
          <div className="mx-auto max-w-sm text-center">
            <div className="text-7xl" aria-hidden>{asking.avatar}</div>
            <h1 className="mt-3 text-3xl font-bold">{t('Hello, {name}', { name: asking.displayName })}</h1>
            <p className="mt-1 text-lg text-ink-soft">{t('Please enter your 4-digit PIN')}</p>
            <div className="mt-5 flex justify-center gap-3" role="img" aria-label={t('{n} of 4 digits entered', { n: pin.length })}>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={`h-5 w-5 rounded-full ring-2 ring-sand ${i < pin.length ? 'bg-brand-600' : 'bg-sand'}`} />
              ))}
            </div>
            <div className="mt-4"><FormError>{t(error)}</FormError></div>
            <div className="mt-5 grid grid-cols-3 gap-3">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button key={d} type="button" onClick={() => press(d)} className="h-20 rounded-2xl bg-white text-3xl font-bold ring-2 ring-sand hover:bg-brand-50">{d}</button>
              ))}
              <button type="button" onClick={() => setPin(pin.slice(0, -1))} className="h-20 rounded-2xl bg-sand/60 text-lg font-bold" aria-label={t('Delete last digit')}>⌫</button>
              <button type="button" onClick={() => press('0')} className="h-20 rounded-2xl bg-white text-3xl font-bold ring-2 ring-sand hover:bg-brand-50">0</button>
              <span />
            </div>
            <Button variant="secondary" className="mt-6" onClick={() => setAsking(null)}>{t('Back')}</Button>
          </div>
        ) : (
          <>
            <h1 className="text-4xl font-bold">{t('Who is playing today?')}</h1>
            <p className="mt-2 text-xl text-ink-soft">{t('Tap your picture to begin.')}</p>

            {patients.length === 0 ? (
              <div className="mt-8 rounded-card bg-brand-50 p-8 ring-1 ring-brand-100">
                <p className="text-xl">{t('There are no profiles yet. A caregiver can add the first one.')}</p>
                <Button className="mt-4" to="/caregiver/patients">{t('Add a profile')}</Button>
              </div>
            ) : (
              <div className="mt-8 grid gap-6 sm:grid-cols-2 md:grid-cols-3">
                {patients.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => choose(p)}
                    className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-[2rem] bg-white p-8 text-center shadow-sm ring-1 ring-sand transition hover:-translate-y-1 hover:shadow-lg"
                  >
                    <span className="text-7xl" aria-hidden>{p.avatar}</span>
                    <span className="font-display text-2xl font-bold">{p.displayName}</span>
                    {p.hasPin && <span className="text-sm text-ink-soft">🔒 {t('PIN needed')}</span>}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
