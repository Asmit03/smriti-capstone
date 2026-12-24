import { useState } from 'react'
import ReadAloud from '../../../components/ReadAloud.jsx'
import { Button } from '../../../components/ui.jsx'
import { useT } from '../../../lib/i18n.js'
import Choices from '../Choices.jsx'
import { useQuestionGame } from '../useQuestionGame.js'
import { newGame, current, choose, isComplete, totalQuestions } from './logic.js'

// A few pictures to look at, then a choice: which one was there? Calm by design: the pictures stay until the
// person is ready, they can be seen again at any time, and a wrong pick is just set aside.
// Props: level (1-3) and onEnd(outcome, metrics), called once when the game finishes or is stopped.
export default function RememberPictures({ level, onEnd }) {
  const t = useT()
  const [looking, setLooking] = useState(true)
  const { game, setGame, addHint, stop } = useQuestionGame(() => newGame(level), onEnd, { onNext: () => setLooking(true) })

  if (isComplete(game)) return null
  const q = current(game)
  const heading = looking
    ? t('Take a good look at these pictures.')
    : game.answeredRight ? t('Yes, you saw {name}!', { name: t(q.picture.label) }) : t('Which one did you see?')
  const spoken = looking
    ? `${heading} ${q.shown.map((p) => t(p.label)).join(', ')}.`
    : game.answeredRight ? heading : `${heading} ${q.options.map((o) => t(o.label)).join(t(', or '))}?`

  return (
    <div className="text-center">
      <p className="text-xl text-ink-soft" aria-live="polite">
        {t('Round')} <strong className="text-ink">{t('{n} of {total}', { n: game.index + 1, total: totalQuestions(game) })}</strong>
      </p>
      <h2 className="mt-6 text-3xl font-bold" aria-live="polite">{heading}</h2>
      <ReadAloud className="mt-4" text={spoken} />

      {looking ? (
        <ul className="mt-6 flex flex-wrap justify-center gap-4" aria-label={t('Pictures to remember')}>
          {q.shown.map((p) => (
            <li key={p.key} className="w-36 rounded-3xl bg-white px-3 py-4 text-xl font-bold shadow-sm ring-2 ring-sand sm:w-40">
              <span className="mb-2 block text-6xl leading-none" aria-hidden>{p.emoji}</span>
              {t(p.label)}
            </li>
          ))}
        </ul>
      ) : (
        <Choices game={game} options={q.options} answer={q.picture.key} onPick={(key) => setGame((g) => choose(g, key))} />
      )}

      <div className="mt-8 flex flex-wrap justify-center gap-4">
        {looking
          ? <Button size="lg" onClick={() => setLooking(false)}>{t('I am ready')}</Button>
          : <Button variant="warm" size="lg" onClick={() => { setLooking(true); addHint() }} disabled={game.answeredRight}>👀 {t('Look again')}</Button>}
        <Button variant="secondary" size="lg" onClick={stop}>{t('Stop for now')}</Button>
      </div>
    </div>
  )
}
