import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Logo, Button, Disclaimer } from '../../components/ui.jsx'
import { useAuth, ROLE_HOME } from './AuthContext.jsx'
import { Field, FormError } from './FormParts.jsx'
import GoogleButton from './GoogleButton.jsx'

export default function LoginPage() {
  const { user, login, googleSignIn } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // Already signed in (for example after a refresh): go straight to your own home.
  if (user) return <Navigate to={ROLE_HOME[user.role]} replace />

  const onSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const u = await login(email, password)
      navigate(ROLE_HOME[u.role], { replace: true })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const onGoogle = async (credential) => {
    setError('')
    try {
      const u = await googleSignIn(credential)
      navigate(ROLE_HOME[u.role], { replace: true })
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-brand-600 p-12 text-white md:flex">
        <Logo className="text-white" />
        <div>
          <h1 className="text-4xl font-bold">Welcome back. We saved your place.</h1>
          <p className="mt-4 max-w-md text-xl text-brand-100">Your games, reminders and favourite memories are waiting.</p>
        </div>
        <p className="text-brand-100">🌼 Take your time. There is no hurry here.</p>
      </aside>

      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <Logo className="mb-8 md:hidden" />
          <h2 className="text-3xl font-bold">Sign in</h2>
          <p className="mt-1 text-ink-soft">Use the email and password you signed up with.</p>

          <form className="mt-6 space-y-4" onSubmit={onSubmit}>
            <FormError>{error}</FormError>
            <Field label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            <Field label="Password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" />
            <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</Button>
            <p className="text-center"><Link to="/forgot-password" className="font-bold text-brand-700 underline">Forgot your password?</Link></p>
          </form>

          <GoogleButton onCredential={onGoogle} text="signin_with" />

          <p className="mt-4 text-center text-base text-ink-soft">
            New here? <Link to="/signup" className="font-bold text-brand-700 underline">Create an account</Link>
          </p>
          <Disclaimer className="mt-8 text-sm" />
        </div>
      </main>
    </div>
  )
}
