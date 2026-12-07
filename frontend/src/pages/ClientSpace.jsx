import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft, Upload, FileText, CheckCircle,
  Clock, Send, Mic, Bell, AlertCircle, X, Loader2, LogOut, Image, MicOff,
  Layers, ChevronDown, ChevronUp,
} from 'lucide-react'
import {
  getCurrentClient,
  clearCurrentClient,
  updateClientStep,
  getFicheContexte,
  saveFicheContexte,
  getChatHistory,
  saveChatHistory,
  getDocuments,
  saveDocuments,
  getMessages,
  markMessageRead,
  getRequiredDocs,
  addMessage,
  saveJumeau,
  saveAlertes,
  getProfil,
} from '../store'
import { chatWithCopilot, extractFiche, extractDocumentsList } from '../services/groq'
import { extractText, analyzeDocument } from '../services/fileAnalyzer'
import { buildTwin, checkRules } from '../services/twinBuilder'
import { getCustomQuestions } from '../store'
import { useI18n } from '../i18n/I18nContext'
import LangSwitch from '../components/LangSwitch'
import { useVoice } from '../services/useVoice'

// ── Vagues documentaires ─────────────────────────────────────────────────────

const VAGUES_DEFAULT = {
  'tech-logiciel': [
    {
      id: 1,
      label: 'Vague 1 — Projet & Période',
      desc: 'Établit le périmètre R&D et la période de référence.',
      color: 'bg-[#FFF3ED] border-[#F25C19]/30 text-[#F25C19]',
      dot: 'bg-[#F25C19]',
      docs: ['Fiche projet R&D', 'Spécifications techniques', 'Note de méthode / Architecture logicielle', 'Rapport technique'],
    },
    {
      id: 2,
      label: 'Vague 2 — Personnel & Temps',
      desc: 'Justifie le temps passé par chaque membre de l\'équipe sur le projet.',
      color: 'bg-[#fffbeb] border-[#b45309]/30 text-[#b45309]',
      dot: 'bg-[#b45309]',
      docs: ['Fiche personnel (un par développeur / ingénieur)', 'Bulletins de paie (un par personne et par mois)', 'Relevés de temps (un par personne et par mois)'],
    },
    {
      id: 3,
      label: 'Vague 3 — Prestataires & Dépenses',
      desc: 'Justifie les dépenses externalisées liées au projet.',
      color: 'bg-[#f0fdf4] border-[#15803d]/30 text-[#15803d]',
      dot: 'bg-[#15803d]',
      docs: ['Contrat de sous-traitance (si applicable)', 'Factures correspondantes', 'Budget R&D détaillé'],
    },
  ],
  'industrie-procedes': [
    {
      id: 1,
      label: 'Vague 1 — Projet & Période',
      desc: 'Établit le périmètre R&D et la période de référence.',
      color: 'bg-[#FFF3ED] border-[#F25C19]/30 text-[#F25C19]',
      dot: 'bg-[#F25C19]',
      docs: ['Fiche projet R&D', 'Plans techniques / Cahiers de laboratoire', 'Note de méthode expérimentale', 'Rapport technique'],
    },
    {
      id: 2,
      label: 'Vague 2 — Personnel & Temps',
      desc: 'Justifie le temps passé par chaque membre de l\'équipe sur le projet.',
      color: 'bg-[#fffbeb] border-[#b45309]/30 text-[#b45309]',
      dot: 'bg-[#b45309]',
      docs: ['Fiche personnel (un par ingénieur / technicien)', 'Bulletins de paie (un par personne et par mois)', 'Relevés de temps (un par personne et par mois)'],
    },
    {
      id: 3,
      label: 'Vague 3 — Prestataires & Dépenses',
      desc: 'Justifie les dépenses externalisées liées au projet.',
      color: 'bg-[#f0fdf4] border-[#15803d]/30 text-[#15803d]',
      dot: 'bg-[#15803d]',
      docs: ['Contrat de sous-traitance (si applicable)', 'Factures correspondantes', 'Budget R&D détaillé', 'Justificatifs d\'achat de matériaux / équipements'],
    },
  ],
  'biotech-medtech': [
    {
      id: 1,
      label: 'Vague 1 — Projet & Période',
      desc: 'Établit le périmètre R&D et la période de référence.',
      color: 'bg-[#FFF3ED] border-[#F25C19]/30 text-[#F25C19]',
      dot: 'bg-[#F25C19]',
      docs: ['Fiche projet R&D', 'Protocoles d\'essais / études précliniques ou cliniques', 'Publications scientifiques associées', 'Rapport technique'],
    },
    {
      id: 2,
      label: 'Vague 2 — Personnel & Temps',
      desc: 'Justifie le temps passé par chaque membre de l\'équipe sur le projet.',
      color: 'bg-[#fffbeb] border-[#b45309]/30 text-[#b45309]',
      dot: 'bg-[#b45309]',
      docs: ['Fiche personnel (un par chercheur / technicien)', 'Bulletins de paie (un par personne et par mois)', 'Relevés de temps (un par personne et par mois)'],
    },
    {
      id: 3,
      label: 'Vague 3 — Prestataires & Dépenses',
      desc: 'Justifie les dépenses externalisées liées au projet.',
      color: 'bg-[#f0fdf4] border-[#15803d]/30 text-[#15803d]',
      dot: 'bg-[#15803d]',
      docs: ['Contrat de sous-traitance / CRO (si applicable)', 'Factures correspondantes', 'Budget R&D détaillé', 'Justificatif de brevet (si applicable)'],
    },
  ],
  'ingenierie-conseil': [
    {
      id: 1,
      label: 'Vague 1 — Projet & Période',
      desc: 'Établit le périmètre R&D et la période de référence.',
      color: 'bg-[#FFF3ED] border-[#F25C19]/30 text-[#F25C19]',
      dot: 'bg-[#F25C19]',
      docs: ['Fiche projet R&D', 'Rapports d\'étude / simulations', 'Note de méthode / cahier des charges technique', 'Rapport technique'],
    },
    {
      id: 2,
      label: 'Vague 2 — Personnel & Temps',
      desc: 'Justifie le temps passé par chaque membre de l\'équipe sur le projet.',
      color: 'bg-[#fffbeb] border-[#b45309]/30 text-[#b45309]',
      dot: 'bg-[#b45309]',
      docs: ['Fiche personnel (un par ingénieur / consultant)', 'Bulletins de paie (un par personne et par mois)', 'Relevés de temps (un par personne et par mois)'],
    },
    {
      id: 3,
      label: 'Vague 3 — Prestataires & Dépenses',
      desc: 'Justifie les dépenses externalisées liées au projet.',
      color: 'bg-[#f0fdf4] border-[#15803d]/30 text-[#15803d]',
      dot: 'bg-[#15803d]',
      docs: ['Contrat de sous-traitance (si applicable)', 'Factures correspondantes', 'Budget R&D détaillé'],
    },
  ],
}

