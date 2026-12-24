import { useEffect, useRef, useState } from 'react'
import ReadAloud from '../../../components/ReadAloud.jsx'
import { Button } from '../../../components/ui.jsx'
import { useT } from '../../../lib/i18n.js'
import { useRightChime } from '../../../lib/sound.js'
import { newGame, current, choose, next, hint, canHint, isComplete, totalQuestions } from './logic.js'

// One picture at a time with a few names to pick from. Calm by design: no timer on screen, a wrong
// pick is just set aside (no "wrong!" message) and the person can try again.
// Props: level (1-3) and onEnd(outcome, metrics), called once when the game finishes or is stopped.
export default function IdentifyObject({ level, onEnd }) {
  const t = useT()
  const [game, setGame] = useState(() => newGame(level))
  const [hintsUsed, setHintsUsed] = useState(0)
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

  // Right answer: let the person enjoy it for a moment, then show the next picture (or finish).
  useEffect(() => {
    if (!game.answeredRight) return
    const t = setTimeout(() => setGame((g) => next(g)), 1500)
    return () => clearTimeout(t)
  }, [game.answeredRight])

  useEffect(() => {
    if (!isComplete(game)) return
    finish('completed', game, hintsUsed)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game])

  if (isComplete(game)) return null
  const q = current(game)
  const question = game.answeredRight ? t('Yes, that is {name}!', { name: t(q.picture.label) }) : t('What is this?')

  return (
    <div className="text-center">
      <p className="text-xl text-ink-soft" aria-live="polite">
        {t('Picture')} <strong className="text-ink">{t('{n} of {total}', { n: game.index + 1, total: totalQuestions(game) })}</strong>
      </p>

      <div className="mx-auto mt-6 grid h-56 w-56 place-items-center rounded-[2.5rem] bg-white shadow-sm ring-2 ring-sand sm:h-72 sm:w-72">
        <span className="text-[7rem] leading-none sm:text-[9rem]" role="img" aria-label={t('The picture to name')}>{q.picture.emoji}</span>
      </div>

      <h2 className="mt-8 text-3xl font-bold">
        {question}
      </h2>
      <ReadAloud className="mt-4" text={game.answeredRight ? question : `${question} ${q.options.map((o) => t(o.label)).join(t(', or '))}?`} />

      <div className="mx-auto mt-6 grid max-w-2xl gap-4 sm:grid-cols-2">
        {q.options.map((o) => {
          const right = game.answeredRight && o.key === q.picture.key
          const aside = game.wrong.includes(o.key)
          return (
            <button
              key={o.key}
              type="button"
              onClick={() => setGame((g) => choose(g, o.key))}
              disabled={aside || game.answeredRight}
              className={`min-h-20 rounded-3xl px-6 py-4 text-2xl font-bold ring-2 transition-colors ${
                right
                  ? 'bg-brand-100 ring-brand-500'
                  : aside
                    ? 'bg-sand/60 text-ink-soft opacity-50 ring-sand'
                    : 'bg-white ring-brand-600 hover:bg-brand-50'
              }`}
            >
              {t(o.label)}
            </button>
          )
        })}
      </div>

      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <Button
          variant="warm"
          size="lg"
          onClick={() => { setGame((g) => hint(g)); setHintsUsed((n) => n + 1) }}
          disabled={!canHint(game)}
        >💡 {t('Show me a hint')}</Button>
        <Button variant="secondary" size="lg" onClick={() => finish('stopped', game, hintsUsed)}>{t('Stop for now')}</Button>
      </div>
    </div>
  )
}
