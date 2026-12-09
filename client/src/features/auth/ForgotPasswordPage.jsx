import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Logo, Button } from '../../components/ui.jsx'
import { api } from '../../lib/api.js'
import { useAuth, ROLE_HOME } from './AuthContext.jsx'
import { Field, FormError } from './FormParts.jsx'
import RecoveryCodeNotice from './RecoveryCodeNotice.jsx'

export default function ForgotPasswordPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', recoveryCode: '', newPassword: '' })
  const [error, setError] = useState({ message: '', field: '' })
  const [busy, setBusy] = useState(false)
  const [newCode, setNewCode] = useState(null)

  // After a successful reset we keep showing the new code, even though nobody is signed in.
  if (user && !newCode) return <Navigate to={ROLE_HOME[user.role]} replace />

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const onSubmit = async (e) => {
    e.preventDefault()
    setError({ message: '', field: '' })
    setBusy(true)
    try {
      const d = await api('/auth/reset-password', { method: 'POST', body: form })
      setNewCode(d.recoveryCode)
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
          <h1 className="text-4xl font-bold">It happens to everyone.</h1>
          <p className="mt-4 max-w-md text-xl text-brand-100">Use the recovery code you saved when you signed up, and choose a new password.</p>
        </div>
        <p className="text-brand-100">🌼 No code? Ask your caregiver or the project team for help.</p>
      </aside>

      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <Logo className="mb-8 md:hidden" />
          {newCode ? (
            <>
              <p className="mb-4 rounded-2xl bg-brand-100 px-4 py-3 text-base font-bold text-brand-700" role="status">✓ Your password has been changed.</p>
              <RecoveryCodeNotice
                code={newCode}
                title="Here is your new recovery code"
                continueLabel="Go to sign in"
                onContinue={() => navigate('/login', { replace: true })}
              />
              <p className="mt-3 text-sm text-ink-soft">Your old recovery code no longer works.</p>
            </>
          ) : (
            <>
              <h2 className="text-3xl font-bold">Reset your password</h2>
              <p className="mt-1 text-ink-soft">Enter your email, your recovery code, and a new password.</p>
              <form className="mt-6 space-y-4" onSubmit={onSubmit}>
                <FormError>{error.message}</FormError>
                <Field label="Email" type="email" autoComplete="email" required value={form.email} onChange={set('email')} error={error.field === 'email'} placeholder="you@example.com" />
                <Field label="Recovery code" autoComplete="off" required value={form.recoveryCode} onChange={set('recoveryCode')} error={error.field === 'recoveryCode'} placeholder="XXXX-XXXX-XXXX-XXXX" />
                <Field label="New password" type="password" autoComplete="new-password" required minLength={8} value={form.newPassword} onChange={set('newPassword')} error={error.field === 'newPassword'} placeholder="At least 8 characters" />
                <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? 'Resetting...' : 'Reset password'}</Button>
              </form>
              <p className="mt-4 text-center text-base text-ink-soft">
                Remembered it? <Link to="/login" className="font-bold text-brand-700 underline">Back to sign in</Link>
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  )
}
