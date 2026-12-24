import { useState } from 'react'
import ReadAloud from '../../../components/ReadAloud.jsx'
import { Button } from '../../../components/ui.jsx'
import Choices from '../Choices.jsx'
import { useQuestionGame } from '../useQuestionGame.js'
import { newGame, current, choose, isComplete, totalQuestions } from './logic.js'

// A few pictures to look at, then a choice: which one was there? Calm by design: the pictures stay until the
// person is ready, they can be seen again at any time, and a wrong pick is just set aside.
// Props: level (1-3) and onEnd(outcome, metrics), called once when the game finishes or is stopped.
export default function RememberPictures({ level, onEnd }) {
  const [looking, setLooking] = useState(true)
  const { game, setGame, addHint, stop } = useQuestionGame(() => newGame(level), onEnd, { onNext: () => setLooking(true) })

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
        <Choices game={game} options={q.options} answer={q.picture.key} onPick={(key) => setGame((g) => choose(g, key))} />
      )}

      <div className="mt-8 flex flex-wrap justify-center gap-4">
        {looking
          ? <Button size="lg" onClick={() => setLooking(false)}>I am ready</Button>
          : <Button variant="warm" size="lg" onClick={() => { setLooking(true); addHint() }} disabled={game.answeredRight}>👀 Look again</Button>}
        <Button variant="secondary" size="lg" onClick={stop}>Stop for now</Button>
      </div>
    </div>
  )
}
