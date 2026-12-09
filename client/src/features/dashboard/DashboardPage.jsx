import { NavLink, useNavigate } from 'react-router-dom'
import { Logo, Card, Button } from '../../components/ui.jsx'
import { useAuth } from '../auth/AuthContext.jsx'

// Sample data only. Replace with API data later (see docs/system-design.md, GET /patients/:id/dashboard).
const stats = [
  { label: 'Activities this week', value: '9', note: '+2 from last week', tint: 'bg-brand-100' },
  { label: 'Completed', value: '7 of 9', note: 'Finished to the end', tint: 'bg-sun-100' },
  { label: 'Average time', value: '4 min', note: 'Per activity', tint: 'bg-sky-100' },
  { label: 'Reminders done', value: '12 of 14', note: 'Marked as done', tint: 'bg-berry-100' },
]

const week = [
  { d: 'Mon', v: 2 }, { d: 'Tue', v: 1 }, { d: 'Wed', v: 3 }, { d: 'Thu', v: 0 },
  { d: 'Fri', v: 2 }, { d: 'Sat', v: 1 }, { d: 'Sun', v: 0 },
]

const reminders = [
  { time: '8:00 AM', title: 'Have a glass of water', state: 'Done' },
  { time: '10:30 AM', title: 'Short walk in the garden', state: 'Done' },
  { time: '1:00 PM', title: 'Lunch with family', state: 'Upcoming' },
  { time: '6:00 PM', title: 'Call Meena', state: 'Upcoming' },
]

const memories = [
  { icon: '👵', title: 'Grandchildren at Bihu', text: 'Photo prompt, shown on Tuesdays' },
  { icon: '🏡', title: 'The house in Shillong', text: 'Photo prompt, shown daily' },
]

const nav = [
  { label: 'Overview', to: '/caregiver' },
  { label: 'Activity', to: '/caregiver/activity' },
  { label: 'Reminders', to: '/caregiver/reminders' },
  { label: 'Memories', to: '/caregiver/memories' },
  { label: 'Settings', to: '/caregiver/settings' },
]

export default function DashboardPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const signOut = () => { navigate('/'); logout() }
  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-64 shrink-0 flex-col gap-8 border-r border-sand bg-white p-6 lg:flex">
        <Logo />
        <nav className="flex flex-col gap-1" aria-label="Caregiver">
          {nav.map((n) => (
            <NavLink
              key={n.label}
              to={n.to}
              end
              className={({ isActive }) => `rounded-xl px-4 py-3 text-base font-bold ${isActive ? 'bg-brand-50 text-brand-700' : 'text-ink-soft hover:bg-sand/60'}`}
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto space-y-3 rounded-2xl bg-sand p-4 text-sm text-ink-soft">
          <div>Signed in as <strong className="text-ink">{user.displayName}</strong></div>
          <Button variant="secondary" className="!min-h-10 w-full !px-4 text-sm" onClick={signOut}>Sign out</Button>
        </div>
      </aside>

      <main className="flex-1 px-6 py-8 lg:px-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-ink-soft">Caregiver view</p>
            <h1 className="text-3xl font-bold">Hello, {user.displayName.split(' ')[0]} 👋</h1>
          </div>
          <div className="flex items-center gap-3 rounded-full bg-white py-2 pl-2 pr-5 ring-1 ring-sand">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-sun-100 text-xl" aria-hidden>👴</span>
            <div className="leading-tight">
              <div className="font-bold">Sample Patient</div>
              <div className="text-sm text-ink-soft">Access: activity, reminders, memories</div>
            </div>
          </div>
        </div>

        <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Summary">
          {stats.map((s) => (
            <Card key={s.label}>
              <div className={`mb-3 h-2 w-12 rounded-full ${s.tint}`} />
              <div className="text-sm font-bold text-ink-soft">{s.label}</div>
              <div className="mt-1 font-display text-3xl font-bold">{s.value}</div>
              <div className="text-sm text-ink-soft">{s.note}</div>
            </Card>
          ))}
        </section>

        <div className="mt-6 grid gap-6 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <h2 className="text-xl font-bold">Activities this week</h2>
            <p className="text-sm text-ink-soft">Number of activities played each day</p>
            <div className="mt-6 flex h-48 items-end gap-3">
              {week.map((w) => (
                <div key={w.d} className="flex h-full flex-1 flex-col items-center gap-2">
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className={`w-full rounded-t-xl ${w.v ? 'bg-brand-500' : 'bg-sand'}`}
                      style={{ height: `${Math.max(w.v, 0.15) * 33}%` }}
                      role="img"
                      aria-label={`${w.d}: ${w.v} activities`}
                    />
                  </div>
                  <span className="text-sm font-bold text-ink-soft">{w.d}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <h2 className="text-xl font-bold">Suggested for today</h2>
            <p className="mt-3 text-ink-soft">“A short activity is available whenever they feel like it.”</p>
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-brand-50 p-4">
              <span className="text-3xl" aria-hidden>🃏</span>
              <div><div className="font-bold">Picture Matching</div><div className="text-sm text-ink-soft">Same level as last time</div></div>
            </div>
            <p className="mt-3 text-xs text-ink-soft">Based on recent activity only. Not a health assessment.</p>
          </Card>

          <Card className="xl:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Today's reminders</h2>
              <Button variant="secondary" className="!min-h-10 !px-4 text-sm">+ Add reminder</Button>
            </div>
            <ul className="mt-4 divide-y divide-sand">
              {reminders.map((r) => (
                <li key={r.title} className="flex items-center gap-4 py-3">
                  <span className="w-20 text-sm font-bold text-ink-soft">{r.time}</span>
                  <span className="flex-1 font-bold">{r.title}</span>
                  <span className={`rounded-full px-3 py-1 text-sm font-bold ${r.state === 'Done' ? 'bg-brand-100 text-brand-700' : 'bg-sun-100 text-ink'}`}>
                    {r.state === 'Done' ? '✓ ' : ''}{r.state}
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Memory prompts</h2>
            </div>
            <ul className="mt-4 space-y-3">
              {memories.map((m) => (
                <li key={m.title} className="flex gap-3 rounded-2xl bg-cream p-3">
                  <span className="grid h-12 w-12 place-items-center rounded-xl bg-white text-2xl" aria-hidden>{m.icon}</span>
                  <div><div className="font-bold">{m.title}</div><div className="text-sm text-ink-soft">{m.text}</div></div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </main>
    </div>
  )
}
