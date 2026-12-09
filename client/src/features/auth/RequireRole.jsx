import { Navigate, Outlet } from 'react-router-dom'
import { useAuth, ROLE_HOME } from './AuthContext.jsx'

// Wrap routes: <Route element={<RequireRole roles={['caregiver']} />}> ... </Route>
// UI-only guard for the prototype. Real authorization must be enforced by the API.
export default function RequireRole({ roles }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (!roles.includes(user.role)) return <Navigate to={ROLE_HOME[user.role]} replace />
  return <Outlet />
}
