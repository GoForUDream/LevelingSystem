import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import en from './locales/en.json'
import vi from './locales/vi.json'

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      vi: { translation: vi },
    },
    // Detection order: localStorage → navigator → fallback
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: 'sl_language',
      caches: ['localStorage'],
    },
    fallbackLng: 'en',
    supportedLngs: ['en', 'vi'],
    interpolation: {
      escapeValue: false, // React handles XSS
    },
  })

// The page language also picks the typeface (see index.css).
const mark = (lang: string) => { document.documentElement.lang = lang.slice(0, 2) }
mark(i18n.language ?? 'en')
i18n.on('languageChanged', mark)

export default i18n
