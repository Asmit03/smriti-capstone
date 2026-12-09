import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Logo, Button } from '../../components/ui.jsx'
import { useAuth, ROLE_HOME } from './AuthContext.jsx'
import { Loading } from './RequireRole.jsx'
import { Field, FormError } from './FormParts.jsx'

export default function VerifyEmailPage() {
  const { user, verifyEmail, resendVerification, logout } = useAuth()
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [error, setError] = useState({ message: '', field: '' })
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [cooldown, setCooldown] = useState(60) // a code was just emailed at signup

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  if (user === undefined) return <Loading />
  if (!user) return <Navigate to="/login" replace />
  if (user.emailVerified) return <Navigate to={ROLE_HOME[user.role]} replace />

  const submit = async (e) => {
    e.preventDefault()
    setError({ message: '', field: '' })
    setNotice('')
    setBusy(true)
    try {
      const u = await verifyEmail(code)
      navigate(ROLE_HOME[u.role], { replace: true })
    } catch (err) {
      setError({ message: err.message, field: err.field })
      setBusy(false)
    }
  }

  const resend = async () => {
    setError({ message: '', field: '' })
    setNotice('')
    try {
      await resendVerification()
      setNotice('We sent a new code. Please check your inbox (and spam folder).')
      setCooldown(60)
      setCode('')
    } catch (err) {
      setError({ message: err.message, field: '' })
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">
        <Logo className="mb-8" />
        <h1 className="text-3xl font-bold">Check your email</h1>
        <p className="mt-2 text-lg text-ink-soft">
          We sent a 6-digit code to <strong className="text-ink">{user.email}</strong>. Enter it below to confirm this is your address.
          The code works for 15 minutes.
        </p>

        <form className="mt-6 space-y-4" onSubmit={submit}>
          <FormError>{error.message}</FormError>
          {notice && <p role="status" className="rounded-2xl bg-brand-50 px-4 py-3 text-base font-bold text-ink">{notice}</p>}
          <Field
            label="Verification code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            error={error.field === 'code'}
            placeholder="123456"
          />
          <Button type="submit" size="lg" className="w-full" disabled={busy || code.length !== 6}>
            {busy ? 'Checking...' : 'Verify email'}
          </Button>
        </form>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <Button variant="secondary" onClick={resend} disabled={cooldown > 0}>
            {cooldown > 0 ? `Send a new code (${cooldown}s)` : 'Send a new code'}
          </Button>
          <button type="button" className="text-base font-bold text-brand-700 underline" onClick={() => { navigate('/'); logout() }}>
            Use a different account
          </button>
        </div>
      </div>
    </div>
  )
}
