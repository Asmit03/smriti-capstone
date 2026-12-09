import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Logo, Button, Disclaimer } from '../../components/ui.jsx'
import { useAuth, ROLE_HOME } from './AuthContext.jsx'

const roles = [
  { key: 'patient', icon: '🙂', label: 'Patient' },
  { key: 'caregiver', icon: '🤝', label: 'Caregiver' },
  { key: 'admin', icon: '🛠️', label: 'Admin' },
]

function Field({ label, type = 'text', placeholder }) {
  return (
    <label className="block">
      <span className="mb-1 block text-base font-bold">{label}</span>
      <input
        type={type}
        placeholder={placeholder}
        className="h-14 w-full rounded-2xl border-2 border-sand bg-white px-4 text-lg placeholder:text-ink-soft/60 focus:border-brand-500"
      />
    </label>
  )
}

export default function LoginPage() {
  const [params] = useSearchParams()
  const initial = roles.some((r) => r.key === params.get('role')) ? params.get('role') : 'patient'
  const [role, setRole] = useState(initial)
  const { login } = useAuth()
  const navigate = useNavigate()

  // Prototype only: any credentials work. Replace with a real API call later.
  const onSubmit = (e) => {
    e.preventDefault()
    login(role)
    navigate(ROLE_HOME[role])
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
          <p className="mt-1 text-ink-soft">Who is signing in today?</p>

          <div className="mt-6 grid grid-cols-3 gap-3" role="radiogroup" aria-label="Role">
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
              </button>
            ))}
          </div>

          <form className="mt-6 space-y-4" onSubmit={onSubmit}>
            <Field label="Email" type="email" placeholder="you@example.com" />
            <Field label="Password" type="password" placeholder="••••••••" />
            <Button type="submit" size="lg" className="w-full">Sign in</Button>
          </form>

          <p className="mt-4 text-center text-base text-ink-soft">New here? <Link to={`/signup?role=${role}`} className="font-bold text-brand-700 underline">Create an account</Link></p>
          <p className="mt-1 text-center text-sm text-ink-soft">Demo mode: any email and password will work.</p>
          <Disclaimer className="mt-8 text-sm" />
        </div>
      </main>
    </div>
  )
}
