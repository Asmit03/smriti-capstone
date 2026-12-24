import ReadAloud from '../../../components/ReadAloud.jsx'
import { Button } from '../../../components/ui.jsx'
import Choices from '../Choices.jsx'
import { useQuestionGame } from '../useQuestionGame.js'
import { newGame, current, choose, hint, canHint, isComplete, totalQuestions } from './logic.js'

// One object, and a few groups it could belong to. Tapping instead of dragging, because dragging is hard for
// unsteady hands. No timer, and a wrong group is just set aside.
// Props: level (1-3) and onEnd(outcome, metrics), called once when the game finishes or is stopped.
export default function SortObjects({ level, onEnd }) {
  const { game, setGame, addHint, stop } = useQuestionGame(() => newGame(level), onEnd)

  if (isComplete(game)) return null
  const q = current(game)
  const heading = game.answeredRight ? `Yes, ${q.item.label} goes with ${q.picture.label}!` : 'Where does it belong?'

  return (
    <div className="text-center">
      <p className="text-xl text-ink-soft" aria-live="polite">
        Object <strong className="text-ink">{game.index + 1} of {totalQuestions(game)}</strong>
      </p>
      <div className="mx-auto mt-4 w-44 rounded-card bg-white px-4 py-5 shadow-sm ring-1 ring-sand" aria-live="polite">
        <span className="block text-7xl leading-none" aria-hidden>{q.item.emoji}</span>
        <span className="mt-3 block text-2xl font-bold">{q.item.label}</span>
      </div>
      <h2 className="mt-6 text-3xl font-bold" aria-live="polite">{heading}</h2>
      <ReadAloud className="mt-4" text={game.answeredRight ? heading : `${q.item.label}. ${heading} ${q.options.map((o) => o.label).join(', or ')}?`} />

      <Choices game={game} options={q.options} answer={q.picture.key} onPick={(key) => setGame((g) => choose(g, key))} />

      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <Button variant="warm" size="lg" onClick={() => { setGame((g) => hint(g)); addHint() }} disabled={!canHint(game)}>💡 Show me a hint</Button>
        <Button variant="secondary" size="lg" onClick={stop}>Stop for now</Button>
      </div>
    </div>
  )
}
