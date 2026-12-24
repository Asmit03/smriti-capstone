import { useEffect, useRef, useState } from 'react'
import ReadAloud from '../../../components/ReadAloud.jsx'
import { Button } from '../../../components/ui.jsx'
import { useRightChime } from '../../../lib/sound.js'
import { newGame, current, choose, next, isComplete, totalQuestions } from './logic.js'

// A few pictures to look at, then a choice: which one was there? Calm by design: the pictures stay until the
// person is ready, they can be seen again at any time, and a wrong pick is just set aside.
// Props: level (1-3) and onEnd(outcome, metrics), called once when the game finishes or is stopped.
export default function RememberPictures({ level, onEnd }) {
  const [game, setGame] = useState(() => newGame(level))
  const [looking, setLooking] = useState(true)
  const [hintsUsed, setHintsUsed] = useState(0) // times the pictures were seen again
  const [startedAt] = useState(() => Date.now()) // set once, when the game opens
  const ended = useRef(false)
  useRightChime(game.answeredRight)

  const finish = (outcome, g, hints) => {
    if (ended.current) return
    ended.current = true
    onEnd(outcome, {
      attempts: g.attempts,
      correct: g.correct,
      total: totalQuestions(g),
      hintsUsed: hints,
      skips: 0,
      durationSeconds: Math.round((Date.now() - startedAt) / 1000),
    })
  }

  // Right answer: a moment to enjoy it, then the next pictures (or finish).
  useEffect(() => {
    if (!game.answeredRight) return
    const t = setTimeout(() => { setGame((g) => next(g)); setLooking(true) }, 2000)
    return () => clearTimeout(t)
  }, [game.answeredRight])

  useEffect(() => {
    if (!isComplete(game)) return
    finish('completed', game, hintsUsed)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game])

  if (isComplete(game)) return null
  const q = current(game)
  const heading = looking
    ? 'Take a good look at these pictures.'
    : game.answeredRight ? `Yes, you saw ${q.picture.label}!` : 'Which one did you see?'
  const spoken = looking
    ? `${heading} ${q.shown.map((p) => p.label).join(', ')}.`
    : game.answeredRight ? heading : `${heading} ${q.options.map((o) => o.label).join(', or ')}?`

  return (
    <div className="text-center">
      <p className="text-xl text-ink-soft" aria-live="polite">
        Round <strong className="text-ink">{game.index + 1} of {totalQuestions(game)}</strong>
      </p>
      <h2 className="mt-6 text-3xl font-bold" aria-live="polite">{heading}</h2>
      <ReadAloud className="mt-4" text={spoken} />

      {looking ? (
        <ul className="mt-6 flex flex-wrap justify-center gap-4" aria-label="Pictures to remember">
          {q.shown.map((p) => (
            <li key={p.key} className="w-36 rounded-3xl bg-white px-3 py-4 text-xl font-bold shadow-sm ring-2 ring-sand sm:w-40">
              <span className="mb-2 block text-6xl leading-none" aria-hidden>{p.emoji}</span>
              {p.label}
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-6 flex flex-wrap justify-center gap-4">
          {q.options.map((o) => {
            const right = game.answeredRight && o.key === q.picture.key
            const aside = game.wrong.includes(o.key)
            return (
              <button
                key={o.key}
                type="button"
                onClick={() => setGame((g) => choose(g, o.key))}
                disabled={aside || game.answeredRight}
                className={`w-36 rounded-3xl px-3 py-4 text-xl font-bold ring-2 transition-colors sm:w-40 ${
                  right
                    ? 'bg-brand-100 ring-brand-500'
                    : aside
                      ? 'bg-sand/60 text-ink-soft opacity-50 ring-sand'
                      : 'bg-white ring-brand-600 hover:bg-brand-50'
                }`}
              >
                <span className="mb-2 block text-6xl leading-none" aria-hidden>{o.emoji}</span>
                {o.label}
              </button>
            )
          })}
        </div>
      )}

      <div className="mt-8 flex flex-wrap justify-center gap-4">
        {looking ? (
          <Button size="lg" onClick={() => setLooking(false)}>I am ready</Button>
        ) : (
          <Button
            variant="warm"
            size="lg"
            onClick={() => { setLooking(true); setHintsUsed((n) => n + 1) }}
            disabled={game.answeredRight}
          >👀 Look again</Button>
        )}
        <Button variant="secondary" size="lg" onClick={() => finish('stopped', game, hintsUsed)}>Stop for now</Button>
      </div>
    </div>
  )
}
