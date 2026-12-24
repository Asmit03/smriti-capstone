import { useAuth, ROLE_HOME } from '../auth/AuthContext.jsx'
import { Button } from '../../components/ui.jsx'
import { useT } from '../../lib/i18n.js'

// Used for screens nobody has built yet. Replace the route in App.jsx when a module is ready.
export default function PlaceholderPage({ title = 'Coming soon', text = 'This part is still being built.' }) {
  const { user } = useAuth()
  const t = useT()
  return (
    <main className="grid min-h-screen place-items-center px-6 text-center">
      <div className="max-w-md">
        <div className="text-6xl" aria-hidden>🌱</div>
        <h1 className="mt-4 text-3xl font-bold">{title}</h1>
        <p className="mt-2 text-xl text-ink-soft">{text}</p>
        <Button size="lg" className="mt-8" to={user ? ROLE_HOME[user.role] : '/'}>{t('Go back')}</Button>
      </div>
    </main>
  )
}
