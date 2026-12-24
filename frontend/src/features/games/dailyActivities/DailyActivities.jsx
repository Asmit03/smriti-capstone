import ReadAloud from '../../../components/ReadAloud.jsx'
import { Button } from '../../../components/ui.jsx'
import Choices from '../Choices.jsx'
import { useQuestionGame } from '../useQuestionGame.js'
import { newGame, current, choose, hint, canHint, isComplete, totalQuestions } from './logic.js'

// The steps of a familiar routine, tapped in order. The steps already in place stay on screen as a reminder.
// No timer, and a step picked too early is just set aside.
// Props: level (1-3) and onEnd(outcome, metrics), called once when the game finishes or is stopped.
export default function DailyActivities({ level, onEnd }) {
  const { game, setGame, addHint, stop } = useQuestionGame(() => newGame(level), onEnd, { pause: 1500 })

  if (isComplete(game)) return null
  const q = current(game)
  const placed = game.answeredRight ? [...q.done, q.picture] : q.done
  const ask = q.done.length ? 'What comes next?' : 'What comes first?'
  const heading = game.answeredRight ? `Yes, “${q.picture.label}”!` : ask

  return (
    <div className="text-center">
      <p className="text-xl text-ink-soft" aria-live="polite">
        Step <strong className="text-ink">{game.index + 1} of {totalQuestions(game)}</strong>
      </p>
      <p className="mt-4 text-2xl font-bold text-brand-700" aria-live="polite">{q.routine}</p>
      <h2 className="mt-2 text-3xl font-bold" aria-live="polite">{heading}</h2>
      <ReadAloud className="mt-4" text={game.answeredRight ? q.picture.label : `${q.routine}. ${ask} ${q.options.map((o) => o.label).join(', or ')}?`} />

      {placed.length > 0 && (
        <ol className="mt-6 flex flex-wrap justify-center gap-3" aria-label="Steps in order">
          {placed.map((s, i) => (
            <li key={s.key} className="flex items-center gap-2 rounded-2xl bg-brand-100 px-4 py-2 text-lg font-bold">
              {i + 1}. <span aria-hidden>{s.emoji}</span> {s.label}
            </li>
          ))}
        </ol>
      )}

      <Choices game={game} options={q.options} answer={q.picture.key} onPick={(key) => setGame((g) => choose(g, key))} />

      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <Button variant="warm" size="lg" onClick={() => { setGame((g) => hint(g)); addHint() }} disabled={!canHint(game)}>💡 Show me a hint</Button>
        <Button variant="secondary" size="lg" onClick={stop}>Stop for now</Button>
      </div>
    </div>
  )
}
