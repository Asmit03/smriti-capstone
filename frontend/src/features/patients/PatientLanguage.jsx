import { useMemo } from 'react'
import { Outlet } from 'react-router-dom'
import { LanguageContext, makeT } from '../../lib/i18n.js'
import { useAuth } from '../auth/AuthContext.jsx'

// Puts the chosen language on the screens the patient uses. `lang` tells screen readers how to pronounce it.
export default function PatientLanguage() {
  const { language = 'en' } = useAuth().user.preferences
  const t = useMemo(() => makeT(language), [language])
  return <LanguageContext.Provider value={t}><div lang={language}><Outlet /></div></LanguageContext.Provider>
}
