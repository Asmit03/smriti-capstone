import { useEffect, useRef, useState } from 'react'
import { api } from '../../lib/api.js'

// "Continue with Google" using Google Identity Services. Google shows its own button and hands us a
// signed ID token (`credential`); the server verifies it. Renders nothing if the server has no
// GOOGLE_CLIENT_ID, so the app works fine without Google set up.
let scriptPromise
function loadGoogleScript() {
  scriptPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = resolve
    s.onerror = () => { scriptPromise = null; reject(new Error('Could not load Google sign-in')) }
    document.head.appendChild(s)
  })
  return scriptPromise
}

export default function GoogleButton({ onCredential, text = 'continue_with' }) {
  const box = useRef(null)
  const handler = useRef(onCredential)
  // Always call the latest callback without re-rendering Google's button.
  useEffect(() => { handler.current = onCredential })
  const [state, setState] = useState('loading') // loading | ready | off | failed

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const { google: clientId } = await api('/auth/providers')
        if (!clientId) return !cancelled && setState('off')
        await loadGoogleScript()
        if (cancelled) return
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (resp) => handler.current(resp.credential),
        })
        window.google.accounts.id.renderButton(box.current, {
          theme: 'outline', size: 'large', shape: 'pill', text, width: 320, logo_alignment: 'left',
        })
        setState('ready')
      } catch {
        if (!cancelled) setState('failed')
      }
    })()
    return () => { cancelled = true }
  }, [text])

  if (state === 'off') return null
  return (
    <div className="mt-6">
      <div className="mb-4 flex items-center gap-3 text-sm text-ink-soft" aria-hidden>
        <span className="h-px flex-1 bg-sand" /> or <span className="h-px flex-1 bg-sand" />
      </div>
      <div ref={box} className="flex min-h-11 justify-center" />
      {state === 'failed' && <p className="text-center text-sm text-ink-soft">Google sign-in is not available right now. You can still use your email.</p>}
    </div>
  )
}
