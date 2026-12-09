import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import { Loading } from '../auth/RequireRole.jsx'
import { usePatients } from './PatientContext.jsx'

// A caregiver on a shared device must pick who is playing first. Patients with their own
// account go straight through.
export default function RequireActivePatient() {
  const { user } = useAuth()
  const { patients, active } = usePatients()
  if (user.role !== 'caregiver') return <Outlet />
  if (patients === null) return <Loading />
  if (!active) return <Navigate to="/who" replace />
  return <Outlet />
}
