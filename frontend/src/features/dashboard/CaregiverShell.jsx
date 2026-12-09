import { NavLink, useNavigate } from 'react-router-dom'
import { Logo, Button } from '../../components/ui.jsx'
import { useAuth } from '../auth/AuthContext.jsx'

const nav = [
  { label: 'Overview', to: '/caregiver' },
  { label: 'Patients', to: '/caregiver/patients' },
  { label: 'Activity', to: '/caregiver/activity' },
  { label: 'Reminders', to: '/caregiver/reminders' },
  { label: 'Memories', to: '/caregiver/memories' },
  { label: 'Settings', to: '/caregiver/settings' },
]

// Sidebar + content frame shared by every caregiver page.
export default function CaregiverShell({ children }) {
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
      <main className="flex-1 px-6 py-8 lg:px-10">{children}</main>
    </div>
  )
}
