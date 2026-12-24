import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Button } from '../../components/ui.jsx'
import { useT } from '../../lib/i18n.js'
import { usePatients } from '../patients/PatientContext.jsx'
import { useMemories } from './useMemories.js'

// The patient's screen: one memory at a time. It asks nothing and records nothing.
export default function MemoryViewPage() {
  const t = useT()
  const { active } = usePatients()
  const { data } = useMemories(active?.id)
  const [index, setIndex] = useState(0)
  // Memories belong to a profile, so someone with their own account has none yet.
  if (!active || data?.length === 0) return <Navigate to="/play" replace />

  const memory = data?.[index]
  const move = (step) => setIndex((index + step + data.length) % data.length)

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <Button variant="secondary" to="/play">← {t('Back to games')}</Button>
        {data?.length > 1 && <span className="text-lg font-bold text-ink-soft">{t('{n} of {total}', { n: index + 1, total: data.length })}</span>}
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-12 text-center sm:px-6">
        {data === undefined && <p className="text-xl text-ink-soft">{t('Loading...')}</p>}
        {data === null && <p className="text-xl">{t('We could not open the memories just now. Please try again in a little while.')}</p>}
        {memory && (
          <>
            <div aria-live="polite">
              <img key={memory.photoUrl} src={memory.photoUrl} alt="" className="mx-auto max-h-[55vh] min-h-40 rounded-card bg-white object-contain shadow-sm ring-1 ring-sand" />
              <h1 className="mt-6 text-4xl font-bold break-words">{memory.title}</h1>
              {memory.text && <p className="mt-3 text-2xl break-words">{memory.text}</p>}
            </div>
            {data.length > 1 && (
              <div className="mt-8 flex justify-center gap-4">
                <Button size="lg" variant="secondary" onClick={() => move(-1)}>{t('Previous')}</Button>
                <Button size="lg" onClick={() => move(1)}>{t('Next')}</Button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
