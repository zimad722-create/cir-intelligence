import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, UserPlus, LogIn, Mail, User, ArrowRight, CheckCircle, Eye, EyeOff, Lock } from 'lucide-react'
import { createClient, loginClient, setCurrentClientId, validatePasswordStrength } from '../store'
import { useI18n } from '../i18n/I18nContext'
import LangSwitch from '../components/LangSwitch'

export default function AuthPage() {
  const navigate = useNavigate()
  const { t } = useI18n()
  const [mode, setMode]         = useState(null)
  const [prenom, setPrenom]     = useState('')
  const [nom, setNom]           = useState('')
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [showPwd, setShowPwd]   = useState(false)
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)

  // Validation force mot de passe en temps réel
  const pwdErrors = password ? validatePasswordStrength(password) : []
  const pwdStrong = pwdErrors.length === 0 && password.length > 0

  async function handleSignup(e) {
    e.preventDefault()
    setError('')
    if (!prenom.trim() || !nom.trim() || !email.trim() || !password) {
      setError('Tous les champs sont obligatoires.')
      return
    }
    const errors = validatePasswordStrength(password)
    if (errors.length > 0) {
      setError('Mot de passe insuffisant : ' + errors.join(', ') + '.')
      return
    }
    setLoading(true)
    const result = await createClient(prenom.trim(), nom.trim(), email.trim(), password)
    setLoading(false)
    if (result.error) { setError(result.error); return }
    setCurrentClientId(result.client.id)
    navigate('/onboarding')
  }

  async function handleLogin(e) {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password) {
      setError('Email et mot de passe obligatoires.')
      return
    }
    setLoading(true)
    const result = await loginClient(email.trim(), password)
    setLoading(false)
    if (result.error) { setError(result.error); return }
    setCurrentClientId(result.client.id)
    // Si le profil onboarding est déjà rempli → espace client directement
    navigate('/onboarding')
  }

  function resetForm() {
    setMode(null)
    setError('')
    setPrenom('')
    setNom('')
    setEmail('')
    setPassword('')
    setShowPwd(false)
  }

  const inputClass = "w-full pl-9 pr-4 py-2.5 border border-[#E5E0D8] rounded-xl bg-white text-[#111827] placeholder-[#9CA3AF] text-sm outline-none focus:border-[#F25C19] focus:ring-1 focus:ring-[#F25C19] transition-colors"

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
            <span className="text-[#fed7aa] text-sm font-semibold uppercase tracking-widest mb-4">{t('auth.kicker')}</span>
            <h2 className="text-3xl font-bold leading-snug mb-4">{t('auth.brandTitle')}</h2>
            <p className="text-[#fed7aa] text-sm leading-relaxed mb-8">{t('auth.brandLead')}</p>
            <ul className="space-y-3">
              {[t('auth.brandPoint1'), t('auth.brandPoint2'), t('auth.brandPoint3')].map(p => (
                <li key={p} className="flex items-center gap-2 text-sm text-[#fef3c7]">
                  <CheckCircle size={14} className="text-white shrink-0" />
                  {p}
                </li>
              ))}
            </ul>
          </div>

          {/* Panneau droit — formulaire */}
          <div className="flex flex-col justify-center p-10">

            {/* Choix initial */}
            {!mode && (
              <div className="space-y-6">
                <div>
                  <h1 className="text-[#111827] font-bold text-2xl mb-1">{t('auth.title')}</h1>
                  <p className="text-[#6B7280] text-sm">{t('auth.subtitle')}</p>
                </div>
                <div className="flex flex-col gap-3">
                  <button onClick={() => setMode('signup')}
                    className="flex items-center justify-between px-5 py-4 bg-[#F25C19] hover:bg-[#D84A10] text-white font-semibold rounded-xl transition-all shadow-[0_4px_12px_rgba(242,92,25,0.25)] group">
                    <div className="flex items-center gap-3">
                      <UserPlus size={18} />
                      <div className="text-left">
                        <p className="font-semibold text-sm">{t('auth.btnCreate')}</p>
                        <p className="text-white/70 text-xs font-normal">{t('auth.btnCreateSub')}</p>
                      </div>
                    </div>
                    <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                  </button>
                  <button onClick={() => setMode('login')}
                    className="flex items-center justify-between px-5 py-4 bg-[#F6F3EE] hover:bg-[#EDE8DC] border border-[#E5E0D8] text-[#111827] font-semibold rounded-xl transition-all group">
                    <div className="flex items-center gap-3">
                      <LogIn size={18} className="text-[#F25C19]" />
                      <div className="text-left">
                        <p className="font-semibold text-sm">{t('auth.btnLogin')}</p>
                        <p className="text-[#6B7280] text-xs font-normal">{t('auth.btnLoginSub')}</p>
                      </div>
                    </div>
                    <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              </div>
            )}

            {/* Formulaire inscription */}
            {mode === 'signup' && (
              <div className="space-y-5">
                <div>
                  <button onClick={resetForm}
                    className="text-[#6B7280] hover:text-[#111827] text-sm flex items-center gap-1 mb-4 transition-colors">
                    <ArrowLeft size={14} /> {t('common.back')}
                  </button>
                  <h1 className="text-[#111827] font-bold text-2xl mb-1">{t('auth.createTitle')}</h1>
                  <p className="text-[#6B7280] text-sm">{t('auth.createSubtitle')}</p>
                </div>

                <form onSubmit={handleSignup} className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[#6B7280] text-xs font-semibold uppercase tracking-wide">{t('auth.labelFirst')}</label>
                      <div className="relative">
                        <User size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
                        <input value={prenom} onChange={e => setPrenom(e.target.value)}
                          placeholder={t('auth.phFirst')} className={inputClass} />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[#6B7280] text-xs font-semibold uppercase tracking-wide">{t('auth.labelLast')}</label>
                      <div className="relative">
                        <User size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
                        <input value={nom} onChange={e => setNom(e.target.value)}
                          placeholder={t('auth.phLast')} className={inputClass} />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[#6B7280] text-xs font-semibold uppercase tracking-wide">{t('auth.labelEmail')}</label>
                    <div className="relative">
                      <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
                      <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                        placeholder={t('auth.phEmail')} className={inputClass} />
                    </div>
                    <p className="text-[#9CA3AF] text-xs">{t('auth.emailHint')}</p>
                  </div>

                  {/* Mot de passe */}
                  <div className="space-y-1.5">
                    <label className="text-[#6B7280] text-xs font-semibold uppercase tracking-wide">{t('auth.labelPassword')}</label>
                    <div className="relative">
                      <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
                      <input
                        type={showPwd ? 'text' : 'password'}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder={t('auth.phPassword')}
                        className="w-full pl-9 pr-10 py-2.5 border border-[#E5E0D8] rounded-xl bg-white text-[#111827] placeholder-[#9CA3AF] text-sm outline-none focus:border-[#F25C19] focus:ring-1 focus:ring-[#F25C19] transition-colors"
                      />
                      <button type="button" onClick={() => setShowPwd(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#6B7280]">
                        {showPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                    {/* Indicateur force */}
                    {password.length > 0 && (
                      <div className="space-y-1.5 mt-1">
                        <div className="flex gap-1">
                          {[1,2,3,4].map(i => (
                            <div key={i} className={`flex-1 h-1 rounded-full transition-colors ${
                              pwdErrors.length === 0 ? 'bg-[#15803d]'
                              : pwdErrors.length <= 1 ? (i <= 3 ? 'bg-[#b45309]' : 'bg-[#E5E0D8]')
                              : pwdErrors.length <= 2 ? (i <= 2 ? 'bg-[#F25C19]' : 'bg-[#E5E0D8]')
                              : (i <= 1 ? 'bg-[#b91c1c]' : 'bg-[#E5E0D8]')
                            }`} />
                          ))}
                        </div>
                        {pwdErrors.length > 0 ? (
                          <p className="text-[#b45309] text-xs">Requis : {pwdErrors.join(' · ')}</p>
                        ) : (
                          <p className="text-[#15803d] text-xs flex items-center gap-1">
                            <CheckCircle size={11} /> Mot de passe fort
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {error && (
                    <div className="bg-[#fdecec] border border-[#b91c1c]/20 rounded-xl px-4 py-3 text-[#b91c1c] text-sm">
                      {error}
                    </div>
                  )}

                  <button type="submit" disabled={loading || !pwdStrong}
                    className="w-full py-3 bg-[#F25C19] hover:bg-[#D84A10] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-colors shadow-[0_4px_12px_rgba(242,92,25,0.25)] flex items-center justify-center gap-2">
                    {loading ? '…' : <><UserPlus size={16} /> {t('auth.submitCreate')}</>}
                  </button>
                </form>
              </div>
            )}

            {/* Formulaire connexion */}
            {mode === 'login' && (
              <div className="space-y-5">
                <div>
                  <button onClick={resetForm}
                    className="text-[#6B7280] hover:text-[#111827] text-sm flex items-center gap-1 mb-4 transition-colors">
                    <ArrowLeft size={14} /> {t('common.back')}
                  </button>
                  <h1 className="text-[#111827] font-bold text-2xl mb-1">{t('auth.loginTitle')}</h1>
                  <p className="text-[#6B7280] text-sm">{t('auth.loginSubtitle')}</p>
                </div>

                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[#6B7280] text-xs font-semibold uppercase tracking-wide">{t('auth.labelEmail')}</label>
                    <div className="relative">
                      <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
                      <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                        placeholder={t('auth.phEmail')} className={inputClass} />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[#6B7280] text-xs font-semibold uppercase tracking-wide">{t('auth.labelPassword')}</label>
                    <div className="relative">
                      <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
                      <input
                        type={showPwd ? 'text' : 'password'}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder={t('auth.phPassword')}
                        className="w-full pl-9 pr-10 py-2.5 border border-[#E5E0D8] rounded-xl bg-white text-[#111827] placeholder-[#9CA3AF] text-sm outline-none focus:border-[#F25C19] focus:ring-1 focus:ring-[#F25C19] transition-colors"
                      />
                      <button type="button" onClick={() => setShowPwd(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#6B7280]">
                        {showPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div className="bg-[#fdecec] border border-[#b91c1c]/20 rounded-xl px-4 py-3 text-[#b91c1c] text-sm">
                      {error}
                    </div>
                  )}

                  <button type="submit" disabled={loading}
                    className="w-full py-3 bg-[#F25C19] hover:bg-[#D84A10] disabled:opacity-50 text-white font-semibold rounded-xl transition-colors shadow-[0_4px_12px_rgba(242,92,25,0.25)] flex items-center justify-center gap-2">
                    {loading ? '…' : <><LogIn size={16} /> {t('auth.submitLogin')}</>}
                  </button>
                </form>
              </div>
            )}

          </div>
        </div>
      </main>

      <footer className="text-center py-4 border-t border-[#E5E0D8] text-[#9CA3AF] text-sm bg-white">
        {t('common.footer')}
      </footer>
    </div>
  )
}
