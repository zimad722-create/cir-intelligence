import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Building2, Briefcase, CheckCircle } from 'lucide-react'
import { getCurrentClient, getProfil, saveProfil, clearCurrentClient } from '../store'
import { useI18n } from '../i18n/I18nContext'
import LangSwitch from '../components/LangSwitch'

export default function OnboardingPage() {
  const navigate = useNavigate()
  const { t } = useI18n()
  const [service, setService]         = useState('')
  const [companyType, setCompanyType] = useState('')
  const [client, setClient]           = useState(null)

  useEffect(() => {
    const c = getCurrentClient()
    if (!c) { navigate('/auth'); return }
    // If profil already set, skip onboarding
    const profil = getProfil(c.id)
    if (profil) { navigate('/client'); return }
    setClient(c)
  }, [navigate])

  function handleSubmit(e) {
    e.preventDefault()
    if (!service || !companyType) return
    saveProfil(client.id, { service, companyType, setAt: new Date().toLocaleString('fr-FR') })
    navigate('/client')
  }

  function handleLogout() {
    clearCurrentClient()
    navigate('/auth')
  }

  if (!client) return null

  return (
    <div className="min-h-screen bg-[#F6F3EE] flex flex-col">

      {/* Header */}
      <header className="flex items-center justify-between px-10 py-5 border-b border-[#E5E0D8] bg-white shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
        <button onClick={() => navigate('/')} className="flex items-center gap-3 hover:opacity-80 transition-opacity">
          <span className="text-[#F25C19] font-black text-2xl tracking-widest">LEYTON</span>
          <span className="text-[#E5E0D8] text-xl font-light">|</span>
          <span className="text-[#111827] font-semibold text-base">CIR Intelligence</span>
        </button>
        <button onClick={() => navigate('/')} className="text-[#6B7280] hover:text-[#111827] transition-colors flex items-center gap-2 text-sm font-medium">
          <ArrowLeft size={16} /> {t('common.back')}
        </button>
        <LangSwitch />
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden shadow-[0_4px_20px_rgba(0,0,0,0.06)]">

          {/* Panneau gauche — branding */}
          <div className="hidden md:flex flex-col justify-center bg-gradient-to-br from-[#111827] to-[#F25C19] p-10 text-white">
            <span className="text-[#fed7aa] text-sm font-semibold uppercase tracking-widest mb-4">
              {t('onboarding.kicker')}
            </span>
            <h2 className="text-3xl font-bold leading-snug mb-4">
              {t('onboarding.brandTitle')}
            </h2>
            <p className="text-[#fed7aa] text-sm leading-relaxed mb-8">
              {t('onboarding.brandLead')}
            </p>
            <ul className="space-y-3">
              {[t('onboarding.brandPoint1'), t('onboarding.brandPoint2'), t('onboarding.brandPoint3')].map(p => (
                <li key={p} className="flex items-center gap-2 text-sm text-[#fef3c7]">
                  <CheckCircle size={14} className="text-white shrink-0" />
                  {p}
                </li>
              ))}
            </ul>
          </div>

          {/* Panneau droit — formulaire */}
          <div className="flex flex-col justify-center p-10">
            <div className="space-y-6">
              <div>
                <h1 className="text-[#111827] font-bold text-2xl mb-1">{t('onboarding.title')}</h1>
                <p className="text-[#6B7280] text-sm">
                  <span className="font-semibold text-[#111827]">{client.prenom}</span>
                  {t('onboarding.welcomeSuffix')}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">

                {/* Select — Service */}
                <div className="space-y-1.5">
                  <label className="text-[#6B7280] text-xs font-semibold uppercase tracking-wide flex items-center gap-1.5">
                    <Briefcase size={13} className="text-[#F25C19]" />
                    {t('onboarding.service')}
                  </label>
                  <select
                    value={service}
                    onChange={e => setService(e.target.value)}
                    className="w-full bg-white border border-[#E5E0D8] rounded-xl px-4 py-3 text-[#111827] text-sm outline-none focus:border-[#F25C19] focus:ring-1 focus:ring-[#F25C19] cursor-pointer"
                  >
                    <option value="" disabled>{t('onboarding.service.choose')}</option>
                    <option value="premier-depot">{t('onboarding.service.premierDepot')}</option>
                    <option value="renouvellement">{t('onboarding.service.renouvellement')}</option>
                    <option value="controle-fiscal">{t('onboarding.service.controleFiscal')}</option>
                  </select>
                </div>

                {/* Select — Type d'entreprise */}
                <div className="space-y-1.5">
                  <label className="text-[#6B7280] text-xs font-semibold uppercase tracking-wide flex items-center gap-1.5">
                    <Building2 size={13} className="text-[#F25C19]" />
                    {t('onboarding.company')}
                  </label>
                  <select
                    value={companyType}
                    onChange={e => setCompanyType(e.target.value)}
                    className="w-full bg-white border border-[#E5E0D8] rounded-xl px-4 py-3 text-[#111827] text-sm outline-none focus:border-[#F25C19] focus:ring-1 focus:ring-[#F25C19] cursor-pointer"
                  >
                    <option value="" disabled>{t('onboarding.company.choose')}</option>
                    <option value="tech-logiciel">{t('onboarding.company.techLogiciel')}</option>
                    <option value="industrie-procedes">{t('onboarding.company.industrieProcedes')}</option>
                    <option value="biotech-medtech">{t('onboarding.company.biotechMedtech')}</option>
                    <option value="ingenierie-conseil">{t('onboarding.company.ingenierieConseil')}</option>
                    <option value="autre">{t('onboarding.company.autre')}</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={!service || !companyType}
                  className="w-full py-3 bg-[#F25C19] hover:bg-[#D84A10] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-colors flex items-center justify-center gap-2"
                >
                  {t('onboarding.submit')} <ArrowRight size={16} />
                </button>
              </form>

              <button
                onClick={handleLogout}
                className="w-full py-2.5 border border-[#E5E0D8] text-[#6B7280] hover:text-[#111827] hover:border-[#111827] font-medium rounded-xl transition-colors text-sm"
              >
                {t('onboarding.logout')}
              </button>
            </div>
          </div>

        </div>
      </main>

      <footer className="text-center py-4 border-t border-[#E5E0D8] text-[#9CA3AF] text-sm bg-white">
        {t('common.footer')}
      </footer>
    </div>
  )
}
