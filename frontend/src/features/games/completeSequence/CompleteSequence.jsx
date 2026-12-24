import { useEffect, useRef, useState } from 'react'
import ReadAloud from '../../../components/ReadAloud.jsx'
import { Button } from '../../../components/ui.jsx'
import { useT } from '../../../lib/i18n.js'
import { useRightChime } from '../../../lib/sound.js'
import { newGame, current, choose, next, hint, canHint, isComplete, totalQuestions } from './logic.js'

// A row of pictures with an empty place at the end, and a few pictures to pick from. Calm by design: no
// timer on screen, a wrong pick is just set aside (no "wrong!" message) and the person can try again.
// Props: level (1-3) and onEnd(outcome, metrics), called once when the game finishes or is stopped.
export default function CompleteSequence({ level, onEnd }) {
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

  // Right answer: let the person see the finished row for a moment, then show the next one (or finish).
  useEffect(() => {
    if (!game.answeredRight) return
    const t = setTimeout(() => setGame((g) => next(g)), 2000)
    return () => clearTimeout(t)
  }, [game.answeredRight])

  useEffect(() => {
    if (!isComplete(game)) return
    finish('completed', game, hintsUsed)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game])

  if (isComplete(game)) return null
  const q = current(game)
  const question = game.answeredRight ? t('Yes, {name} comes next!', { name: t(q.picture.label) }) : t('What comes next?')
  const box = 'grid aspect-square place-items-center rounded-xl text-[2rem] leading-none sm:rounded-3xl sm:text-6xl'

  return (
    <div className="text-center">
      <p className="text-xl text-ink-soft" aria-live="polite">
        {t('Row')} <strong className="text-ink">{t('{n} of {total}', { n: game.index + 1, total: totalQuestions(game) })}</strong>
      </p>

      {/* Always one line, even on a phone: a wrapped row would hide the pattern. */}
      <ol className="mx-auto mt-6 grid max-w-3xl grid-cols-6 gap-1.5 sm:gap-4" aria-label={t('The row of pictures')}>
        {q.shown.map((p, i) => (
          <li key={i} className={`${box} bg-white shadow-sm ring-2 ring-sand`}>
            <span role="img" aria-label={t(p.label)}>{p.emoji}</span>
          </li>
        ))}
        <li className={`${box} ${game.answeredRight ? 'bg-brand-100 ring-2 ring-brand-500' : 'border-4 border-dashed border-brand-600 bg-brand-50 font-bold text-brand-700'}`}>
          {game.answeredRight
            ? <span role="img" aria-label={t(q.picture.label)}>{q.picture.emoji}</span>
            : <span role="img" aria-label={t('Empty place')}>?</span>}
        </li>
      </ol>

      <h2 className="mt-8 text-3xl font-bold" aria-live="polite">
        {question}
      </h2>
      <ReadAloud className="mt-4" text={game.answeredRight ? question : `${q.shown.map((p) => t(p.label)).join(', ')}. ${question} ${q.options.map((o) => t(o.label)).join(t(', or '))}?`} />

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
