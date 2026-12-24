import { useEffect, useRef, useState } from 'react'
import ReadAloud from '../../../components/ReadAloud.jsx'
import { Button } from '../../../components/ui.jsx'
import { useT } from '../../../lib/i18n.js'
import { useRightChime } from '../../../lib/sound.js'
import { LEVELS, newGame, flip, resolve, needsResolve, isMatch, isComplete, hintPair, totalPairs } from './logic.js'

// The board. Calm by design: no timer on screen, no "wrong" messages, nothing is ever lost.
// Props: level (1-3) and onEnd(outcome, metrics), called once when the game finishes or is stopped.
export default function PictureMatching({ level, onEnd }) {
  const t = useT()
  const [game, setGame] = useState(() => newGame(level))
  const [hint, setHint] = useState([])
  const [hintsUsed, setHintsUsed] = useState(0)
  const [startedAt] = useState(() => Date.now()) // set once, when the game opens
  const ended = useRef(false)
  useRightChime(game.matched.length)
  const columns = LEVELS[level].columns

  const finish = (outcome, g, hints) => {
    if (ended.current) return
    ended.current = true
    onEnd(outcome, {
      attempts: g.attempts,
      correct: g.correct,
      total: totalPairs(g),
      hintsUsed: hints,
      skips: 0,
      durationSeconds: Math.round((Date.now() - startedAt) / 1000),
    })
  }

  // When two cards are face up, look at them after a short pause so the person can see both.
  useEffect(() => {
    if (!needsResolve(game)) return
    const t = setTimeout(() => setGame((g) => resolve(g)), isMatch(game) ? 700 : 1400)
    return () => clearTimeout(t)
  }, [game])

  // All pairs found: let the last pair show for a moment, then finish.
  useEffect(() => {
    if (!isComplete(game)) return
    const t = setTimeout(() => finish('completed', game, hintsUsed), 1200)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game])

  useEffect(() => {
    if (!hint.length) return
    const t = setTimeout(() => setHint([]), 2500)
    return () => clearTimeout(t)
  }, [hint])

  const tap = (id) => {
    setHint([])
    setGame((g) => flip(g, id))
  }

  const askHint = () => {
    const pair = hintPair(game)
    if (!pair) return
    setHint(pair)
    setHintsUsed((n) => n + 1)
  }

  const found = game.matched.length / 2

  return (
    <div>
      <p className="text-center text-xl text-ink-soft" aria-live="polite">
        {t('Pairs found:')} <strong className="text-ink">{t('{n} of {total}', { n: found, total: totalPairs(game) })}</strong>
      </p>
      <p className="mt-3 text-center empty:hidden"><ReadAloud text={t('Turn over two cards at a time and find the ones that match.')} /></p>

      <div className="mx-auto mt-6 grid max-w-3xl gap-3 sm:gap-5" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {game.cards.map((c) => {
          const up = game.flipped.includes(c.id)
          const done = game.matched.includes(c.id)
          const hinted = hint.includes(c.id)
          const face = up || done
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => tap(c.id)}
              disabled={face}
              aria-label={face ? t(c.label) : t('Hidden card, tap to turn over')}
              className={`flex aspect-square flex-col items-center justify-center rounded-3xl text-center shadow-sm ring-2 transition-colors ${
                done
                  ? 'bg-brand-100 ring-brand-500'
                  : up
                    ? 'bg-white ring-brand-500'
                    : hinted
                      ? 'bg-sun-100 ring-4 ring-sun-500 motion-safe:animate-pulse'
                      : 'bg-brand-600 ring-brand-700 hover:bg-brand-700'
              }`}
            >
              {face ? (
                <>
                  <span className="text-5xl sm:text-7xl" aria-hidden>{c.emoji}</span>
                  <span className="mt-1 text-base font-bold sm:text-xl">{t(c.label)}</span>
                </>
              ) : (
                <span className="text-4xl text-white/80 sm:text-6xl" aria-hidden>🌼</span>
              )}
            </button>
          )
        })}
      </div>

      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <Button variant="warm" size="lg" onClick={askHint} disabled={needsResolve(game) || isComplete(game)}>💡 {t('Show me a hint')}</Button>
        <Button variant="secondary" size="lg" onClick={() => finish('stopped', game, hintsUsed)}>{t('Stop for now')}</Button>
      </div>
    </div>
  )
}
