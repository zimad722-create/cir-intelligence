import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Lock, Eye, EyeOff, CheckCircle, ArrowLeft, ShieldCheck } from 'lucide-react'
import {
  isConsultantPasswordSet,
  setConsultantPassword,
  verifyConsultantPassword,
  setConsultantLoggedIn,
  validatePasswordStrength,
} from '../store'
import { useI18n } from '../i18n/I18nContext'
import LangSwitch from '../components/LangSwitch'

export default function ConsultantLogin() {
  const navigate  = useNavigate()
  const { t }     = useI18n()

  const [isSetup, setIsSetup]       = useState(false) // true = première fois, créer le mdp
  const [password, setPassword]     = useState('')
  const [confirm, setConfirm]       = useState('')
  const [showPwd, setShowPwd]       = useState(false)
  const [showCfm, setShowCfm]       = useState(false)
  const [error, setError]           = useState('')
  const [loading, setLoading]       = useState(false)

  useEffect(() => {
    setIsSetup(!isConsultantPasswordSet())
  }, [])

  const pwdErrors = password ? validatePasswordStrength(password) : []
  const pwdStrong = pwdErrors.length === 0 && password.length > 0

  async function handleSetup(e) {
    e.preventDefault()
    setError('')
    const errors = validatePasswordStrength(password)
    if (errors.length > 0) { setError('Mot de passe insuffisant : ' + errors.join(', ') + '.'); return }
    if (password !== confirm) { setError('Les deux mots de passe ne correspondent pas.'); return }
    setLoading(true)
    await setConsultantPassword(password)
    setConsultantLoggedIn()
    setLoading(false)
    navigate('/consultant')
  }

  async function handleLogin(e) {
    e.preventDefault()
    setError('')
    if (!password) { setError('Entrez votre mot de passe.'); return }
    setLoading(true)
    const ok = await verifyConsultantPassword(password)
    setLoading(false)
    if (!ok) { setError('Mot de passe incorrect.'); return }
    setConsultantLoggedIn()
    navigate('/consultant')
  }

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

          {/* Panneau gauche */}
          <div className="hidden md:flex flex-col justify-center bg-gradient-to-br from-[#111827] to-[#F25C19] p-10 text-white">
            <span className="text-[#fed7aa] text-sm font-semibold uppercase tracking-widest mb-4">
              {isSetup ? 'Première connexion' : 'Espace Consultant'}
            </span>
            <h2 className="text-3xl font-bold leading-snug mb-4">
              {isSetup ? 'Créez votre mot de passe Leyton.' : 'Accès sécurisé consultant.'}
            </h2>
            <p className="text-[#fed7aa] text-sm leading-relaxed mb-8">
              {isSetup
                ? 'Ce mot de passe protège l\'accès à l\'espace consultant. Choisissez-le avec soin — il sera demandé à chaque connexion.'
                : 'L\'espace consultant donne accès à tous les dossiers clients, alertes et rapports de cohérence CIR.'}
            </p>
            <ul className="space-y-3">
              {[
                'Accès à tous les dossiers clients',
                'Vérification des règles de cohérence',
                'Génération des rapports PDF',
              ].map(p => (
                <li key={p} className="flex items-center gap-2 text-sm text-[#fef3c7]">
                  <CheckCircle size={14} className="text-white shrink-0" />
                  {p}
                </li>
              ))}
            </ul>
          </div>

          {/* Panneau droit */}
          <div className="flex flex-col justify-center p-10">

            {/* Icône */}
            <div className="w-14 h-14 rounded-2xl bg-[#F25C19]/10 flex items-center justify-center mb-6">
              <ShieldCheck size={28} className="text-[#F25C19]" />
            </div>

            {/* ── Mode SETUP (première connexion) ── */}
            {isSetup && (
              <div className="space-y-5">
                <div>
                  <h1 className="text-[#111827] font-bold text-2xl mb-1">Créer le mot de passe</h1>
                  <p className="text-[#6B7280] text-sm">
                    Première connexion — définissez le mot de passe de l'espace consultant Leyton.
                  </p>
                </div>

                <form onSubmit={handleSetup} className="space-y-4">

                  {/* Mot de passe */}
                  <div className="space-y-1.5">
                    <label className="text-[#6B7280] text-xs font-semibold uppercase tracking-wide">Mot de passe</label>
                    <div className="relative">
                      <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
                      <input
                        type={showPwd ? 'text' : 'password'}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="Choisir un mot de passe fort…"
                        className="w-full pl-9 pr-10 py-2.5 border border-[#E5E0D8] rounded-xl bg-white text-[#111827] placeholder-[#9CA3AF] text-sm outline-none focus:border-[#F25C19] focus:ring-1 focus:ring-[#F25C19] transition-colors"
                      />
                      <button type="button" onClick={() => setShowPwd(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#6B7280]">
                        {showPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                    {/* Indicateur force */}
                    {password.length > 0 && (
                      <div className="space-y-1 mt-1">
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
                        {pwdErrors.length > 0
                          ? <p className="text-[#b45309] text-xs">Requis : {pwdErrors.join(' · ')}</p>
                          : <p className="text-[#15803d] text-xs flex items-center gap-1"><CheckCircle size={11} /> Mot de passe fort</p>
                        }
                      </div>
                    )}
                  </div>

                  {/* Confirmation */}
                  <div className="space-y-1.5">
                    <label className="text-[#6B7280] text-xs font-semibold uppercase tracking-wide">Confirmer le mot de passe</label>
                    <div className="relative">
                      <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
                      <input
                        type={showCfm ? 'text' : 'password'}
                        value={confirm}
                        onChange={e => setConfirm(e.target.value)}
                        placeholder="Répéter le mot de passe…"
                        className="w-full pl-9 pr-10 py-2.5 border border-[#E5E0D8] rounded-xl bg-white text-[#111827] placeholder-[#9CA3AF] text-sm outline-none focus:border-[#F25C19] focus:ring-1 focus:ring-[#F25C19] transition-colors"
                      />
                      <button type="button" onClick={() => setShowCfm(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#6B7280]">
                        {showCfm ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                    {confirm.length > 0 && password !== confirm && (
                      <p className="text-[#b91c1c] text-xs">Les mots de passe ne correspondent pas.</p>
                    )}
                    {confirm.length > 0 && password === confirm && pwdStrong && (
                      <p className="text-[#15803d] text-xs flex items-center gap-1"><CheckCircle size={11} /> Correspondance confirmée</p>
                    )}
                  </div>

                  {error && (
                    <div className="bg-[#fdecec] border border-[#b91c1c]/20 rounded-xl px-4 py-3 text-[#b91c1c] text-sm">{error}</div>
                  )}

                  <button type="submit" disabled={loading || !pwdStrong || password !== confirm}
                    className="w-full py-3 bg-[#F25C19] hover:bg-[#D84A10] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-colors flex items-center justify-center gap-2">
                    {loading ? '…' : <><ShieldCheck size={16} /> Créer et accéder</>}
                  </button>
                </form>
              </div>
            )}

            {/* ── Mode LOGIN (connexions suivantes) ── */}
            {!isSetup && (
              <div className="space-y-5">
                <div>
                  <h1 className="text-[#111827] font-bold text-2xl mb-1">Espace Consultant</h1>
                  <p className="text-[#6B7280] text-sm">Entrez le mot de passe Leyton pour accéder.</p>
                </div>

                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[#6B7280] text-xs font-semibold uppercase tracking-wide">Mot de passe consultant</label>
                    <div className="relative">
                      <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
                      <input
                        type={showPwd ? 'text' : 'password'}
                        value={password}
                        onChange={e => { setPassword(e.target.value); setError('') }}
                        placeholder="Mot de passe Leyton…"
                        className="w-full pl-9 pr-10 py-2.5 border border-[#E5E0D8] rounded-xl bg-white text-[#111827] placeholder-[#9CA3AF] text-sm outline-none focus:border-[#F25C19] focus:ring-1 focus:ring-[#F25C19] transition-colors"
                      />
                      <button type="button" onClick={() => setShowPwd(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#6B7280]">
                        {showPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div className="bg-[#fdecec] border border-[#b91c1c]/20 rounded-xl px-4 py-3 text-[#b91c1c] text-sm">{error}</div>
                  )}

                  <button type="submit" disabled={loading || !password}
                    className="w-full py-3 bg-[#F25C19] hover:bg-[#D84A10] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-colors flex items-center justify-center gap-2">
                    {loading ? '…' : <><ShieldCheck size={16} /> Accéder à l'espace consultant</>}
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
