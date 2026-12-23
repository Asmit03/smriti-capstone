import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, Button, Logo } from '../../components/ui.jsx'
import { api } from '../../lib/api.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { FormError } from '../auth/FormParts.jsx'
import { games } from '../games/gameCatalog.js'

const gameInfo = (key) => games.find((g) => g.key === key) || { name: key }
const when = (at) => new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export default function AdminPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    api('/admin/games')
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(err.message))
    return () => { cancelled = true }
  }, [])

  const toggle = async (game) => {
    if (busy) return
    if (game.enabled && !window.confirm(`Turn off "${gameInfo(game.key).name}" for everyone?`)) return
    setBusy(true)
    setError('')
    try { setData(await api(`/admin/games/${game.key}`, { method: 'PATCH', body: { enabled: !game.enabled } })) } catch (err) { setError(err.message) }
    setBusy(false)
  }

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-6 py-5">
        <Logo />
        <Button variant="secondary" onClick={() => { navigate('/'); logout() }}>Sign out</Button>
      </header>
      <main className="mx-auto max-w-4xl px-6 pb-16">
        <p className="text-ink-soft">Signed in as {user.displayName}</p>
        <h1 className="text-3xl font-bold">Admin area</h1>
        <p className="mt-2 max-w-2xl text-ink-soft">
          Turn a game off if something in it is not right. It disappears for everyone until it is turned on again. Results
          already saved are kept.
        </p>
        <div className="mt-6 space-y-6" aria-busy={busy}>
          <FormError>{error}</FormError>
          {!data && !error && <p className="text-ink-soft">Loading...</p>}
          {data && (
            <>
              <Card>
                <h2 className="text-xl font-bold">Games</h2>
                <ul className="mt-2 divide-y divide-sand">
                  {data.games.map((g) => {
                    const info = gameInfo(g.key)
                    return (
                      <li key={g.key} className="flex flex-wrap items-center gap-4 py-4">
                        <span className="text-3xl" aria-hidden>{info.icon}</span>
                        <div className="min-w-40 flex-1">
                          <div className="font-bold">{info.name}</div>
                          <div className="text-sm text-ink-soft">{info.blurb}</div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={g.enabled}
                          aria-label={info.name}
                          onClick={() => toggle(g)}
                          className={`min-h-12 min-w-24 rounded-full px-6 font-bold ring-2 ${g.enabled ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white ring-sand'}`}
                        >{g.enabled ? 'On' : 'Off'}</button>
                      </li>
                    )
                  })}
                </ul>
              </Card>
              <Card>
                <h2 className="text-xl font-bold">Recent changes</h2>
                {data.changes.length === 0 && <p className="mt-2 text-ink-soft">No changes yet.</p>}
                <ul className="mt-2 divide-y divide-sand">
                  {data.changes.map((c) => (
                    <li key={c.id} className="py-3">
                      <strong>{gameInfo(c.gameKey).name}</strong> turned {c.enabled ? 'on' : 'off'} by {c.by}
                      <span className="block text-sm text-ink-soft">{when(c.at)}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </>
          )}
        </div>
      </main>
    </div>
  )
}
