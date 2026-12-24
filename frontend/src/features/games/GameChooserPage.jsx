import { Link, useNavigate } from 'react-router-dom'
import ReadAloud from '../../components/ReadAloud.jsx'
import { Button } from '../../components/ui.jsx'
import { playChime } from '../../lib/sound.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { usePatients } from '../patients/PatientContext.jsx'
import { useMemories } from '../memories/useMemories.js'
import DueReminders from '../reminders/DueReminders.jsx'
import { games } from './gameCatalog.js'
import { useGamesOff } from './useGamesOff.js'
import { useSuggestion } from './useSuggestion.js'

export default function GameChooserPage() {
  const { user, logout, updatePreferences } = useAuth()
  const { active, select } = usePatients()
  const { suggestion, respond } = useSuggestion(active?.id)
  const { data: memories } = useMemories(active?.id)
  const off = useGamesOff()
  const navigate = useNavigate()
  // Remembered per person on the server, so it is the same on any device.
  const sound = user.preferences.sound
  const toggleSound = () => {
    if (!sound) playChime('right') // so the person hears what was switched on
    updatePreferences({ sound: !sound }).catch(() => {})
  }
  const playable = off ? games.filter((g) => g.status === 'mvp' && !off.includes(g.key)) : []
  const later = games.filter((g) => g.status !== 'mvp')

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5">
        {/* Caregiver on a shared device: hand the screen back. Patient with an account: sign out. */}
        {user.role === 'caregiver' ? (
          <Button variant="secondary" onClick={() => { select(null); navigate('/who') }}>👋 Not me</Button>
        ) : (
          <Button variant="secondary" onClick={() => { navigate('/'); logout() }}>👋 Sign out</Button>
        )}
        <div className="flex items-center gap-2 text-lg font-bold">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-sun-100" aria-hidden>{active?.avatar || '🙂'}</span> Hello, {(active?.displayName || user.displayName).split(' ')[0]}
        </div>
        <Button variant="secondary" aria-pressed={sound} onClick={toggleSound}>{sound ? '🔊 Sound on' : '🔇 Sound off'}</Button>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-16">
        {active && <DueReminders key={active.id} patientId={active.id} />}
        <h1 className="text-4xl font-bold">What would you like to play?</h1>
        <p className="mt-2 text-xl text-ink-soft">Pick anything you like. You can stop whenever you want.</p>
        <ReadAloud className="mt-4" text={`What would you like to play? ${playable.map((g) => g.name).join(', or ')}. ${active && suggestion ? `${suggestion.reason} Today's idea: ${suggestion.name}, ${suggestion.levelName}.` : ''} Pick anything you like. You can stop whenever you want.`} />

        {/* A profile gets an idea from its own play history. Someone with their own account has no history yet. */}
        <div aria-live="polite">
          {active && suggestion && (
            <div className="mt-6 flex flex-wrap items-center gap-4 rounded-card bg-brand-50 p-5 ring-1 ring-brand-100">
              <span className="text-4xl" aria-hidden>{suggestion.icon}</span>
              <div className="min-w-56 flex-1 text-lg">
                <p>{suggestion.reason}</p>
                <p className="mt-1"><strong>Today's idea:</strong> {suggestion.name} ({suggestion.levelName})</p>
              </div>
              <Button to={`/play/${suggestion.gameKey}?level=${suggestion.level}`} onClick={() => respond('accepted')}>Try it</Button>
              <Button variant="secondary" onClick={() => respond('declined')}>Not today</Button>
            </div>
          )}
        </div>
        {!active && playable[0] && (
          <div className="mt-6 flex items-center gap-4 rounded-card bg-brand-50 p-5 ring-1 ring-brand-100">
            <span className="text-4xl" aria-hidden>💡</span>
            <p className="flex-1 text-lg"><strong>Today's idea:</strong> {playable[0].name}. A short and friendly one.</p>
            <Button to={`/play/${playable[0].key}`}>Try it</Button>
          </div>
        )}

        {!off && <p className="mt-8 text-ink-soft">Loading...</p>}
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {playable.map((g) => (
            <Link
              key={g.key}
              to={`/play/${g.key}`}
              className={`flex min-h-64 flex-col items-center justify-center gap-4 rounded-[2rem] p-8 text-center shadow-sm ring-1 ring-sand transition hover:-translate-y-1 hover:shadow-lg ${g.tint}`}
            >
              <span className="text-7xl" aria-hidden>{g.icon}</span>
              <span className="font-display text-2xl font-bold">{g.name}</span>
              <span className="text-lg text-ink-soft">{g.blurb}</span>
            </Link>
          ))}
        </div>

        {memories?.length > 0 && (
          <Link to="/play/memories" className="mt-6 flex items-center gap-6 rounded-[2rem] bg-berry-100 p-6 shadow-sm ring-1 ring-sand transition hover:-translate-y-1 hover:shadow-lg">
            <img src={memories[0].photoUrl} alt="" className="h-24 w-24 shrink-0 rounded-2xl bg-white object-cover" />
            <span>
              <span className="block font-display text-2xl font-bold">My memories</span>
              <span className="text-lg text-ink-soft">Look at familiar faces and places.</span>
            </span>
          </Link>
        )}

        {later.length > 0 && <h2 className="mt-14 text-2xl font-bold">Coming soon</h2>}
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {later.map((g) => (
            <div key={g.key} className="flex items-center gap-4 rounded-2xl bg-sand/60 p-4 opacity-80" aria-disabled="true">
              <span className="text-4xl grayscale" aria-hidden>{g.icon}</span>
              <div>
                <div className="font-bold">{g.name}</div>
                <div className="text-sm text-ink-soft">Coming soon</div>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
