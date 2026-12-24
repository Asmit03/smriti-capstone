import { Link } from 'react-router-dom'
import { Logo, Button, Card, Disclaimer, Footer } from '../../components/ui.jsx'
import { playable } from '../games/registry.js'
import { useGamesOff } from '../games/useGamesOff.js'

const games = [
  { key: 'picture-matching', icon: '🃏', name: 'Picture Matching', text: 'Flip two large cards and find the pair.', tint: 'bg-sun-100' },
  { key: 'identify-object', icon: '🔍', name: 'Identify the Object', text: 'Pick the right name for a familiar picture.', tint: 'bg-sky-100' },
  { key: 'complete-sequence', icon: '🧩', name: 'Complete the Sequence', text: 'Choose what comes next in a simple pattern.', tint: 'bg-berry-100' },
  { key: 'remember-pictures', icon: '🖼️', name: 'Remember the Pictures', text: 'Look at a few pictures, then pick the one you saw.', tint: 'bg-brand-100' },
  { key: 'sort-objects', icon: '🧺', name: 'Sort the Objects', text: 'Put everyday things into the group they belong to.', tint: 'bg-sun-100' },
  { key: 'daily-activities', icon: '☀️', name: 'Daily Activities', text: 'Tap the steps of a familiar routine in order.', tint: 'bg-sky-100' },
]

const steps = [
  { n: '1', title: 'A caregiver sets up', text: 'Create a profile and record consent, in plain words.' },
  { n: '2', title: 'Play at your own pace', text: 'Large buttons, no timers, kind feedback every time.' },
  { n: '3', title: 'Stay gently connected', text: 'Reminders and familiar memories, with a calm activity view for family.' },
]

export default function LandingPage() {
  const off = useGamesOff()
  return (
    <div>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <nav className="hidden gap-8 text-base font-bold text-ink-soft md:flex" aria-label="Sections">
          <a href="#games" className="hover:text-brand-700">Games</a>
          <a href="#how" className="hover:text-brand-700">How it works</a>
          <Link to="/login?role=caregiver" className="hover:text-brand-700">For caregivers</Link>
        </nav>
        <div className="flex gap-3">
          <Button variant="secondary" to="/login">Sign in</Button>
          <Button to="/signup" className="hidden sm:inline-flex">Sign up</Button>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-6 pb-16 pt-8 md:grid-cols-2">
        <div>
          <p className="mb-4 inline-block rounded-full bg-brand-100 px-4 py-1 text-sm font-bold text-brand-700">
            Made with the North East in mind
          </p>
          <h1 className="text-4xl font-bold sm:text-5xl">Small joys for the mind, every single day.</h1>
          <p className="mt-5 max-w-lg text-xl text-ink-soft">
            Simple memory games, familiar faces and friendly reminders, designed for elders living with memory
            loss, and for the families who care for them.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Button size="lg" to="/who">Start playing</Button>
            <Button size="lg" variant="secondary" to="/login?role=caregiver">I'm a caregiver</Button>
          </div>
        </div>

        {/* Decorative preview of a game board */}
        <div className="relative" aria-hidden>
          <div className="absolute -inset-4 rounded-[2.5rem] bg-sand" />
          <div className="relative grid grid-cols-3 gap-4 rounded-[2rem] bg-white p-6 shadow-lg">
            {['🍎', '🌼', '🍎', '🐟', '🌼', '🐟'].map((e, i) => (
              <div key={i} className={`grid aspect-square place-items-center rounded-2xl text-5xl ${i % 2 ? 'bg-sun-100' : 'bg-brand-100'}`}>{e}</div>
            ))}
          </div>
        </div>
      </section>

      <section id="games" className="bg-white py-16">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-3xl font-bold">Easy games to begin</h2>
          <p className="mt-2 text-ink-soft">No scores to beat. No clocks ticking. Just something pleasant to do.</p>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {games.filter((g) => !off?.includes(g.key)).map((g) => {
              const card = (
                <Card className={playable[g.key] ? 'h-full transition hover:-translate-y-1 hover:shadow-lg' : 'h-full opacity-80'}>
                  <div className={`mb-4 grid h-16 w-16 place-items-center rounded-2xl text-4xl ${g.tint}`}>{g.icon}</div>
                  <h3 className="text-xl font-bold">{g.name}</h3>
                  <p className="mt-1 text-ink-soft">{g.text}</p>
                  <p className={`mt-4 text-base font-bold ${playable[g.key] ? 'text-brand-700' : 'text-ink-soft'}`}>
                    {playable[g.key] ? 'Try it now, no sign-up →' : 'Coming soon'}
                  </p>
                </Card>
              )
              return playable[g.key] ? (
                <Link key={g.key} to={`/try/${g.key}`} className="block" aria-label={`Try ${g.name} (demo, nothing is saved)`}>{card}</Link>
              ) : (
                <div key={g.key} aria-disabled="true">{card}</div>
              )
            })}
          </div>
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl px-6 py-16">
        <h2 className="text-3xl font-bold">How it works</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {steps.map((s) => (
            <div key={s.n} className="flex gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-600 text-xl font-bold text-white">{s.n}</span>
              <div>
                <h3 className="text-xl font-bold">{s.title}</h3>
                <p className="text-ink-soft">{s.text}</p>
              </div>
            </div>
          ))}
        </div>
        <Disclaimer className="mt-12" />
      </section>

      <Footer />
    </div>
  )
}
