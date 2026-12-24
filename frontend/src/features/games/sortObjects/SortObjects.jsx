import ReadAloud from '../../../components/ReadAloud.jsx'
import { Button } from '../../../components/ui.jsx'
import { useT } from '../../../lib/i18n.js'
import Choices from '../Choices.jsx'
import { useQuestionGame } from '../useQuestionGame.js'
import { newGame, current, choose, hint, canHint, isComplete, totalQuestions } from './logic.js'

// One object, and a few groups it could belong to. Tapping instead of dragging, because dragging is hard for
// unsteady hands. No timer, and a wrong group is just set aside.
// Props: level (1-3) and onEnd(outcome, metrics), called once when the game finishes or is stopped.
export default function SortObjects({ level, onEnd }) {
  const t = useT()
  const { game, setGame, addHint, stop } = useQuestionGame(() => newGame(level), onEnd)

  if (isComplete(game)) return null
  const q = current(game)
  const heading = game.answeredRight ? t('Yes, {name} goes with {group}!', { name: t(q.item.label), group: t(q.picture.label) }) : t('Where does it belong?')

  return (
    <div className="text-center">
      <p className="text-xl text-ink-soft" aria-live="polite">
        {t('Object')} <strong className="text-ink">{t('{n} of {total}', { n: game.index + 1, total: totalQuestions(game) })}</strong>
      </p>
      <div className="mx-auto mt-4 w-44 rounded-card bg-white px-4 py-5 shadow-sm ring-1 ring-sand" aria-live="polite">
        <span className="block text-7xl leading-none" aria-hidden>{q.item.emoji}</span>
        <span className="mt-3 block text-2xl font-bold">{t(q.item.label)}</span>
      </div>
      <h2 className="mt-6 text-3xl font-bold" aria-live="polite">{heading}</h2>
      <ReadAloud className="mt-4" text={game.answeredRight ? heading : `${t(q.item.label)}. ${heading} ${q.options.map((o) => t(o.label)).join(t(', or '))}?`} />

      <Choices game={game} options={q.options} answer={q.picture.key} onPick={(key) => setGame((g) => choose(g, key))} />

      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <Button variant="warm" size="lg" onClick={() => { setGame((g) => hint(g)); addHint() }} disabled={!canHint(game)}>💡 {t('Show me a hint')}</Button>
        <Button variant="secondary" size="lg" onClick={stop}>{t('Stop for now')}</Button>
      </div>
    </div>
  )
}
