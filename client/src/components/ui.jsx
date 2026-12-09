import { Link } from 'react-router-dom'

// Small shared UI pieces. Keep these presentational (no data fetching).

export function Logo({ className = '' }) {
  return (
    <Link to="/" className={`flex items-center gap-2 ${className}`} aria-label="Smriti home">
      <span className="grid h-10 w-10 place-items-center rounded-2xl bg-brand-600 text-xl text-white" aria-hidden>🌼</span>
      <span className="font-display text-2xl font-bold">Smriti</span>
    </Link>
  )
}

const variants = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700',
  secondary: 'bg-white text-brand-700 ring-2 ring-brand-100 hover:bg-brand-50',
  warm: 'bg-sun-500 text-ink hover:brightness-95',
}

// Pass `to` to render a router link styled as a button; otherwise renders a <button>.
export function Button({ variant = 'primary', size = 'md', className = '', to, children, ...props }) {
  const sizes = { md: 'min-h-12 px-6 text-base', lg: 'min-h-14 px-8 text-xl' }
  const cls = `inline-flex items-center justify-center gap-2 rounded-full font-bold transition ${variants[variant]} ${sizes[size]} ${className}`
  if (to) return <Link to={to} className={cls} {...props}>{children}</Link>
  return <button type="button" className={cls} {...props}>{children}</button>
}

export function Card({ className = '', children }) {
  return <div className={`rounded-card bg-white p-6 shadow-sm ring-1 ring-sand ${className}`}>{children}</div>
}

export function Disclaimer({ className = '' }) {
  return (
    <p className={`rounded-2xl bg-sky-100 px-5 py-4 text-base text-ink-soft ${className}`}>
      <strong className="text-ink">Please note:</strong> Smriti offers gentle activities and reminders. It is not a medical tool and
      does not diagnose, treat, or monitor any condition. Activity summaries show participation only.
    </p>
  )
}

export function Footer() {
  return (
    <footer className="border-t border-sand bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-8 text-sm text-ink-soft sm:flex-row sm:justify-between">
        <span>© 2026 Smriti · Capstone / SIH prototype</span>
        <span>Demo uses sample data only.</span>
      </div>
    </footer>
  )
}