// Vagues génériques (si pas de profil ou secteur "autre")
const VAGUES_GENERIQUE = [
  {
    id: 1,
    label: 'Vague 1 — Projet & Période',
    desc: 'Établit le périmètre R&D et la période de référence.',
    color: 'bg-[#FFF3ED] border-[#F25C19]/30 text-[#F25C19]',
    dot: 'bg-[#F25C19]',
    docs: ['Fiche projet R&D', 'Note de méthode', 'Rapport technique'],
  },
  {
    id: 2,
    label: 'Vague 2 — Personnel & Temps',
    desc: 'Justifie le temps passé par chaque membre de l\'équipe sur le projet.',
    color: 'bg-[#fffbeb] border-[#b45309]/30 text-[#b45309]',
    dot: 'bg-[#b45309]',
    docs: ['Fiche personnel (un par collaborateur)', 'Bulletins de paie (un par personne et par mois)', 'Relevés de temps (un par personne et par mois)'],
  },
  {
    id: 3,
    label: 'Vague 3 — Prestataires & Dépenses',
    desc: 'Justifie les dépenses externalisées liées au projet.',
    color: 'bg-[#f0fdf4] border-[#15803d]/30 text-[#15803d]',
    dot: 'bg-[#15803d]',
    docs: ['Contrat de sous-traitance (si applicable)', 'Factures correspondantes', 'Budget R&D détaillé'],
  },
]

// Construit les vagues à partir de la liste docsRequis générée par le copilote
function buildVaguesFromCopilote(docsRequis) {
  if (!docsRequis || docsRequis.length === 0) return null
  const v1 = [], v2 = [], v3 = []
  docsRequis.forEach(doc => {
    const d = doc.toLowerCase()
    if (d.includes('fiche projet') || d.includes('rapport technique') || d.includes('note de méthode') || d.includes('spécification') || d.includes('protocole'))
      v1.push(doc)
    else if (d.includes('personnel') || d.includes('bulletin') || d.includes('paie') || d.includes('relevé') || d.includes('temps') || d.includes('fiche'))
      v2.push(doc)
    else
      v3.push(doc)
  })
  return [
    { id: 1, label: 'Vague 1 — Projet & Période', desc: 'Périmètre R&D et période de référence.', color: 'bg-[#FFF3ED] border-[#F25C19]/30 text-[#F25C19]', dot: 'bg-[#F25C19]', docs: v1.length > 0 ? v1 : ['Fiche projet R&D', 'Rapport technique'] },
    { id: 2, label: 'Vague 2 — Personnel & Temps', desc: 'Justificatifs du temps passé par l\'équipe.', color: 'bg-[#fffbeb] border-[#b45309]/30 text-[#b45309]', dot: 'bg-[#b45309]', docs: v2.length > 0 ? v2 : ['Fiche personnel', 'Bulletins de paie', 'Relevés de temps'] },
    { id: 3, label: 'Vague 3 — Prestataires & Dépenses', desc: 'Dépenses externalisées liées au projet.', color: 'bg-[#f0fdf4] border-[#15803d]/30 text-[#15803d]', dot: 'bg-[#15803d]', docs: v3.length > 0 ? v3 : ['Contrat', 'Factures', 'Budget R&D'] },
  ]
}

