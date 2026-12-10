import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui.jsx'
import { api } from '../../lib/api.js'
import { useAuth } from './AuthContext.jsx'
import { Field, FormError } from './FormParts.jsx'
import { AuthShell } from './ForgotPasswordPage.jsx'

// Step 2 of a reset: the page the emailed link opens (/reset-password?token=...).
export default function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const { user, logout } = useAuth()
  const [form, setForm] = useState({ newPassword: '', confirm: '' })
  const [error, setError] = useState({ message: '', field: '', code: '' })
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const onSubmit = async (e) => {
    e.preventDefault()
    if (form.newPassword !== form.confirm) {
      return setError({ message: 'The two passwords are not the same', field: 'confirm', code: '' })
    }
    setError({ message: '', field: '', code: '' })
    setBusy(true)
    try {
      await api('/auth/reset-password', { method: 'POST', body: { token, newPassword: form.newPassword } })
      // The server has signed out every session, including this browser's.
      if (user) await logout().catch(() => {})
      setDone(true)
    } catch (err) {
      setError({ message: err.message, field: err.field, code: err.code })
    }
    setBusy(false)
  }

  const linkProblem = !token || error.code === 'reset_link_invalid' || error.field === 'token'

  return (
    <AuthShell>
      {done ? (
        <>
          <p className="rounded-2xl bg-brand-100 px-4 py-3 text-lg font-bold text-brand-700" role="status">✓ Your password has been changed.</p>
          <p className="mt-4 text-ink-soft">For your safety, you have been signed out everywhere. Sign in with your new password.</p>
          <Link to="/login" replace><Button size="lg" className="mt-6 w-full">Go to sign in</Button></Link>
        </>
      ) : linkProblem ? (
        <>
          <h2 className="text-3xl font-bold">This link does not work any more</h2>
          <p className="mt-3 text-lg text-ink-soft">
            {error.message || 'The link is incomplete.'} Reset links work once, for 30 minutes.
          </p>
          <Link to="/forgot-password"><Button size="lg" className="mt-6 w-full">Send me a new link</Button></Link>
        </>
      ) : (
        <>
          <h2 className="text-3xl font-bold">Choose a new password</h2>
          <p className="mt-1 text-ink-soft">Use at least 8 characters. After this, you will sign in with the new password.</p>
          <form className="mt-6 space-y-4" onSubmit={onSubmit}>
            <FormError>{error.message}</FormError>
            <Field label="New password" type="password" autoComplete="new-password" required minLength={8} value={form.newPassword} onChange={set('newPassword')} error={error.field === 'newPassword'} placeholder="At least 8 characters" />
            <Field label="Type it again" type="password" autoComplete="new-password" required minLength={8} value={form.confirm} onChange={set('confirm')} error={error.field === 'confirm'} />
            <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? 'Saving...' : 'Save new password'}</Button>
          </form>
        </>
      )}
    </AuthShell>
  )
}
