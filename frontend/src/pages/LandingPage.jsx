import { useNavigate } from 'react-router-dom'
import { FileSearch, UserCheck, ArrowRight, CheckCircle } from 'lucide-react'
import { useI18n } from '../i18n/I18nContext'
import LangSwitch from '../components/LangSwitch'

export default function LandingPage() {
  const navigate = useNavigate()
  const { t } = useI18n()

  const chips = [
    t('landing.chip1'),
    t('landing.chip2'),
    t('landing.chip3'),
    t('landing.chip4'),
  ]

  return (
    <div className="min-h-screen bg-[#F6F3EE] flex flex-col">

      {/* Header */}
      <header className="flex items-center justify-between px-10 py-5 border-b border-[#E5E0D8] bg-white shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
        <div className="flex items-center gap-3">
          <span className="text-[#F25C19] font-black text-2xl tracking-widest">LEYTON</span>
          <span className="text-[#E5E0D8] text-xl font-light">|</span>
          <span className="text-[#111827] font-semibold text-base">CIR Intelligence</span>
        </div>
        <span className="text-[#6B7280] text-sm">{t('landing.subtitle')}</span>
        <LangSwitch />
      </header>

      {/* Hero */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 text-center gap-8">

        {/* Badge */}
        <div className="inline-block bg-[#FFF3ED] border border-[#F25C19]/30 rounded-full px-4 py-1.5 text-[#F25C19] text-sm font-semibold">
          {t('landing.badge')}
        </div>

        {/* Titre */}
        <div className="space-y-4 max-w-3xl">
          <h1 className="text-5xl font-bold text-[#111827] leading-tight">
            {t('landing.h1a')}{' '}
            <span className="text-[#F25C19]">{t('landing.h1b')}</span>
          </h1>
          <p className="text-[#6B7280] text-lg max-w-xl mx-auto leading-relaxed">
            {t('landing.lead')}
          </p>
        </div>

        {/* Points clés */}
        <div className="flex flex-wrap gap-3 justify-center">
          {chips.map(point => (
            <div key={point} className="flex items-center gap-2 bg-white border border-[#E5E0D8] rounded-full px-4 py-2 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
              <CheckCircle size={14} className="text-[#15803d] shrink-0" />
              <span className="text-[#111827] text-sm font-medium">{point}</span>
            </div>
          ))}
        </div>

        {/* Deux entrées */}
        <div className="flex flex-col sm:flex-row gap-4 mt-2">
          <button
            onClick={() => navigate('/auth')}
            className="flex items-center gap-3 bg-[#F25C19] hover:bg-[#D84A10] text-white font-semibold px-8 py-4 rounded-xl transition-all shadow-[0_4px_12px_rgba(242,92,25,0.3)] group"
          >
            <UserCheck size={20} />
            {t('landing.btnClient')}
            <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
          </button>
          <button
            onClick={() => navigate('/consultant-login')}
            className="flex items-center gap-3 bg-white hover:bg-[#F6F3EE] border border-[#E5E0D8] text-[#111827] font-semibold px-8 py-4 rounded-xl transition-all shadow-[0_2px_8px_rgba(0,0,0,0.04)] group"
          >
            <FileSearch size={20} className="text-[#F25C19]" />
            {t('landing.btnConsult')}
            <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
          </button>
        </div>

        {/* Principe */}
        <p className="text-[#9CA3AF] text-sm mt-2 italic">
          {t('common.principle')}
        </p>
      </main>

      {/* Footer */}
      <footer className="text-center py-5 border-t border-[#E5E0D8] text-[#9CA3AF] text-sm bg-white">
        {t('common.footer')} · {t('common.footerNote')}
      </footer>
    </div>
  )
}
