import { useT } from '../../lib/i18n.js'

// Large picture buttons. A wrong pick is only dimmed, never marked as wrong.
export default function Choices({ game, options, answer, onPick }) {
  const t = useT()
  return (
    <div className="mt-6 flex flex-wrap justify-center gap-4">
      {options.map((o) => {
        const right = game.answeredRight && o.key === answer
        const aside = game.wrong.includes(o.key)
        return (
          <button
            key={o.key}
            type="button"
            onClick={() => onPick(o.key)}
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
  )
}
