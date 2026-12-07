import { createContext, useContext, useState, useCallback } from 'react'
import fr from './fr'
import en from './en'

const DICTS = { fr, en }
const STORAGE_KEY = 'cir_lang'

function readLang() {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return v === 'en' ? 'en' : 'fr'
  } catch {
    return 'fr'
  }
}

const I18nContext = createContext(null)

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(readLang)

  const setLang = useCallback((next) => {
    const l = next === 'en' ? 'en' : 'fr'
    setLangState(l)
    try { localStorage.setItem(STORAGE_KEY, l) } catch { /* noop */ }
    document.documentElement.lang = l
  }, [])

  const t = useCallback((key) => {
    const dict = DICTS[lang] ?? DICTS.fr
    return dict[key] ?? DICTS.fr[key] ?? key
  }, [lang])

  return (
    <I18nContext.Provider value={{ lang, setLang, t }}>
      {children}
    </I18nContext.Provider>
  )
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>')
  return ctx
}
