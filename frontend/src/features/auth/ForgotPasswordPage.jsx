import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Logo, Button } from '../../components/ui.jsx'
import { api } from '../../lib/api.js'
import { useAuth, ROLE_HOME } from './AuthContext.jsx'
import { Field, FormError } from './FormParts.jsx'

// Step 1 of a reset: ask for the email and send a link. The page shows "Link sent" whether or not
// the email has an account (the server answers the same either way), so nobody can use it to find
// out who has signed up.
export default function ForgotPasswordPage() {
  const { user } = useAuth()
  const [email, setEmail] = useState('')
  const [error, setError] = useState({ message: '', field: '' })
  const [busy, setBusy] = useState(false)
  const [sentTo, setSentTo] = useState('')

  if (user) return <Navigate to={ROLE_HOME[user.role]} replace />

  const onSubmit = async (e) => {
    e.preventDefault()
    setError({ message: '', field: '' })
    setBusy(true)
    try {
      await api('/auth/forgot-password', { method: 'POST', body: { email } })
      setSentTo(email.trim())
    } catch (err) {
      setError({ message: err.message, field: err.field })
    }
    setBusy(false)
  }

  return (
    <AuthShell>
      {sentTo ? (
        <>
          <p className="rounded-2xl bg-brand-100 px-4 py-3 text-lg font-bold text-brand-700" role="status">✓ Link sent</p>
          <p className="mt-4 text-lg text-ink-soft">
            We have sent a link to <strong className="text-ink">{sentTo}</strong>. Open it to choose a new password.
            The link works once, for 30 minutes.
          </p>
          <p className="mt-3 text-ink-soft">Nothing arrived after a few minutes? Look in the spam folder, or ask again in a minute.</p>
          <Button variant="secondary" className="mt-6" onClick={() => setSentTo('')}>Send another link</Button>
          <p className="mt-6 text-base"><Link to="/login" className="font-bold text-brand-700 underline">Back to sign in</Link></p>
        </>
      ) : (
        <>
          <h2 className="text-3xl font-bold">Forgot your password?</h2>
          <p className="mt-1 text-ink-soft">Enter the email you signed up with and we will send you a link to choose a new one.</p>
          <form className="mt-6 space-y-4" onSubmit={onSubmit}>
            <FormError>{error.message}</FormError>
            <Field label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} error={error.field === 'email'} placeholder="you@example.com" />
            <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? 'Sending...' : 'Send reset link'}</Button>
          </form>
          <p className="mt-4 text-center text-base text-ink-soft">
            Remembered it? <Link to="/login" className="font-bold text-brand-700 underline">Back to sign in</Link>
          </p>
        </>
      )}
    </AuthShell>
  )
}

// The two-column layout shared by the forgot and reset pages.
export function AuthShell({ children }) {
  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-brand-600 p-12 text-white md:flex">
        <Logo className="text-white" />
        <div>
          <h1 className="text-4xl font-bold">It happens to everyone.</h1>
          <p className="mt-4 max-w-md text-xl text-brand-100">We will email you a link, and you can choose a new password in a minute.</p>
        </div>
        <p className="text-brand-100">🌼 Signed up with Google? Use "Sign in with Google" instead: there is no password to reset.</p>
      </aside>
      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <Logo className="mb-8 md:hidden" />
          {children}
        </div>
      </main>
    </div>
  )
}
