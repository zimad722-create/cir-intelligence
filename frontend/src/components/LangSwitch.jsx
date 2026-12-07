import { useI18n } from '../i18n/I18nContext'

/**
 * LangSwitch — bouton FR | EN inline.
 * Pas de positionnement fixed/absolute — s'intègre dans le flux flex du header.
 */
export default function LangSwitch() {
  const { lang, setLang } = useI18n()

  return (
    <div
      role="group"
      aria-label="Langue / Language"
      className="flex items-center gap-1 bg-white border border-[#E5E0D8] rounded-full px-2.5 py-1 shadow-[0_2px_8px_rgba(0,0,0,0.04)]"
    >
      <button
        type="button"
        onClick={() => setLang('fr')}
        aria-pressed={lang === 'fr'}
        className={`text-[13px] font-semibold px-2 py-0.5 rounded-full transition-all duration-200 cursor-pointer border-none
          ${lang === 'fr'
            ? 'bg-[#F25C19] text-white'
            : 'bg-transparent text-[#6B7280] hover:text-[#111827]'}`}
      >
        FR
      </button>
      <span className="text-[#E5E0D8] text-xs select-none" aria-hidden="true">|</span>
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={`text-[13px] font-semibold px-2 py-0.5 rounded-full transition-all duration-200 cursor-pointer border-none
          ${lang === 'en'
            ? 'bg-[#F25C19] text-white'
            : 'bg-transparent text-[#6B7280] hover:text-[#111827]'}`}
      >
        EN
      </button>
    </div>
  )
}
