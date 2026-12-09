import { Routes, Route } from 'react-router-dom'
import LandingPage from './features/landing/LandingPage.jsx'
import LoginPage from './features/auth/LoginPage.jsx'
import DashboardPage from './features/dashboard/DashboardPage.jsx'
import GameChooserPage from './features/games/GameChooserPage.jsx'

// To add a module: create src/features/<name>/, then add one <Route> here.
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/caregiver" element={<DashboardPage />} />
      <Route path="/play" element={<GameChooserPage />} />
    </Routes>
  )
}
