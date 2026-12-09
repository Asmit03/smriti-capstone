import { Logo, Button, Disclaimer } from '../../components/ui.jsx'

const roles = [
  { icon: '🙂', label: 'Patient', active: true },
  { icon: '🤝', label: 'Caregiver' },
  { icon: '🛠️', label: 'Admin' },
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
  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-brand-600 p-12 text-white md:flex">
        <Logo className="[&_span:last-child]:text-white" />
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
              <div
                key={r.label}
                role="radio"
                aria-checked={!!r.active}
                className={`flex flex-col items-center gap-1 rounded-2xl border-2 py-4 text-base font-bold ${
                  r.active ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-sand bg-white text-ink-soft'
                }`}
              >
                <span className="text-3xl" aria-hidden>{r.icon}</span>
                {r.label}
              </div>
            ))}
          </div>

          <form className="mt-6 space-y-4" onSubmit={(e) => e.preventDefault()}>
            <Field label="Email" type="email" placeholder="you@example.com" />
            <Field label="Password" type="password" placeholder="••••••••" />
            <Button size="lg" className="w-full">Sign in</Button>
          </form>

          <p className="mt-4 text-center text-base text-ink-soft">New here? <span className="font-bold text-brand-700">Create an account</span></p>
          <Disclaimer className="mt-8 text-sm" />
        </div>
      </main>
    </div>
  )
}
