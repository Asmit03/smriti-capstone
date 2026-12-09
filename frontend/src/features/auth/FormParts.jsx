// Shared bits for the login and signup forms.
export function Field({ label, type = 'text', error, ...props }) {
  return (
    <label className="block">
      <span className="mb-1 block text-base font-bold">{label}</span>
      <input
        type={type}
        aria-invalid={!!error}
        className={`h-14 w-full rounded-2xl border-2 bg-white px-4 text-lg placeholder:text-ink-soft/60 focus:border-brand-500 ${
          error ? 'border-berry-500' : 'border-sand'
        }`}
        {...props}
      />
    </label>
  )
}

export function FormError({ children }) {
  if (!children) return null
  return (
    <p role="alert" className="rounded-2xl bg-berry-100 px-4 py-3 text-base font-bold text-ink">
      {children}
    </p>
  )
}
