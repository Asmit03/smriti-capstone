import { useEffect, useRef, useState } from 'react'
import { useRightChime } from '../../lib/sound.js'
import { next, isComplete, totalQuestions } from './identifyObject/logic.js'

// What the question games share: moving on after a right answer, and reporting the result exactly once.
// `create` builds the first state. `pause` is how long a right answer stays on screen, in milliseconds.
export function useQuestionGame(create, onEnd, { pause = 2000, onNext } = {}) {
  const [game, setGame] = useState(create)
  const [hintsUsed, setHintsUsed] = useState(0)
  const [startedAt] = useState(() => Date.now()) // set once, when the game opens
  const ended = useRef(false)
  useRightChime(game.answeredRight)

  const finish = (outcome) => {
    if (ended.current) return
    ended.current = true
    onEnd(outcome, {
      attempts: game.attempts,
      correct: game.correct,
      total: totalQuestions(game),
      hintsUsed,
      skips: 0,
      durationSeconds: Math.round((Date.now() - startedAt) / 1000),
    })
  }

  useEffect(() => {
    if (!game.answeredRight) return
    const t = setTimeout(() => { setGame((g) => next(g)); onNext?.() }, pause)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.answeredRight])

  useEffect(() => {
    if (isComplete(game)) finish('completed')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game])

  return { game, setGame, addHint: () => setHintsUsed((n) => n + 1), stop: () => finish('stopped') }
}