export default function ClientSpace() {
  const navigate = useNavigate()
  const { t, lang } = useI18n()

  const STEPS = [t('step.copilot'), t('step.deposit'), t('step.tracking')]

  // ── Voice state ───────────────────────────────────────────
  const [voiceOn, setVoiceOn]   = useState(true)
  const [liveText, setLiveText] = useState('')

  const { isListening, isSpeaking, supported: voiceSupported, startListening, stopListening, speak, cancelSpeech } = useVoice({
    lang,
    onTranscript: (text) => {
      // Reset propre : vider le live text et l'input, puis envoyer directement
      setLiveText('')
      setInput('')
      // Envoyer immédiatement le texte transcrit (pas de closure sur `input`)
      sendVoiceMessage(text)
    },
    onLiveText: (text) => {
      setLiveText(text)
      setInput(text)
    },
    onEmpty: () => {
      setLiveText('')
      setInput('')
    },
    onError: (code) => {
      setLiveText('')
      setInput('')
      const key = `copilot.voiceErr.${code}`
      const msg = t(key) !== key ? t(key) : t('copilot.voiceErr.default')
      setMessages(prev => [...prev, { role: 'assistant', text: msg }])
    },
  })

  // ── Auth guard ────────────────────────────────────────────
  const [client, setClient] = useState(null)
  const [clientId, setClientId] = useState(null)

  useEffect(() => {
    const c = getCurrentClient()
    if (!c) {
      navigate('/auth')
      return
    }
    setClient(c)
    setClientId(c.id)
    setCurrentStep(c.step ?? 0)

    // Load persisted chat history
    const history = getChatHistory(c.id)
    if (history && history.length > 0) {
      setMessages(history)
    }

    // Load persisted documents
    const docs = getDocuments(c.id)
    if (docs && docs.length > 0) {
      setFiles(docs)
    }

    // Load fiche
    const fiche = getFicheContexte(c.id)
    if (fiche) setFicheConfirmee(fiche)

    // Load profil onboarding pour vagues par défaut
    const profil = getProfil(c.id)
    if (profil?.companyType && VAGUES_DEFAULT[profil.companyType]) {
      // Les vagues seront remplacées par celles du copilote si disponibles
      // Ici on ne les stocke pas en state, elles sont calculées à la volée dans le render
    }

    // Load docs requis (liés à ce client uniquement)
    try {
      const stored = localStorage.getItem(`cir_docs_requis_${c.id}`)
      if (stored) setDocsRequis(JSON.parse(stored))
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Step ─────────────────────────────────────────────────
  const [currentStep, setCurrentStep] = useState(0)

  // ── Chat copilote ─────────────────────────────────────────
  const initMsg = {
    role: 'assistant',
    text: `Bonjour${client ? ' ' + client.prenom : ''} ! Je suis votre copilote CIR. Pour commencer, pouvez-vous me donner le nom de votre projet de R&D et l'année concernée ?`,
  }
  const [messages, setMessages] = useState([initMsg])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [ficheEnAttente, setFicheEnAttente] = useState(null)
  const [ficheConfirmee, setFicheConfirmee] = useState(null)
  const [docsRequis, setDocsRequis]         = useState(null)
  const [vaguesOpen, setVaguesOpen]         = useState({ 1: true, 2: false, 3: false })
  const messagesEndRef = useRef()

  // Update greeting once client is loaded (only if history is empty)
  useEffect(() => {
    if (!client) return
    setMessages(prev => {
      if (prev.length === 1 && prev[0].role === 'assistant' && prev[0].text.startsWith('Bonjour')) {
        return [{
          role: 'assistant',
          text: `Bonjour ${client.prenom} ! Je suis votre copilote CIR. Pour commencer, pouvez-vous me donner le nom de votre projet de R&D et l'année concernée ?`,
        }]
      }
      return prev
    })
  }, [client])

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // ── Files ────────────────────────────────────────────────
  const [files, setFiles] = useState([])
  const [dragging, setDragging] = useState(false)
  const fileInputRef = useRef()

  // ── Notifications ─────────────────────────────────────────
  const [consultantMsgs, setConsultantMsgs] = useState([])
  const [requiredDocs, setRequiredDocs] = useState([])
  const [showNotifs, setShowNotifs] = useState(false)

  useEffect(() => {
    if (!clientId) return
    function refresh() {
      setConsultantMsgs(getMessages(clientId))
      setRequiredDocs(getRequiredDocs(clientId))
    }
    refresh()
    const interval = setInterval(refresh, 2000)
    return () => clearInterval(interval)
  }, [clientId])

  const unreadCount = consultantMsgs.filter(m => !m.read).length

  function dismissNotif(id) {
    markMessageRead(clientId, id)
    setConsultantMsgs(getMessages(clientId))
  }

  // ── Logout ────────────────────────────────────────────────
  function handleLogout() {
    clearCurrentClient()
    navigate('/')
  }

  // ── Stepper click ─────────────────────────────────────────
  function handleStepClick(i) {
    if (!client) return
    // Only allow navigation to already-reached steps
    const maxStep = client.step ?? currentStep
    if (i <= maxStep) setCurrentStep(i)
  }

  // ── Copilote — send to Groq ───────────────────────────────
  async function sendMessage() {
    if (!input.trim() || loading || !clientId) return
    await _send(input.trim())
  }

  async function sendVoiceMessage(text) {
    if (!text?.trim() || loading || !clientId) return
    await _send(text.trim())
  }

  async function _send(userText) {
    setInput('')

    const newMessages = [...messages, { role: 'user', text: userText }]
    setMessages(newMessages)
    saveChatHistory(clientId, newMessages)
    setLoading(true)

    try {
      const history = newMessages.map(m => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.text,
      }))

      const customQuestions = getCustomQuestions()
      const reply = await chatWithCopilot(history, customQuestions)

      if (reply.includes('FICHE_CONFIRMÉE')) {
        saveFicheContexte(clientId, ficheEnAttente)
        setFicheConfirmee(ficheEnAttente)

        // Extraire la liste des documents requis générée par le copilote
        const docs = extractDocumentsList(reply)
        if (docs && clientId) {
          setDocsRequis(docs)
          localStorage.setItem(`cir_docs_requis_${clientId}`, JSON.stringify(docs))
        }

        const confirmMsg = {
          role: 'assistant',
          text: reply.replace('FICHE_CONFIRMÉE', '').trim(),
        }
        const updated = [...newMessages, confirmMsg]
        setMessages(updated)
        saveChatHistory(clientId, updated)
        updateClientStep(clientId, 1)
        setClient(prev => prev ? { ...prev, step: 1 } : prev)
        setTimeout(() => setCurrentStep(1), 3000)
      } else {
        const fiche = extractFiche(reply)
        if (fiche) setFicheEnAttente(fiche)

        const updated = [...newMessages, { role: 'assistant', text: reply }]
        setMessages(updated)
        saveChatHistory(clientId, updated)
        // Lecture vocale si activée
        if (voiceOn) speak(reply)
      }
    } catch (err) {
      const errMsg = {
        role: 'assistant',
        text: `⚠️ Erreur de connexion au copilote. Vérifiez votre connexion et réessayez. (${err.message})`,
      }
      const updated = [...newMessages, errMsg]
      setMessages(updated)
      saveChatHistory(clientId, updated)
    } finally {
      setLoading(false)
    }
  }

  // ── Drop Zone ─────────────────────────────────────────────
  const [analyzing, setAnalyzing] = useState(false)

  function handleFiles(incoming) {
    const mapped = Array.from(incoming).map(f => ({
      name: f.name,
      size: (f.size / 1024).toFixed(1) + ' Ko',
      status: 'reçu',
      type: null,
      fields: null,
      score: null,
      _file: f, // objet File réel, pour l'extraction
    }))
    const updated = [...files, ...mapped]
    setFiles(updated)
    // On sauvegarde sans _file (non sérialisable)
    if (clientId) saveDocuments(clientId, updated.map(({ _file, ...rest }) => rest))
  }

  function handleDrop(e) {
    e.preventDefault()
    setDragging(false)
    handleFiles(e.dataTransfer.files)
  }

  async function launchAnalysis() {
    if (!clientId || analyzing) return
    setAnalyzing(true)

    // Traitement séquentiel fichier par fichier
    let current = [...files]

    for (let i = 0; i < current.length; i++) {
      const f = current[i]
      if (f.status === 'analysé') continue // déjà traité

      // 1. Passage en "en traitement"
      current = current.map((x, idx) =>
        idx === i ? { ...x, status: 'en traitement' } : x
      )
      setFiles([...current])

      // 2. Extraction du texte
      const text = f._file ? await extractText(f._file) : null

      // 3. Analyse via Flask (local) ou Groq (fallback)
      const result = await analyzeDocument(text, f.name, f._file)

      // 4. Mise à jour du fichier avec les résultats
      current = current.map((x, idx) =>
        idx === i ? {
          ...x,
          status:        'analysé',
          type:          result.type,
          fields:        result.fields,
          fields_summary: result.fields_summary,
          entites:       result.entites || {},
          score:         result.score,
          anomalie:      result.anomalie,
          manualReview:  result.manualReview || false,
        } : x
      )
      setFiles([...current])

      // 5. Notifications client selon le motif d'échec
      const ext = f.name.split('.').pop().toLowerCase()
      const isImage = ['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)
      const isExtractionFailed = !isImage &&
        (result.fields === 'Extraction échouée' || result.fields_summary === 'Extraction échouée')

      if (isImage && clientId) {
        addMessage(clientId, {
          from: 'system',
          type: 'doc_unreadable',
          docType: f.name,
          note: 'Ce fichier image ne peut pas être lu automatiquement. Veuillez redéposer ce document en format PDF texte ou Word afin que son contenu soit analysé.',
        })
      } else if (isExtractionFailed && clientId) {
        addMessage(clientId, {
          from: 'system',
          type: 'doc_unreadable',
          docType: f.name,
          note: 'Le contenu de ce fichier n\'a pas pu être extrait (fichier corrompu, protégé ou non lisible). Veuillez vérifier et redéposer ce document dans un format accessible.',
        })
      }
    }

    // Sauvegarde finale sans _file
    const toSave = current.map(({ _file, ...rest }) => rest)
    saveDocuments(clientId, toSave)
    updateClientStep(clientId, 2)
    setClient(prev => prev ? { ...prev, step: 2 } : prev)
    setAnalyzing(false)
    setCurrentStep(2)

    // Déclenchement automatique du jumeau documentaire après 5 secondes
    setTimeout(() => {
      const fiche = getFicheContexte(clientId)
      const jumeau = buildTwin(toSave, fiche)
      const alertes = checkRules(toSave, jumeau, fiche)
      saveJumeau(clientId, jumeau)
      saveAlertes(clientId, alertes)
    }, 5000)
  }

  // ── Render ────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#F6F3EE] flex flex-col">

      {/* Header */}
      <header className="flex items-center gap-4 px-8 py-5 bg-white border-b border-[#E5E0D8] shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
        <button onClick={() => navigate('/')} className="text-[#6B7280] hover:text-[#111827] transition-colors">
          <ArrowLeft size={20} />
        </button>
        <div className="flex-1">
          <h1 className="text-[#111827] font-bold text-lg flex items-center gap-2">
            <span className="text-[#F25C19] font-black text-xl tracking-widest">LEYTON</span>
            <span className="text-[#E5E0D8]">|</span>
            <span className="text-[#111827] font-semibold">CIR Intelligence</span>
            {client && (
              <span className="text-[#6B7280] font-normal ml-1 text-base">
                — {client.prenom} {client.nom}
              </span>
            )}
          </h1>
          <p className="text-[#6B7280] text-sm">{t('client.area')}</p>
        </div>

        {/* Bell */}
        <div className="relative">
          <button
            onClick={() => setShowNotifs(v => !v)}
            className="relative p-2.5 bg-[#EDE8DC] hover:bg-[#E0D8C7] border border-[#E5E0D8] rounded-xl text-[#6B7280] hover:text-[#111827] transition-colors"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-[#b91c1c] rounded-full text-white text-[10px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Notifications panel */}
          {showNotifs && (
            <div className="absolute right-0 top-12 w-96 bg-white border border-[#E5E0D8] rounded-2xl shadow-2xl z-50 overflow-hidden">
              <div className="px-5 py-3 border-b border-[#E5E0D8] flex items-center justify-between">
                <span className="text-[#111827] font-semibold text-sm">{t('client.notifs')}</span>
                <button onClick={() => setShowNotifs(false)} className="text-[#6B7280] hover:text-[#111827]">
                  <X size={16} />
                </button>
              </div>
              {consultantMsgs.length === 0 ? (
                <div className="px-5 py-6 text-center text-[#6B7280] text-sm">{t('client.noNotifs')}</div>
              ) : (
                <div className="divide-y divide-[#E5E0D8] max-h-80 overflow-y-auto">
                  {consultantMsgs.map(m => (
                    <div key={m.id} className={`px-5 py-4 ${!m.read ? 'bg-[#FFF7F3]' : ''}`}>
                      <div className="flex items-start gap-3">
                        <AlertCircle size={15} className={`mt-0.5 shrink-0 ${m.type === 'doc_unreadable' ? 'text-[#b91c1c]' : 'text-[#F25C19]'}`} />
                        <div className="flex-1">
                          <p className="text-[#111827] text-sm leading-relaxed">
                            {m.type === 'doc_unreadable'
                              ? `⚠️ ${t('client.unreadMsg')}`
                              : t('client.requestDoc')}
                          </p>
                          <p className="text-[#111827] font-semibold text-sm mt-0.5">{m.docType}</p>
                          {m.note && <p className="text-[#6B7280] text-xs mt-1 italic">{m.note}</p>}
                          <p className="text-[#9CA3AF] text-xs mt-2">{m.date}</p>
                        </div>
                        {!m.read && (
                          <button
                            onClick={() => dismissNotif(m.id)}
                            className="text-[#9CA3AF] hover:text-[#6B7280] transition-colors shrink-0"
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Logout */}
        <LangSwitch />
        <button
          onClick={handleLogout}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#EDE8DC] hover:bg-[#E0D8C7] text-[#111827] font-semibold rounded-xl text-sm transition-colors"
        >
          <LogOut size={15} />
          {t('common.logout')}
        </button>
      </header>

      {/* Unread alert banner */}
      {unreadCount > 0 && (
        <div className="mx-8 mt-4 bg-[#FFF7F3] border border-[#F25C19]/30 rounded-xl px-5 py-3 flex items-center gap-3">
          <Bell size={16} className="text-[#F25C19] shrink-0" />
          <p className="text-[#111827] text-sm flex-1">
            <span className="text-[#F25C19] font-semibold">
              {consultantMsgs.filter(m => !m.read && m.type === 'doc_unreadable').length > 0
                ? `${consultantMsgs.filter(m => !m.read && m.type === 'doc_unreadable').length} ${t('client.alertFiles')}`
                : `${t('client.alertReqs')} ${unreadCount} ${unreadCount > 1 ? t('client.alertReqs3') : t('client.alertReqs2')}`}
            </span>{' '}
            {t('client.bellHint')}
          </p>
          <button onClick={() => setShowNotifs(true)} className="text-[#F25C19] text-sm font-medium hover:underline shrink-0">
            {t('client.seeArrow')}
          </button>
        </div>
      )}

      {/* Required docs banner (step 1) */}
      {requiredDocs.length > 0 && currentStep === 1 && (
        <div className="mx-8 mt-4 bg-[#fffbeb] border border-[#b45309]/20 rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-[#b45309]/10 flex items-center gap-2">
            <AlertCircle size={15} className="text-[#b45309]" />
            <span className="text-[#b45309] font-semibold text-sm">{t('deposit.reqTitle')}</span>
          </div>
          <div className="divide-y divide-[#b45309]/10">
            {requiredDocs.map(d => (
              <div key={d.id} className="flex items-start gap-3 px-5 py-3">
                <FileText size={14} className="text-[#b45309] mt-0.5 shrink-0" />
                <div>
                  <p className="text-[#111827] text-sm font-medium">{d.type}</p>
                  {d.note && <p className="text-[#6B7280] text-xs mt-0.5">{d.note}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stepper */}
      <div className="flex items-center justify-center gap-0 px-8 py-6">
        {STEPS.map((step, i) => {
          const maxReached = client?.step ?? currentStep
          const clickable = i <= maxReached
          return (
            <div key={i} className="flex items-center">
              <button
                onClick={() => handleStepClick(i)}
                disabled={!clickable}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${clickable ? 'cursor-pointer' : 'cursor-default'}`}
              >
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold transition-all
                  ${i === currentStep
                    ? 'bg-[#F25C19] text-white'
                    : i < currentStep
                      ? 'bg-[#F25C19]/20 text-[#F25C19]'
                      : 'bg-[#EDE8DC] text-[#6B7280]'}`}>
                  {i < currentStep ? <CheckCircle size={16} /> : i + 1}
                </div>
                <span className={`text-sm font-medium ${i === currentStep ? 'text-[#111827]' : 'text-[#6B7280]'}`}>
                  {step}
                </span>
              </button>
              {i < STEPS.length - 1 && (
                <div className={`w-16 h-px mx-1 ${i < currentStep ? 'bg-[#F25C19]/40' : 'bg-[#E5E0D8]'}`} />
              )}
            </div>
          )
        })}
      </div>

      {/* Content */}
      <main className="flex-1 px-8 pb-8 max-w-3xl mx-auto w-full">

        {/* ══ STEP 0 — Copilote ══ */}
        {currentStep === 0 && (
          <div className="flex flex-col gap-3">

            {/* ── Pill d'état ── */}
            <div className="flex items-center justify-between">
              <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-sm font-semibold transition-all
                ${isListening
                  ? 'bg-[#fdecec] text-[#b91c1c]'
                  : loading
                    ? 'bg-[#fffbeb] text-[#b45309]'
                    : isSpeaking
                      ? 'bg-[#FFF3ED] text-[#F25C19]'
                      : 'bg-[#EDE8DC] text-[#6B7280]'}`}>
                <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 transition-all
                  ${isListening
                    ? 'bg-[#b91c1c] animate-pulse'
                    : loading
                      ? 'bg-[#b45309] animate-pulse'
                      : isSpeaking
                        ? 'bg-[#F25C19] animate-pulse'
                        : 'bg-[#9CA3AF]'}`}
                />
                {isListening
                  ? t('copilot.state.listen')
                  : loading
                    ? t('copilot.state.busy')
                    : isSpeaking
                      ? t('copilot.state.speak')
                      : t('copilot.state.ready')}
              </div>

              {/* Toggle lecture vocale */}
              <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-[#6B7280]">
                <span>{t('copilot.voiceOn')}</span>
                <button
                  type="button"
                  onClick={() => { setVoiceOn(v => !v); if (voiceOn) cancelSpeech() }}
                  className={`relative w-9 h-5 rounded-full transition-colors ${voiceOn ? 'bg-[#F25C19]' : 'bg-[#E5E0D8]'}`}
                >
                  <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${voiceOn ? 'left-4' : 'left-0.5'}`} />
                </button>
              </label>
            </div>

            {/* Confirmed fiche */}
            {ficheConfirmee && (
              <div className="bg-[#f0fdf4] border border-[#15803d]/20 rounded-xl px-4 py-3">
                <div className="flex items-center gap-2 mb-2">
                  <CheckCircle size={14} className="text-[#15803d]" />
                  <span className="text-[#15803d] text-xs font-semibold uppercase tracking-wide">{t('copilot.ficheTitle')}</span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                  {Object.entries(ficheConfirmee)
                    .filter(([k]) => k !== '_confirmedAt')
                    .map(([k, v]) => (
                      <div key={k} className="flex gap-2 text-xs">
                        <span className="text-[#6B7280] shrink-0">{k} :</span>
                        <span className="text-[#111827]">{v}</span>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Chat */}
            <div className="bg-[#F6F3EE] border border-[#E5E0D8] rounded-xl p-3.5 h-72 overflow-y-auto flex flex-col gap-2.5">
              {messages.map((m, i) => (
                <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] px-3.5 py-2.5 rounded-xl text-sm leading-relaxed whitespace-pre-wrap
                    ${m.role === 'user'
                      ? 'bg-[#F25C19] text-white self-end'
                      : 'bg-white border border-[#E5E0D8] text-[#111827] self-start'}`}>
                    {m.text}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="bg-white border border-[#E5E0D8] rounded-xl px-3.5 py-2.5 flex items-center gap-2">
                    <Loader2 size={13} className="text-[#F25C19] animate-spin" />
                    <span className="text-[#6B7280] text-sm">{t('copilot.thinking')}</span>
                  </div>
                </div>
              )}

              {/* Texte live pendant la reconnaissance vocale */}
              {isListening && liveText && (
                <div className="flex justify-end">
                  <div className="max-w-[85%] px-3.5 py-2.5 rounded-xl text-sm bg-[#F25C19]/20 text-[#F25C19] italic border border-[#F25C19]/30">
                    {liveText}…
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            <div className="flex gap-2">
              <input
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && !loading && sendMessage()}
                disabled={loading || isListening}
                placeholder={isListening ? t('copilot.talkRelease') : loading ? t('copilot.phWaiting') : t('copilot.ph')}
                className="flex-1 border border-[#E5E0D8] rounded-xl bg-white text-[#111827] placeholder-[#9CA3AF] px-4 py-2.5 text-sm outline-none focus:border-[#F25C19] focus:ring-1 focus:ring-[#F25C19] disabled:opacity-50 transition-colors"
              />
              <button
                onClick={sendMessage}
                disabled={loading || isListening || !input.trim()}
                className="px-4 py-2.5 bg-[#F25C19] hover:bg-[#D84A10] rounded-xl text-white transition-colors shadow-[0_4px_12px_rgba(242,92,25,0.25)] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {loading ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
              </button>
            </div>

            {/* Boutons action */}
            <div className="flex gap-2">
              {/* Push-to-Talk */}
              <button
                type="button"
                onPointerDown={() => voiceSupported && startListening()}
                onPointerUp={() => voiceSupported && stopListening()}
                onPointerLeave={() => voiceSupported && stopListening()}
                onPointerCancel={() => voiceSupported && stopListening()}
                disabled={!voiceSupported || loading}
                title={voiceSupported ? t('copilot.talkHoldKey') : t('copilot.voiceNA')}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all border select-none
                  ${isListening
                    ? 'bg-[#F25C19] text-white border-[#F25C19] shadow-[0_0_0_3px_rgba(242,92,25,0.25)]'
                    : voiceSupported
                      ? 'bg-[#FFF3ED] text-[#F25C19] border-[#fed7aa] hover:bg-[#FFE8D6] active:bg-[#F25C19] active:text-white'
                      : 'bg-[#EDE8DC] text-[#9CA3AF] border-[#E5E0D8] cursor-not-allowed'}`}
              >
                {isListening
                  ? <><span className="w-2 h-2 rounded-full bg-white animate-pulse" />{t('copilot.talkRelease')}</>
                  : voiceSupported
                    ? <><Mic size={15} />{t('copilot.talkHold')}</>
                    : <><MicOff size={15} />{t('copilot.voiceNA')}</>
                }
              </button>

              {/* Passer l'étape */}
              <button
                onClick={() => {
                  cancelSpeech()
                  if (clientId) updateClientStep(clientId, Math.max(client?.step ?? 0, 1))
                  setClient(prev => prev ? { ...prev, step: Math.max(prev.step ?? 0, 1) } : prev)
                  setCurrentStep(1)
                }}
                className="px-4 py-2.5 border border-[#E5E0D8] text-[#6B7280] rounded-xl text-sm hover:text-[#111827] hover:border-[#F25C19]/40 transition-colors"
              >
                {t('copilot.skip')}
              </button>
            </div>

          </div>
        )}

        {/* ══ STEP 1 — Drop Zone ══ */}
        {currentStep === 1 && (
          <div className="space-y-6">

          {/* Vagues documentaires */}
            {(() => {
              const profil = clientId ? getProfil(clientId) : null
              const vagues = buildVaguesFromCopilote(docsRequis)
                || (profil?.companyType && VAGUES_DEFAULT[profil.companyType])
                || VAGUES_GENERIQUE

              // Noms de fichiers déjà déposés
              const fichiersDeposes = files.map(f => f.name.toLowerCase())

              return (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 mb-1">
                    <Layers size={16} className="text-[#F25C19]" />
                    <span className="text-[#111827] font-semibold text-sm">Documents à déposer — 3 vagues</span>
                    {docsRequis && (
                      <span className="ml-auto text-xs bg-[#F25C19]/10 text-[#F25C19] px-2 py-0.5 rounded-full font-medium">
                        Adapté à votre projet
                      </span>
                    )}
                  </div>

                  {vagues.map(vague => {
                    const isOpen = vaguesOpen[vague.id]
                    // Compter les docs de cette vague déjà déposés
                    const deposesCount = vague.docs.filter(doc =>
                      fichiersDeposes.some(f =>
                        doc.toLowerCase().split('(')[0].trim().split(/[\s/]/)[0].length > 3 &&
                        f.includes(doc.toLowerCase().split('(')[0].trim().split(/[\s/]/)[0])
                      )
                    ).length
                    const total = vague.docs.length
                    const complet = deposesCount >= Math.ceil(total * 0.5)

                    return (
                      <div key={vague.id} className={`border rounded-2xl overflow-hidden transition-all ${vague.color}`}>
                        {/* Header vague */}
                        <button
                          onClick={() => setVaguesOpen(prev => ({ ...prev, [vague.id]: !prev[vague.id] }))}
                          className="w-full flex items-center gap-3 px-5 py-3.5 text-left"
                        >
                          <span className={`w-6 h-6 rounded-full ${vague.dot} flex items-center justify-center text-white text-xs font-bold shrink-0`}>
                            {vague.id}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-sm">{vague.label}</p>
                            <p className="text-xs opacity-70 mt-0.5">{vague.desc}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-medium opacity-80">
                              {deposesCount}/{total}
                            </span>
                            {complet && deposesCount > 0 && (
                              <CheckCircle size={14} className="text-[#15803d]" />
                            )}
                            {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </div>
                        </button>

                        {/* Barre de progression */}
                        <div className="h-1 bg-black/5 mx-5 mb-1 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${vague.dot}`}
                            style={{ width: `${total > 0 ? Math.round((deposesCount / total) * 100) : 0}%` }}
                          />
                        </div>

                        {/* Liste des docs (accordéon) */}
                        {isOpen && (
                          <div className="px-5 pb-4 pt-2 space-y-2">
                            {vague.docs.map((doc, i) => {
                              const motCle = doc.toLowerCase().split('(')[0].trim().split(/[\s/]/)[0]
                              const depose = motCle.length > 3 && fichiersDeposes.some(f => f.includes(motCle))
                              return (
                                <div key={i} className="flex items-center gap-2.5">
                                  <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${depose ? 'border-[#15803d] bg-[#15803d]' : 'border-current bg-transparent opacity-50'}`}>
                                    {depose && <CheckCircle size={10} className="text-white" />}
                                  </div>
                                  <span className={`text-sm ${depose ? 'line-through opacity-50' : 'opacity-80'}`}>{doc}</span>
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )
                  })}
                  <p className="text-[#9CA3AF] text-xs px-1">{t('deposit.docsHint')}</p>
                </div>
              )
            })()}

            <div
              onDragOver={e => { e.preventDefault(); setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current.click()}
              className={`border-2 border-dashed rounded-2xl p-16 flex flex-col items-center gap-4 cursor-pointer transition-all
                ${dragging
                  ? 'border-[#F25C19] bg-[#FFF7F3]'
                  : 'border-[#E5E0D8] hover:border-[#F25C19]/50 hover:bg-white'}`}
            >
              <div className="w-16 h-16 rounded-2xl bg-[#F25C19]/10 flex items-center justify-center">
                <Upload size={28} className="text-[#F25C19]" />
              </div>
              <div className="text-center">
                <p className="text-[#111827] font-semibold text-lg">{t('deposit.dropTitle')}</p>
                <p className="text-[#6B7280] text-sm mt-1">{t('deposit.dropSub')}</p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                className="hidden"
                onChange={e => {
                  handleFiles(e.target.files)
                  e.target.value = '' // reset pour permettre de resélectionner les mêmes fichiers
                }}
              />
            </div>

            {files.length > 0 && (
              <div className="bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden shadow-[0_4px_20px_rgba(0,0,0,0.04)]">
                <div className="px-5 py-3 border-b border-[#E5E0D8]">
                  <span className="text-[#6B7280] text-sm font-medium">{t('deposit.filesTitle')} {files.length} {t('deposit.fileCount')}</span>
                </div>
                <div className="divide-y divide-[#E5E0D8]">
                  {files.map((f, i) => (
                    <div key={i} className="flex items-center gap-4 px-5 py-3">
                      {['png','jpg','jpeg','gif','webp'].includes(f.name.split('.').pop().toLowerCase())
                        ? <Image size={16} className="text-[#F25C19] shrink-0" />
                        : <FileText size={16} className="text-[#F25C19] shrink-0" />
                      }
                      <div className="flex-1 min-w-0">
                        <p className="text-[#111827] text-sm truncate">{f.name}</p>
                        {f.type && <p className="text-[#6B7280] text-xs mt-0.5">{f.type} · {f.fields}</p>}
                      </div>
                      <span className="text-[#9CA3AF] text-xs shrink-0">{f.size}</span>
                      {f.score != null && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className="w-12 h-1.5 bg-[#E5E0D8] rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${f.score >= 90 ? 'bg-[#15803d]' : f.score >= 70 ? 'bg-[#b45309]' : 'bg-[#b91c1c]'}`}
                              style={{ width: `${f.score}%` }} />
                          </div>
                          <span className="text-[#6B7280] text-xs">{f.score}%</span>
                        </div>
                      )}
                      <span className={`text-xs px-2 py-1 rounded-full font-medium shrink-0
                        ${f.status === 'analysé'
                          ? 'bg-[#f0fdf4] text-[#15803d]'
                          : f.status === 'en traitement'
                            ? 'bg-[#fffbeb] text-[#b45309]'
                            : 'bg-[#EDE8DC] text-[#6B7280]'}`}>
                        {f.status === 'en traitement'
                          ? <span className="flex items-center gap-1"><Loader2 size={10} className="animate-spin" /> {t('deposit.processing')}</span>
                          : f.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {files.length > 0 && (
              <button
                onClick={launchAnalysis}
                disabled={analyzing}
                className="w-full py-4 bg-[#F25C19] hover:bg-[#D84A10] text-white font-semibold rounded-xl transition-colors shadow-[0_4px_12px_rgba(242,92,25,0.25)] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {analyzing
                  ? <><Loader2 size={18} className="animate-spin" /> {t('deposit.analyzing')}</>
                  : t('deposit.launch')
                }
              </button>
            )}
          </div>
        )}

        {/* ══ STEP 2 — Suivi ══ */}
        {currentStep === 2 && (
          <div className="space-y-4">
            <div className="bg-[#f0fdf4] border border-[#15803d]/20 rounded-2xl px-6 py-5 flex items-center gap-4">
              <CheckCircle size={24} className="text-[#15803d] shrink-0" />
              <div>
                <p className="text-[#111827] font-semibold">{t('tracking.doneTitle')}</p>
                <p className="text-[#6B7280] text-sm">{files.length} {t('tracking.doneSub1')}</p>
              </div>
            </div>

            {files.length > 0 && (
              <div className="bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden shadow-[0_4px_20px_rgba(0,0,0,0.04)]">
                <div className="px-5 py-3 border-b border-[#E5E0D8]">
                  <span className="text-[#6B7280] text-sm font-medium">{t('tracking.docsTitle')}</span>
                </div>
                <div className="divide-y divide-[#E5E0D8]">
                  {files.map((f, i) => (
                    <div key={i} className="flex items-center gap-4 px-5 py-3">
                      <CheckCircle size={16} className="text-[#15803d] shrink-0" />
                      <span className="text-[#111827] text-sm flex-1 truncate">{f.name}</span>
                      <span className="text-xs px-2 py-1 rounded-full bg-[#f0fdf4] text-[#15803d] font-medium">{t('tracking.analysed')}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Consultant messages */}
            {consultantMsgs.length > 0 && (
              <div className="bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden shadow-[0_4px_20px_rgba(0,0,0,0.04)]">
                <div className="px-5 py-3 border-b border-[#E5E0D8] flex items-center gap-2">
                  <Bell size={15} className="text-[#F25C19]" />
                  <span className="text-[#6B7280] text-sm font-medium">{t('tracking.msgsTitle')}</span>
                  {unreadCount > 0 && (
                    <span className="ml-auto bg-[#b91c1c] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                      {unreadCount} nouveau{unreadCount > 1 ? 'x' : ''}
                    </span>
                  )}
                </div>
                <div className="divide-y divide-[#E5E0D8]">
                  {consultantMsgs.map(m => (
                    <div key={m.id} className={`px-5 py-4 flex items-start gap-3 ${!m.read ? 'bg-[#FFF7F3]' : ''}`}>
                      <AlertCircle size={15} className="text-[#F25C19] mt-0.5 shrink-0" />
                      <div className="flex-1">
                        <p className="text-[#111827] text-sm">{t('tracking.consultant')}</p>
                        <p className="text-[#111827] font-semibold text-sm mt-0.5">{m.docType}</p>
                        {m.note && <p className="text-[#6B7280] text-xs mt-1 italic">{m.note}</p>}
                        <p className="text-[#9CA3AF] text-xs mt-2">{m.date}</p>
                      </div>
                      {!m.read && (
                        <button onClick={() => dismissNotif(m.id)} className="text-[#9CA3AF] hover:text-[#6B7280] transition-colors">
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-white border border-[#E5E0D8] rounded-2xl px-6 py-4 flex items-center gap-3 shadow-[0_4px_20px_rgba(0,0,0,0.04)]">
              <Clock size={18} className="text-[#F25C19]" />
              <p className="text-[#6B7280] text-sm">
                {t('tracking.waiting')}
              </p>
            </div>

            <button
              onClick={handleLogout}
              className="flex items-center gap-2 mx-auto px-6 py-3 bg-[#EDE8DC] hover:bg-[#E0D8C7] text-[#111827] font-semibold rounded-xl text-sm transition-colors"
            >
              <LogOut size={15} />
              {t('common.logout')}
            </button>
          </div>
        )}

      </main>
    </div>
  )
}
