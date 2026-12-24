import ReadAloud from '../../../components/ReadAloud.jsx'
import { Button } from '../../../components/ui.jsx'
import { useT } from '../../../lib/i18n.js'
import Choices from '../Choices.jsx'
import { useQuestionGame } from '../useQuestionGame.js'
import { newGame, current, choose, hint, canHint, isComplete, totalQuestions } from './logic.js'

// The steps of a familiar routine, tapped in order. The steps already in place stay on screen as a reminder.
// No timer, and a step picked too early is just set aside.
// Props: level (1-3) and onEnd(outcome, metrics), called once when the game finishes or is stopped.
export default function DailyActivities({ level, onEnd }) {
  const t = useT()
  const { game, setGame, addHint, stop } = useQuestionGame(() => newGame(level), onEnd, { pause: 1500 })

  if (isComplete(game)) return null
  const q = current(game)
  const placed = game.answeredRight ? [...q.done, q.picture] : q.done
  const ask = q.done.length ? t('What comes next?') : t('What comes first?')
  const heading = game.answeredRight ? t('Yes, “{name}”!', { name: t(q.picture.label) }) : ask

  return (
    <div className="text-center">
      <p className="text-xl text-ink-soft" aria-live="polite">
        {t('Step')} <strong className="text-ink">{t('{n} of {total}', { n: game.index + 1, total: totalQuestions(game) })}</strong>
      </p>
      <p className="mt-4 text-2xl font-bold text-brand-700" aria-live="polite">{t(q.routine)}</p>
      <h2 className="mt-2 text-3xl font-bold" aria-live="polite">{heading}</h2>
      <ReadAloud className="mt-4" text={game.answeredRight ? t(q.picture.label) : `${t(q.routine)}. ${ask} ${q.options.map((o) => t(o.label)).join(t(', or '))}?`} />

      {placed.length > 0 && (
        <ol className="mt-6 flex flex-wrap justify-center gap-3" aria-label={t('Steps in order')}>
          {placed.map((s, i) => (
            <li key={s.key} className="flex items-center gap-2 rounded-2xl bg-brand-100 px-4 py-2 text-lg font-bold">
              {i + 1}. <span aria-hidden>{s.emoji}</span> {t(s.label)}
            </li>
          ))}
        </ol>
      )}

      <Choices game={game} options={q.options} answer={q.picture.key} onPick={(key) => setGame((g) => choose(g, key))} />

      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <Button variant="warm" size="lg" onClick={() => { setGame((g) => hint(g)); addHint() }} disabled={!canHint(game)}>💡 {t('Show me a hint')}</Button>
        <Button variant="secondary" size="lg" onClick={stop}>{t('Stop for now')}</Button>
      </div>
    </div>
  )
}
