import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import ReadAloud from '../../components/ReadAloud.jsx'
import { Button } from '../../components/ui.jsx'
import { useT } from '../../lib/i18n.js'
import { saveGame, SYNCED } from '../../lib/offlineQueue.js'
import { playChime, unlockSound, useSoundOn } from '../../lib/sound.js'
import { useAuth } from '../auth/AuthContext.jsx'
import PlaceholderPage from '../misc/PlaceholderPage.jsx'
import { usePatients } from '../patients/PatientContext.jsx'
import { games } from './gameCatalog.js'
import { playable } from './registry.js'
import { useGamesOff } from './useGamesOff.js'

// The same frame for every game: start screen -> the game -> finish screen. It also saves the result
// to the profile that is playing (when a caregiver picked one on "Who is playing?").
// guest = the public demo from the landing page (/try/...): fully playable, nothing is saved.
export default function GamePage({ guest = false }) {
  const { gameKey } = useParams()
  // A fresh screen for each game, so moving from one game straight to another never shows the old result.
  return <GameScreen key={gameKey} gameKey={gameKey} guest={guest} />
}

function GameScreen({ gameKey, guest }) {
  const t = useT()
  const { user } = useAuth()
  const { active } = usePatients()
  const soundOn = useSoundOn()
  const off = useGamesOff()
  const entry = playable[gameKey]
  const info = games.find((g) => g.key === gameKey)
  const [phase, setPhase] = useState('intro') // intro | playing | done
  const [params] = useSearchParams()
  // A suggestion links here with ?level=2; it is only preselected, the person can still change it.
  const [level, setLevel] = useState(() => entry?.levels.find((l) => l.level === Number(params.get('level')))?.level || 1)
  const [run, setRun] = useState(0)
  const [result, setResult] = useState(null)
  const [saveState, setSaveState] = useState('') // '' | saved | waiting | failed

  useEffect(() => {
    if (saveState !== 'waiting') return
    const sent = (e) => e.detail.sent.includes(result?.id) && setSaveState('saved')
    window.addEventListener(SYNCED, sent)
    return () => window.removeEventListener(SYNCED, sent)
  }, [saveState, result])

  if (!entry || !info) {
    return <PlaceholderPage title={t('This game is coming soon')} text={t('We are still building it. Please pick another for now.')} />
  }
  // Only before the start: nobody is interrupted in the middle of a game.
  if (phase === 'intro' && off?.includes(gameKey)) {
    return <PlaceholderPage title={t('This game is resting')} text={t('It is not available right now. Please pick another one.')} />
  }
  const { Component } = entry
  const intro = `${t(entry.intro)} ${t('There is no hurry, and you can stop whenever you like.')}`

  const start = () => {
    if (soundOn) unlockSound()
    setResult(null)
    setSaveState('')
    setRun((r) => r + 1)
    setPhase('playing')
  }

  const save = async (body) => {
    if (guest || !active) return // demo play, or a patient with their own account (no profile to save into yet)
    setSaveState(await saveGame(user.id, active.id, body))
  }

  const onEnd = (outcome, metrics) => {
    const endedAt = new Date()
    const body = {
      clientEventId: crypto.randomUUID(),
      gameKey,
      level,
      startedAt: new Date(endedAt.getTime() - metrics.durationSeconds * 1000).toISOString(),
      endedAt: endedAt.toISOString(),
      outcome,
      metrics,
    }
    setResult({ id: body.clientEventId, outcome, metrics })
    setPhase('done')
    if (soundOn && outcome === 'completed') playChime('done')
    save(body)
  }

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5">
        <Button variant="secondary" className="shrink-0 whitespace-nowrap !px-4 sm:!px-6" to={guest ? '/' : '/play'}>
          {guest ? '← Back' : <>← <span className="hidden sm:inline">{t('All games')}</span><span className="sm:hidden">{t('Games')}</span></>}
        </Button>
        <div className="flex min-w-0 items-center gap-2 text-base font-bold sm:text-lg">
          <span className="text-2xl sm:text-3xl" aria-hidden>{info.icon}</span>
          <span className="truncate">{t(info.name)}</span>
        </div>
        <span className="w-10 shrink-0 text-right text-2xl sm:w-28" aria-hidden>{!guest && active?.avatar}</span>
      </header>

      {guest && (
        <p className="mx-4 mb-4 rounded-2xl bg-sky-100 px-5 py-3 text-center text-base text-ink-soft sm:mx-auto sm:max-w-3xl">
          <strong className="text-ink">Demo:</strong> play as much as you like. Results are not saved.{' '}
          <Link to="/signup" className="font-bold text-brand-700 underline">Create a free account</Link> to keep progress.
        </p>
      )}

      <main className="mx-auto max-w-4xl px-4 pb-16 sm:px-6">
        {phase === 'intro' && (
          <div className="text-center">
            <h1 className="text-4xl font-bold">{t(info.name)}</h1>
            <p className="mx-auto mt-3 max-w-xl text-xl text-ink-soft">{intro}</p>
            <ReadAloud className="mt-4" text={`${t(info.name)}. ${intro} ${t(entry.levelQuestion)} ${entry.levels.map((l) => `${t(l.name)}: ${t(l.hint)}`).join('. ')}.`} />
            <div className="mt-8" role="radiogroup" aria-label={t(entry.levelQuestion)}>
              <p className="mb-3 text-lg font-bold">{t(entry.levelQuestion)}</p>
              <div className="flex flex-wrap justify-center gap-4">
                {entry.levels.map((l) => (
                  <button
                    key={l.level}
                    type="button"
                    role="radio"
                    aria-checked={level === l.level}
                    onClick={() => setLevel(l.level)}
                    className={`min-w-40 rounded-3xl border-2 px-6 py-5 text-center ${level === l.level ? 'border-brand-600 bg-brand-50' : 'border-sand bg-white'}`}
                  >
                    <div className="text-2xl font-bold">{t(l.name)}</div>
                    <div className="text-base text-ink-soft">{t(l.hint)}</div>
                  </button>
                ))}
              </div>
            </div>
            <Button size="lg" className="mt-10" onClick={start}>{t('Start playing')}</Button>
          </div>
        )}

        {phase === 'playing' && <Component key={run} level={level} onEnd={onEnd} />}

        {phase === 'done' && result && (
          <div className="mx-auto max-w-xl rounded-card bg-white p-10 text-center shadow-sm ring-1 ring-sand">
            <div className="text-7xl" aria-hidden>{result.outcome === 'completed' ? '🌟' : '🌼'}</div>
            <h1 className="mt-4 text-4xl font-bold">{result.outcome === 'completed' ? t('Well done!') : t('Thank you for playing')}</h1>
            <p className="mt-3 text-xl text-ink-soft">
              {t(result.outcome === 'completed' ? entry.finishAll : entry.finishSome, result.metrics)}
            </p>
            {saveState === 'waiting' && (
              <p role="status" className="mt-4 rounded-2xl bg-sky-100 px-4 py-3 text-base">{t('Saved on this device. We will send it when the internet is back.')}</p>
            )}
            {saveState === 'failed' && (
              <p role="status" className="mt-4 rounded-2xl bg-sun-100 px-4 py-3 text-base">{t('We could not save this one, but it does not matter. You did great.')}</p>
            )}
            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Button size="lg" onClick={start}>{t('Play again')}</Button>
              {guest ? (
                <Button size="lg" variant="secondary" to="/signup">Create an account to save progress</Button>
              ) : (
                <Button size="lg" variant="secondary" to="/play">{t('Choose another game')}</Button>
              )}
            </div>
            {guest && <p className="mt-6 text-sm text-ink-soft">This was a demo, so nothing was saved. <Link to="/" className="font-bold text-brand-700 underline">Back to home</Link></p>}
            {!guest && !active && <p className="mt-6 text-sm text-ink-soft">{t('Your results are not saved on this screen yet.')}</p>}
          </div>
        )}
      </main>
    </div>
  )
}
