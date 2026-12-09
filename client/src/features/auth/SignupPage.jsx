import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Logo, Button, Disclaimer } from '../../components/ui.jsx'
import { useAuth, ROLE_HOME } from './AuthContext.jsx'
import { Field, FormError } from './FormParts.jsx'
import RecoveryCodeNotice from './RecoveryCodeNotice.jsx'
import GoogleButton from './GoogleButton.jsx'

// Admins are not self-registered (SRS: admin accounts are managed by the team).
const roles = [
  { key: 'caregiver', icon: '🤝', label: 'Caregiver', hint: 'I look after someone' },
  { key: 'patient', icon: '🙂', label: 'Patient', hint: 'I want to play' },
]

export default function SignupPage() {
  const [params] = useSearchParams()
  const { user, register, adoptUser, googleSignIn } = useAuth()
  const navigate = useNavigate()
  const [role, setRole] = useState(params.get('role') === 'patient' ? 'patient' : 'caregiver')
  const [form, setForm] = useState({ displayName: '', email: '', password: '', consentAccepted: false })
  const [error, setError] = useState({ message: '', field: '' })
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState(null) // { user, recoveryCode } until the code is saved

  if (user && !created) return <Navigate to={ROLE_HOME[user.role]} replace />

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  // Google replaces the name/email/password fields, but the role and the terms still apply.
  const onGoogle = async (credential) => {
    setError({ message: '', field: '' })
    if (!form.consentAccepted) {
      return setError({ message: 'Please tick the box to accept the terms, then try Google again.', field: 'consentAccepted' })
    }
    try {
      const u = await googleSignIn(credential, { role, consentAccepted: true })
      navigate(ROLE_HOME[u.role], { replace: true })
    } catch (err) {
      setError({ message: err.message, field: err.field })
    }
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    setError({ message: '', field: '' })
    setBusy(true)
    try {
      setCreated(await register({ ...form, role }))
    } catch (err) {
      setError({ message: err.message, field: err.field })
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-brand-600 p-12 text-white md:flex">
        <Logo className="text-white" />
        <div>
          <h1 className="text-4xl font-bold">Let's set things up together.</h1>
          <p className="mt-4 max-w-md text-xl text-brand-100">It takes a minute. A caregiver can help set up a profile for the person they care for.</p>
        </div>
        <p className="text-brand-100">🌼 Your information stays private and is shared only with your permission.</p>
      </aside>

      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <Logo className="mb-8 md:hidden" />
          {created ? (
            <RecoveryCodeNotice
              code={created.recoveryCode}
              continueLabel="Continue to Smriti"
              onContinue={() => { adoptUser(created.user); navigate(ROLE_HOME[created.user.role], { replace: true }) }}
            />
          ) : (
          <>
          <h2 className="text-3xl font-bold">Create an account</h2>
          <p className="mt-1 text-ink-soft">I am signing up as</p>

          <div className="mt-4 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Role">
            {roles.map((r) => (
              <button
                key={r.key}
                type="button"
                role="radio"
                aria-checked={role === r.key}
                onClick={() => setRole(r.key)}
                className={`flex flex-col items-center gap-1 rounded-2xl border-2 py-4 text-base font-bold ${
                  role === r.key ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-sand bg-white text-ink-soft'
                }`}
              >
                <span className="text-3xl" aria-hidden>{r.icon}</span>
                {r.label}
                <span className="text-sm font-normal">{r.hint}</span>
              </button>
            ))}
          </div>

          <form className="mt-6 space-y-4" onSubmit={onSubmit}>
            <FormError>{error.message}</FormError>
            <Field label="Full name" autoComplete="name" required maxLength={80} value={form.displayName} onChange={set('displayName')} error={error.field === 'displayName'} placeholder="Your name" />
            <Field label="Email" type="email" autoComplete="email" required value={form.email} onChange={set('email')} error={error.field === 'email'} placeholder="you@example.com" />
            <Field label="Password" type="password" autoComplete="new-password" required minLength={8} value={form.password} onChange={set('password')} error={error.field === 'password'} placeholder="At least 8 characters" />
            <label className="flex items-start gap-3 rounded-2xl bg-sand/60 p-4 text-base">
              <input required type="checkbox" checked={form.consentAccepted} onChange={set('consentAccepted')} className="mt-1 h-6 w-6 shrink-0 accent-brand-600" />
              <span>I understand how my information is used and agree to the <strong>terms and privacy notice</strong>.</span>
            </label>
            <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? 'Creating account...' : 'Create account'}</Button>
          </form>

          <GoogleButton onCredential={onGoogle} text="signup_with" />

          <p className="mt-4 text-center text-base text-ink-soft">
            Already have an account? <Link to="/login" className="font-bold text-brand-700 underline">Sign in</Link>
          </p>
          <Disclaimer className="mt-8 text-sm" />
          </>
          )}
        </div>
      </main>
    </div>
  )
}
