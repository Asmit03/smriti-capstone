import { useState } from 'react'
import { Button } from '../../components/ui.jsx'

// Shows a recovery code once and makes the person confirm they saved it before moving on.
export default function RecoveryCodeNotice({ code, title = 'Save your recovery code', continueLabel = 'Continue', onContinue }) {
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
    } catch { /* clipboard unavailable: the code is still on screen */ }
  }

  const download = () => {
    const blob = new Blob([`Smriti recovery code: ${code}\nKeep this somewhere safe. It lets you reset a forgotten password.\n`], { type: 'text/plain' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'smriti-recovery-code.txt'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div>
      <h2 className="text-3xl font-bold">{title}</h2>
      <p className="mt-2 text-ink-soft">
        If you ever forget your password, this code lets you set a new one. It is shown <strong className="text-ink">only once</strong>.
        Please write it down or give it to a trusted family member.
      </p>

      <div className="mt-6 rounded-card bg-sun-100 p-6 text-center">
        <div className="text-sm font-bold text-ink-soft">Your recovery code</div>
        <div className="mt-2 select-all font-mono text-2xl font-bold tracking-wider sm:text-3xl" aria-label={`Recovery code: ${code.split('').join(' ')}`}>{code}</div>
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        <Button variant="secondary" onClick={copy}>{copied ? '✓ Copied' : 'Copy'}</Button>
        <Button variant="secondary" onClick={download}>Download</Button>
        <Button variant="secondary" onClick={() => window.print()}>Print</Button>
      </div>

      <label className="mt-6 flex items-start gap-3 rounded-2xl bg-sand/60 p-4 text-base">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="mt-1 h-6 w-6 shrink-0 accent-brand-600" />
        <span>I have saved my recovery code in a safe place.</span>
      </label>
      <Button size="lg" className="mt-4 w-full" disabled={!saved} onClick={onContinue}>{continueLabel}</Button>
    </div>
  )
}
