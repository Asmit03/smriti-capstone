import { createContext, useContext } from 'react'
import { hi } from './hi.js'

const WORDS = { hi }

// t('Pick {n} pictures.', { n: 3 }) gives the sentence in one language. The English sentence is the key, so
// anything without a translation simply stays in English. t.lang is the language itself.
export const makeT = (lang) => Object.assign(
  (text, values = {}) => (WORDS[lang]?.[text] ?? text).replace(/\{(\w+)\}/g, (gap, name) => values[name] ?? gap),
  { lang },
)

// English unless a screen is inside PatientLanguage: caregiver pages and the public demo are not translated.
export const LanguageContext = createContext(makeT('en'))
export const useT = () => useContext(LanguageContext)
