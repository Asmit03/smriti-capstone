import { useState } from 'react'
import { Card } from '../../components/ui.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import { FormError } from '../auth/FormParts.jsx'
import CaregiverShell from '../dashboard/CaregiverShell.jsx'

const SIZES = [['normal', 'Normal', 'text-base'], ['large', 'Large', 'text-xl'], ['xlarge', 'Extra large', 'text-2xl']]
const LANGUAGES = [['en', 'English'], ['hi', 'हिन्दी']]
const SWITCHES = [
  ['highContrast', 'High contrast', 'Darker words and clear outlines on a white background.'],
  ['reducedMotion', 'Less motion', 'No fading, sliding or pulsing.'],
]

// Every choice is saved at once. AuthContext puts it on the whole site.
export default function SettingsPage() {
  const { user, updatePreferences } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const prefs = user.preferences

  const save = async (change) => {
    if (busy) return
    setBusy(true)
    setError('')
    try { await updatePreferences(change) } catch (err) { setError(err.message) }
    setBusy(false)
  }

  return (
    <CaregiverShell>
      <p className="text-ink-soft">Caregiver view</p>
      <h1 className="text-3xl font-bold">Settings</h1>
      <p className="mt-2 max-w-2xl text-ink-soft">
        These choices change every screen, including the games, for everyone you hand over to. They are remembered on any
        device where you sign in.
      </p>
      <div className="mt-6 max-w-2xl space-y-4" aria-busy={busy}>
        <FormError>{error}</FormError>
        <Card>
          <h2 className="text-xl font-bold" id="text-size">Text size</h2>
          <div role="radiogroup" aria-labelledby="text-size" className="mt-4 flex flex-wrap gap-3">
            {SIZES.map(([key, label, cls]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={prefs.textSize === key}
                onClick={() => save({ textSize: key })}
                className={`min-h-14 rounded-full px-6 font-bold ring-2 ${cls} ${prefs.textSize === key ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white ring-sand'}`}
              >{label}</button>
            ))}
          </div>
        </Card>
        <Card>
          <h2 className="text-xl font-bold" id="language">Language of the games</h2>
          <p className="text-ink-soft">For “Who is playing?”, the games, reminders and memories. Your own pages stay in English.</p>
          <div role="radiogroup" aria-labelledby="language" className="mt-4 flex flex-wrap gap-3">
            {LANGUAGES.map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="radio"
                lang={key}
                aria-checked={prefs.language === key}
                onClick={() => save({ language: key })}
                className={`min-h-14 rounded-full px-6 text-lg font-bold ring-2 ${prefs.language === key ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white ring-sand'}`}
              >{label}</button>
            ))}
          </div>
        </Card>
        {SWITCHES.map(([key, label, hint]) => (
          <Card key={key}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-48 flex-1">
                <h2 className="text-xl font-bold" id={key}>{label}</h2>
                <p className="text-ink-soft" id={`${key}-hint`}>{hint}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefs[key]}
                aria-labelledby={key}
                aria-describedby={`${key}-hint`}
                onClick={() => save({ [key]: !prefs[key] })}
                className={`min-h-14 min-w-24 rounded-full px-6 text-lg font-bold ring-2 ${prefs[key] ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white ring-sand'}`}
              >{prefs[key] ? 'On' : 'Off'}</button>
            </div>
          </Card>
        ))}
      </div>
    </CaregiverShell>
  )
}
