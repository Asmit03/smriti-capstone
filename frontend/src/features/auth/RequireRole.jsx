import { Navigate, Outlet } from 'react-router-dom'
import { useT } from '../../lib/i18n.js'
import { useAuth, ROLE_HOME } from './AuthContext.jsx'

// Wrap routes: <Route element={<RequireRole roles={['caregiver']} />}> ... </Route>
// UI-only guard. The API enforces real authorization.
export default function RequireRole({ roles }) {
  const { user } = useAuth()
  if (user === undefined) return <Loading />
  if (!user) return <Navigate to="/login" replace />
  if (!user.emailVerified) return <Navigate to="/verify-email" replace />
  if (!roles.includes(user.role)) return <Navigate to={ROLE_HOME[user.role]} replace />
  return <Outlet />
}

export function Loading() {
  const t = useT()
  return (
    <div className="grid min-h-screen place-items-center text-xl text-ink-soft" role="status">
      <span><span aria-hidden>🌼</span> {t('Just a moment...')}</span>
    </div>
  )
}
