import { Routes, Route } from 'react-router-dom'
import { AuthProvider } from './features/auth/AuthContext.jsx'
import RequireRole from './features/auth/RequireRole.jsx'
import LandingPage from './features/landing/LandingPage.jsx'
import LoginPage from './features/auth/LoginPage.jsx'
import SignupPage from './features/auth/SignupPage.jsx'
import ForgotPasswordPage from './features/auth/ForgotPasswordPage.jsx'
import ResetPasswordPage from './features/auth/ResetPasswordPage.jsx'
import VerifyEmailPage from './features/auth/VerifyEmailPage.jsx'
import AdminPage from './features/admin/AdminPage.jsx'
import ActivityPage from './features/activity/ActivityPage.jsx'
import DashboardPage from './features/dashboard/DashboardPage.jsx'
import GameChooserPage from './features/games/GameChooserPage.jsx'
import GamePage from './features/games/GamePage.jsx'
import PlaceholderPage from './features/misc/PlaceholderPage.jsx'
import { PatientProvider } from './features/patients/PatientContext.jsx'
import PatientLanguage from './features/patients/PatientLanguage.jsx'
import RequireActivePatient from './features/patients/RequireActivePatient.jsx'
import WhoIsPlayingPage from './features/patients/WhoIsPlayingPage.jsx'
import ManagePatientsPage from './features/patients/ManagePatientsPage.jsx'
import MemoriesPage from './features/memories/MemoriesPage.jsx'
import MemoryViewPage from './features/memories/MemoryViewPage.jsx'
import RemindersPage from './features/reminders/RemindersPage.jsx'
import SettingsPage from './features/settings/SettingsPage.jsx'

// To add a module: create src/features/<name>/, then add a <Route> below.
// Swap a <PlaceholderPage /> for the real page once it exists.
export default function App() {
  return (
    <AuthProvider>
      <PatientProvider>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        {/* Public demo of a game: no sign-in, nothing saved. */}
        <Route path="/try/:gameKey" element={<GamePage guest />} />

        {/* Patients with their own account, or a caregiver who picked a profile on "Who is playing?". */}
        <Route element={<RequireRole roles={['patient', 'caregiver']} />}>
          <Route element={<PatientLanguage />}>
            <Route element={<RequireActivePatient />}>
              <Route path="/play" element={<GameChooserPage />} />
              <Route path="/play/memories" element={<MemoryViewPage />} />
              <Route path="/play/:gameKey" element={<GamePage />} />
            </Route>
          </Route>
        </Route>

        <Route element={<RequireRole roles={['caregiver']} />}>
          <Route element={<PatientLanguage />}>
            <Route path="/who" element={<WhoIsPlayingPage />} />
          </Route>
          <Route path="/caregiver/patients" element={<ManagePatientsPage />} />
          <Route path="/caregiver" element={<DashboardPage />} />
          <Route path="/caregiver/reminders" element={<RemindersPage />} />
          <Route path="/caregiver/memories" element={<MemoriesPage />} />
          <Route path="/caregiver/settings" element={<SettingsPage />} />
          <Route path="/caregiver/activity" element={<ActivityPage />} />
        </Route>

        <Route element={<RequireRole roles={['admin']} />}>
          <Route path="/admin" element={<AdminPage />} />
        </Route>

        <Route path="*" element={<PlaceholderPage title="Page not found" text="That page does not exist." />} />
      </Routes>
      </PatientProvider>
    </AuthProvider>
  )
}
