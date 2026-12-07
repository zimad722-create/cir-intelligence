import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft, FileText, AlertTriangle, CheckCircle,
  ShieldCheck, Plus, Trash2, Download, ChevronDown, ChevronUp,
  FolderPlus, Send, Bell, Users, X, Info, Mail, Loader2, LogOut,
} from 'lucide-react'
import { jsPDF } from 'jspdf'
import {
  getClients,
  getFicheContexte,
  getDocuments,
  getMessages,
  getRequiredDocs,
  addMessage,
  setRequiredDocs,
  getAlertes,
  saveAlertes,
  saveJumeau,
  updateAlerteStatus,
  getCustomQuestions,
  saveCustomQuestions,
  logoutConsultant,
} from '../store'
import TwinMap from '../components/TwinMap'
import { buildReportData } from '../services/reportGenerator'
import { buildTwin, checkRules } from '../services/twinBuilder'
import { FIXED_QUESTIONS } from '../services/groq'
import { envoyerRapportEmail, isEmailJSConfigured } from '../services/emailService'
import { useI18n } from '../i18n/I18nContext'
import LangSwitch from '../components/LangSwitch'

// -- Demo data -----------------------------------------------------------------

const DEMO_DOCS = [
  { name: 'fiche_projet_alpha.pdf',       type: 'Fiche projet',            fields: 'Projet, objectifs, description',   score: 90, status: 'ok' },
  { name: 'releve_temps_mars.pdf',        type: 'Relevé de temps',         fields: 'Salarié, période, heures, projet',  score: 85, status: 'warn' },
  { name: 'contrat_techsolutions.pdf',    type: 'Contrat',                 fields: 'Prestataire, objet, date',          score: 93, status: 'ok' },
  { name: 'facture_techsolutions.pdf',    type: 'Facture',                 fields: 'Émetteur, montant, prestation',     score: 91, status: 'warn' },
  { name: 'fiche_personnel_TMartin.doc',  type: 'Fiche personnel',         fields: 'Fonction, affectation, période',    score: 94, status: 'ok' },
  { name: 'rapport_technique_phase1.pdf', type: 'Rapport technique',       fields: 'Opérations, résultats, période',    score: 95, status: 'ok' },
  { name: 'bulletin_paie_mars.pdf',       type: 'Justificatif personnel',  fields: 'Période, salaire, montant',         score: 77, status: 'warn' },
  { name: 'budget_rd_2025.xlsx',          type: 'Tableau financier',       fields: 'Postes, catégories, totaux',        score: 90, status: 'ok' },
]

const DEMO_ALERTS = [] // Les alertes seront générées à l'étape 5 (vérification de cohérence)

const DEFAULT_RULES = [
  { id: 1,  label: 'Temps et personnel',               active: true },
  { id: 2,  label: 'Contrat et facture',                active: true },
  { id: 3,  label: "Agrément du sous-traitant",         active: true },
  { id: 4,  label: 'Subventions',                       active: true },
  { id: 5,  label: 'Barème en vigueur',                 active: true },
  { id: 6,  label: 'Temps contemporain',                active: true },
  { id: 7,  label: "État de l'art daté",                active: true },
  { id: 8,  label: 'Cohérence des dates',               active: true },
  { id: 9,  label: 'Pièces techniques et affirmations', active: false },
  { id: 10, label: 'Détection de relevés trop propres', active: true },
]

const GRILLE_OPTIONS = ['—', 'Validé', 'À vérifier', 'Anomalie', 'Non applicable']

// -- Main component ------------------------------------------------------------

export default function ConsultantSpace() {
  const navigate = useNavigate()

  // "list" | "dossier"
  const [view, setView] = useState('list')
  const [selectedClient, setSelectedClient] = useState(null)
  const [clients, setClients] = useState([])

  // Refresh client list every 3s
  useEffect(() => {
    function refresh() {
      setClients(getClients())
    }
    refresh()
    const interval = setInterval(refresh, 3000)
    return () => clearInterval(interval)
  }, [])

  function openDossier(client) {
    setSelectedClient(client)
    setView('dossier')
  }

  function backToList() {
    setView('list')
    setSelectedClient(null)
  }

  // -- KPIs --
  const totalClients = clients.length
  const withFiche    = clients.filter(c => getFicheContexte(c.id) !== null).length
  const totalAlerts  = clients.reduce((sum, c) => sum + (getAlertes(c.id)?.filter(a => a.status === 'open').length || 0), 0)

  if (view === 'list') {
    return (
      <ListView
        navigate={navigate}
        clients={clients}
        totalClients={totalClients}
        withFiche={withFiche}
        totalAlerts={totalAlerts}
        onOpen={openDossier}
      />
    )
  }

  return (
    <DossierView
      navigate={navigate}
      client={selectedClient}
      onBack={backToList}
    />
  )
}

// -- Liste view ----------------------------------------------------------------

function ListView({ navigate, clients, totalClients, withFiche, totalAlerts, onOpen }) {
  const { t } = useI18n()
  const STEP_LABELS = [t('consult.stepCopilot'), t('consult.stepDeposit'), t('consult.stepTracking')]
  const STEP_COLORS = [
    'bg-[#FFF3ED] text-[#F25C19]',
    'bg-[#fffbeb] text-[#b45309]',
    'bg-[#f0fdf4] text-[#15803d]',
  ]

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
          </h1>
          <p className="text-[#6B7280] text-sm">{t('consult.area')}</p>
        </div>
        <LangSwitch />
        <Users size={20} className="text-[#6B7280]" />
        <button
          onClick={() => { logoutConsultant(); navigate('/consultant-login') }}
          title="Déconnexion"
          className="flex items-center gap-2 px-3 py-2 text-[#6B7280] hover:text-[#b91c1c] border border-[#E5E0D8] rounded-xl text-sm font-medium transition-colors"
        >
          <LogOut size={16} /> Déconnexion
        </button>
      </header>

      <main className="flex-1 px-8 py-8 max-w-6xl mx-auto w-full space-y-6">

        {/* KPIs */}
        <div className="grid grid-cols-1 gap-4 max-w-xs">
          <div className="bg-white border border-[#E5E0D8] rounded-xl shadow-[0_4px_20px_rgba(0,0,0,0.04)] px-5 py-4 text-center">
            <p className="text-3xl font-bold text-[#111827]">{totalClients}</p>
            <p className="text-[#6B7280] text-sm mt-1">{t('consult.clients')}</p>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white border border-[#E5E0D8] rounded-xl shadow-[0_4px_20px_rgba(0,0,0,0.04)] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E5E0D8] flex items-center justify-between">
            <span className="text-[#111827] font-semibold">{t('consult.clientsTab')}</span>
            <span className="text-[#6B7280] text-sm">{totalClients} {t('consult.clientsTab').toLowerCase()}(s)</span>
          </div>

          {clients.length === 0 ? (
            <div className="px-6 py-12 text-center text-[#6B7280] text-sm">
              {t('consult.noClients')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E5E0D8] bg-[#F6F3EE]">
                    {[t('consult.colName'), t('consult.colEmail'), t('consult.colDate'), t('consult.colStep'), t('consult.colDocs'), ''].map(h => (
                      <th key={h} className="text-left px-5 py-3 text-[#6B7280] font-medium text-xs uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E0D8]">
                  {clients.map(c => {
                    const fiche = getFicheContexte(c.id)
                    const docs  = getDocuments(c.id)
                    const step  = c.step ?? 0
                    return (
                      <tr key={c.id} className="hover:bg-[#F6F3EE]/50 transition-colors">
                        <td className="px-5 py-3 text-[#111827] font-medium">{c.prenom} {c.nom}</td>
                        <td className="px-5 py-3 text-[#6B7280]">{c.email}</td>
                        <td className="px-5 py-3 text-[#6B7280] text-xs">{c.createdAt}</td>
                        <td className="px-5 py-3">
                          <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${STEP_COLORS[step]}`}>
                            {STEP_LABELS[step]}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-[#6B7280]">{docs.length}</td>
                        <td className="px-5 py-3">
                          <button
                            onClick={() => onOpen(c)}
                            className="flex items-center gap-1 px-3 py-1.5 bg-[#FFF3ED] hover:bg-[#FFE8D6] text-[#F25C19] rounded-lg text-xs font-medium transition-colors"
                          >
                            {t('consult.open')}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

// -- Générateur du rapport narratif de cohérence (zéro API) ------------------

function genererRapportNarratif(documents, alertes, rules, fiche) {
  const docsAnalyses    = documents.filter(d => d.status === 'analysé' && !d.manualReview && d.fields !== 'Extraction échouée')
  const docsEchoues     = documents.filter(d => d.manualReview || d.fields === 'Extraction échouée')
  const docsInconnus    = docsAnalyses.filter(d => d.type === 'Type inconnu')
  const docsValides     = docsAnalyses.filter(d => d.type !== 'Type inconnu' && (d.score ?? 0) >= 70)
  const alertesOuvertes = alertes.filter(a => a.status === 'open')
  const alertesHigh     = alertesOuvertes.filter(a => a.severity === 'high')
  const alertesMedium   = alertesOuvertes.filter(a => a.severity === 'medium')

  const projetNom = fiche?.Projet || fiche?.projet ||
    documents.find(d => d.type === 'Fiche projet')?.entites?.nom_projet || 'le projet'

  const lignes = []

  // -- Intro --
  lignes.push({
    type: 'intro',
    text: `Vérification effectuée sur ${docsAnalyses.length} document(s) exploitable(s) sur ${documents.length} déposé(s)` +
      (docsEchoues.length > 0 ? ` (${docsEchoues.length} non lisible(s) exclus de l'analyse)` : '') +
      `. Projet concerné : ${projetNom}.` +
      (!fiche ? ' ⚠ Aucune fiche de contexte copilote — vérification limitée.' : ''),
  })

  // -- Alertes copilote (Bloc A) directement dans le rapport --
  const REGLES_COPILOTE = [
    'Fiche de contexte absente', 'Fiche de contexte incomplète',
    'Pertinence CIR — projet', 'Pertinence CIR — description insuffisante',
    'Cohérence projet — copilote vs fiche projet',
    'Nom de projet introuvable dans les documents',
    'Personnel — membre non justifié', 'Intervenant non trouvé dans les documents',
    'Prestataire déclaré — justificatif absent',
    'Cohérence des dates — période introuvable',
    'Incohérence de période — copilote vs documents',
  ]
  const alertesCopilote = alertesOuvertes.filter(a => REGLES_COPILOTE.some(r => a.regle?.includes(r) || r.includes(a.regle || '')))
  alertesCopilote.forEach(a => {
    lignes.push({ type: a.severity === 'high' ? 'critique' : 'warn', regle: a.regle, text: a.description, sources: a.sources })
  })

  // -- Règles documents --
  const REGLES_METIER = [
    'Temps et personnel', 'Salarié non déclaré', 'Contrat et facture',
    'Cohérence des dates', 'Temps contemporain', 'Détection de relevés trop propres',
    'Salaire et budget', 'Prestataire non déclaré', 'Pièce manquante',
  ]

  rules.filter(r => r.active).forEach(r => {
    const alertesRegle = alertesOuvertes.filter(a =>
      (a.regle || '').toLowerCase().includes(r.label.toLowerCase()) ||
      r.label.toLowerCase().includes((a.regle || '').toLowerCase())
    )
    const aLogique = REGLES_METIER.some(rm =>
      r.label.toLowerCase().includes(rm.toLowerCase()) ||
      rm.toLowerCase().includes(r.label.toLowerCase())
    )
    if (!aLogique) {
      lignes.push({ type: 'na', regle: r.label, text: `Non vérifiable automatiquement — aucun document correspondant trouvé.` })
      return
    }
    if (alertesRegle.length === 0) {
      let msg = ''
      if (r.label.includes('Temps et personnel') || r.label.includes('Salarié'))
        msg = docsAnalyses.some(d => d.type === 'Relevé de temps')
          ? `Aucune incohérence détectée entre relevés de temps et déclarations copilote.`
          : `Aucun relevé de temps — règle non vérifiable.`
      else if (r.label.includes('Contrat et facture'))
        msg = docsAnalyses.some(d => d.type === 'Contrat') && docsAnalyses.some(d => d.type === 'Facture')
          ? `Facture(s) et contrat(s) présents et cohérents.`
          : `Contrat ou facture absent(e) — règle partiellement applicable.`
      else if (r.label.includes('Pièce manquante'))
        msg = `Tous les types de pièces requis sont présents.`
      else if (r.label.includes('dates') || r.label.includes('période'))
        msg = `Les périodes des documents sont cohérentes avec la durée déclarée.`
      else if (r.label.includes('contemporain') || r.label.includes('trop propres'))
        msg = `Aucun relevé suspect détecté.`
      else
        msg = `Aucune anomalie détectée pour cette règle.`
      lignes.push({ type: 'ok', regle: r.label, text: msg })
    } else {
      alertesRegle.forEach(a => {
        lignes.push({ type: a.severity === 'high' ? 'critique' : 'warn', regle: r.label, text: a.description, sources: a.sources })
      })
    }
  })

  // -- Pièces manquantes --
  const alertesPieces = alertesOuvertes.filter(a => (a.regle || '').includes('Pièce manquante'))
  alertesPieces.filter(a => !rules.some(r => r.label.includes('Pièce'))).forEach(a => {
    lignes.push({ type: 'warn', regle: a.regle, text: a.description, sources: [] })
  })

  // -- Conclusion STRICTE --
  const nbProblemes = alertesOuvertes.length
  let conclusion = ''
  if (nbProblemes === 0 && docsEchoues.length === 0 && fiche) {
    conclusion = `✓ Aucune incohérence détectée. Le dossier est cohérent avec les déclarations du copilote et les règles CIR vérifiées. Une validation humaine reste obligatoire.`
  } else if (nbProblemes === 0 && !fiche) {
    conclusion = `⚠ Aucune fiche de contexte disponible. Le copilote doit être complété avant toute vérification de cohérence.`
  } else if (nbProblemes === 0 && docsEchoues.length > 0) {
    conclusion = `⚠ ${docsEchoues.length} fichier(s) non lisible(s) à corriger. Les documents exploitables ne présentent pas d'anomalie.`
  } else {
    conclusion = `✗ ${nbProblemes} incohérence(s) : ${alertesHigh.length > 0 ? `${alertesHigh.length} critique(s)` : ''}${alertesHigh.length > 0 && alertesMedium.length > 0 ? ', ' : ''}${alertesMedium.length > 0 ? `${alertesMedium.length} à vérifier` : ''}. Ce dossier nécessite des corrections avant tout dépôt CIR.`
  }
  lignes.push({ type: 'conclusion', text: conclusion })

  return {
    lignes,
    stats: { total: documents.length, analyses: docsAnalyses.length, echoues: docsEchoues.length, valides: docsValides.length, anomalies: alertesOuvertes.length, high: alertesHigh.length, medium: alertesMedium.length },
    date: new Date().toLocaleString('fr-FR'),
  }
}

// -- Dossier view -------------------------------------------------------------

function DossierView({ navigate, client, onBack }) {
  const { t } = useI18n()
  const [tab, setTab]                     = useState('documents')
  const [rules, setRules]                 = useState(DEFAULT_RULES)
  const [customQuestions, setCustomQuestions] = useState(() => getCustomQuestions())
  const [newQuestion, setNewQuestion]     = useState('')
  const [alerts, setAlerts]               = useState([])
  const [expandedAlert, setExpandedAlert] = useState(null)
  const [selectedDoc, setSelectedDoc]     = useState(null)
  const [rapportCoherence, setRapportCoherence] = useState(null)

  // Client-specific data
  const [ficheContexte, setFicheContexte]       = useState(null)
  const [documents, setDocuments]               = useState([])
  const [requiredDocs, setLocalRequiredDocs]    = useState([])
  const [jumeau, setJumeau]                     = useState(null)
  const [newDocType, setNewDocType]             = useState('')
  const [newDocNote, setNewDocNote]             = useState('')

  // Grille
  const [grilleStatus, setGrilleStatus] = useState({})
  const [grilleNotes, setGrilleNotes]   = useState({})
  const [grilleExtra, setGrilleExtra]   = useState([]) // lignes libres ajoutées par le consultant
  const [newGrilleLabel, setNewGrilleLabel] = useState('')
  const [newRule, setNewRule]           = useState('')
  const [demandeAlerte, setDemandeAlerte] = useState(null) // id de l'alerte dont on demande une pièce
  const [demandeNote, setDemandeNote]   = useState('')

  // Email
  const [emailTo, setEmailTo]           = useState('')
  const [emailSending, setEmailSending] = useState(false)
  const [emailStatus, setEmailStatus]   = useState(null) // null | 'success' | 'error' | 'unconfigured'
  const [emailError, setEmailError]     = useState('')

  // Rapport
  const twinMapRef = useRef(null)

  // Refresh every 3s
  useEffect(() => {
    if (!client) return
    function refresh() {
      setFicheContexte(getFicheContexte(client.id))
      const stored = getDocuments(client.id)
      const docs = stored.length > 0 ? stored : []
      setDocuments(docs)
      setLocalRequiredDocs(getRequiredDocs(client.id))
      // Reconstruire le jumeau dynamiquement depuis les documents courants
      // (ne pas se fier au jumeau stocké qui peut être obsolète)
      if (docs.length > 0) {
        const fiche = getFicheContexte(client.id)
        const j = buildTwin(docs, fiche)
        setJumeau(j)
      } else {
        setJumeau(null)
      }
      const a = getAlertes(client.id)
      if (a && a.length > 0) setAlerts(a)
    }
    refresh()
    const interval = setInterval(refresh, 3000)
    return () => clearInterval(interval)
  }, [client])

  const activeAlerts    = alerts.filter(a => a.status === 'open').length
  // Cas 3a : images/scans — extraction impossible
  const imageFiles      = documents.filter(d => d.manualReview === true)
  // Cas 3b : extraction échouée (PDF/DOCX/Excel dont le contenu n'a pas pu être lu)
  const failedDocs      = documents.filter(d =>
    !d.manualReview &&
    d.status === 'analysé' &&
    (d.fields === 'Extraction échouée' || d.fields_summary === 'Extraction échouée')
  )
  // Cas 2 : extraction OK mais type non reconnu (type inconnu uniquement, sans échec)
  const unknownTypeDocs = documents.filter(d =>
    !d.manualReview &&
    d.status === 'analysé' &&
    d.type === 'Type inconnu' &&
    d.fields !== 'Extraction échouée' &&
    d.fields_summary !== 'Extraction échouée'
  )
  // Validés = extraction réussie + type connu + score >= 70
  const okDocs         = documents.filter(d =>
    (d.status === 'ok' || d.status === 'analysé') &&
    d.type !== 'Type inconnu' &&
    d.fields !== 'Extraction échouée' &&
    d.fields_summary !== 'Extraction échouée' &&
    !d.manualReview &&
    (d.score ?? 0) >= 70
  ).length
  const totalAlertes   = activeAlerts + imageFiles.length + failedDocs.length

  // -- Lancer la vérification de cohérence manuellement --
  function lancerVerification() {
    if (!client || documents.length === 0) return
    const j = buildTwin(documents, ficheContexte)
    const a = checkRules(documents, j, ficheContexte)
    saveJumeau(client.id, j)
    saveAlertes(client.id, a)
    setJumeau(j)
    setAlerts(a)
    // Générer le rapport narratif et basculer sur l'onglet règles
    setRapportCoherence(genererRapportNarratif(documents, a, rules, ficheContexte))
    setTab('rules')
  }

  // -- Rules --
  function toggleRule(id) {
    setRules(prev => prev.map(r => r.id === id ? { ...r, active: !r.active } : r))
  }
  function addRule() {
    if (!newRule.trim()) return
    setRules(prev => [...prev, { id: Date.now(), label: newRule.trim(), active: true }])
    setNewRule('')
  }
  function deleteRule(id) {
    setRules(prev => prev.filter(r => r.id !== id))
  }

  // -- Questions copilote --
  function addQuestion() {
    if (!newQuestion.trim()) return
    const updated = [...customQuestions, { id: Date.now(), text: newQuestion.trim() }]
    setCustomQuestions(updated)
    saveCustomQuestions(updated.map(q => q.text))
    setNewQuestion('')
  }
  function deleteQuestion(id) {
    const updated = customQuestions.filter(q => q.id !== id)
    setCustomQuestions(updated)
    saveCustomQuestions(updated.map(q => q.text))
  }

  // -- Alerts --
  function resolveAlert(id) {
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, status: 'resolved' } : a))
    updateAlerteStatus(client.id, id, 'resolved')
  }

  // -- Required docs --
  function addRequiredDoc() {
    if (!newDocType.trim() || !client) return
    const updated = [
      ...requiredDocs,
      { id: Date.now(), type: newDocType.trim(), note: newDocNote.trim(), done: false },
    ]
    setLocalRequiredDocs(updated)
    setRequiredDocs(client.id, updated)
    addMessage(client.id, {
      from: 'consultant',
      type: 'doc_request',
      docType: newDocType.trim(),
      note: newDocNote.trim(),
      text: `Le consultant vous demande de déposer : **${newDocType.trim()}**${newDocNote.trim() ? ` — ${newDocNote.trim()}` : ''}`,
      read: false,
    })
    setNewDocType('')
    setNewDocNote('')
  }

  function removeRequiredDoc(id) {
    if (!client) return
    const updated = requiredDocs.filter(d => d.id !== id)
    setLocalRequiredDocs(updated)
    setRequiredDocs(client.id, updated)
  }

  // -- Grille --
  function setGrilleRow(ruleId, field, value) {
    if (field === 'status') setGrilleStatus(prev => ({ ...prev, [ruleId]: value }))
    if (field === 'note')   setGrilleNotes(prev  => ({ ...prev, [ruleId]: value }))
  }

  // -- PDF export --
  async function downloadPDF() {
    // Capture du TwinMap si disponible
    let twinMapImg = null
    if (twinMapRef.current && jumeau) {
      try {
        const html2canvas = (await import('html2canvas')).default
        const canvas = await html2canvas(twinMapRef.current, { backgroundColor: '#f8fafc', scale: 1.5 })
        twinMapImg = canvas.toDataURL('image/png')
      } catch { twinMapImg = null }
    }

    const reportData = buildReportData(client, documents, alerts, ficheContexte, grilleStatus, grilleNotes, rules, grilleExtra)
    const doc  = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
    const W    = 210, margin = 15, cw = W - margin * 2
    const blue   = [0, 180, 216], dark = [13, 27, 42], white = [255, 255, 255]
    const gray   = [120, 130, 145], green = [52, 211, 153], yellow = [251, 191, 36], red = [248, 113, 113]
    const lightBg = [245, 248, 252]
    let y = 0

    // ── Helpers ──
    function checkPage(needed = 20) {
      if (y + needed > 278) { doc.addPage(); y = 20 }
    }
    function sectionTitle(num, title) {
      checkPage(14)
      doc.setFillColor(...blue); doc.rect(margin, y, 3, 8, 'F')
      doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...blue)
      doc.text(`${num}. ${title}`, margin + 6, y + 6)
      y += 12
    }
    function tableHeader(cols) {
      // cols = [{label, x, w}]
      doc.setFillColor(20, 35, 55); doc.rect(margin, y, cw, 7, 'F')
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(...gray)
      cols.forEach(c => doc.text(c.label, margin + c.x + 2, y + 4.5))
      y += 7
    }
    function pill(text, color, x, py) {
      doc.setTextColor(...color); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5)
      doc.text(text, x, py)
    }

    // ── Page 1 : Header ──
    doc.setFillColor(...dark); doc.rect(0, 0, W, 44, 'F')
    doc.setFillColor(...blue); doc.rect(0, 44, W, 2, 'F')
    doc.setTextColor(...white); doc.setFont('helvetica', 'bold'); doc.setFontSize(18)
    doc.text('Rapport de cohérence CIR', margin, 15)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...gray)
    doc.text(`CIR Intelligence  ·  Client : ${reportData.meta.client}  ·  Généré le ${reportData.meta.date} à ${reportData.meta.heure}`, margin, 24)
    doc.text(`Projet : ${reportData.projet.nom}  ·  Période : ${reportData.projet.periode}`, margin, 31)
    doc.text(`Équipe : ${reportData.projet.equipe}  ·  Prestataires : ${reportData.projet.prestataires}`, margin, 38)
    y = 55

    // ── BILAN KPI ──
    const kpis = [
      { label: 'Total déposés', value: reportData.stats.nbDocs, color: white },
      { label: 'Cas 1 (type connu)', value: reportData.stats.nbCas1, color: green },
      { label: 'Cas 2 (type inconnu)', value: reportData.stats.nbCas2, color: yellow },
      { label: 'Cas 3 (non lisibles)', value: reportData.stats.nbCas3, color: red },
    ]
    const kw = cw / 4
    kpis.forEach((k, i) => {
      const kx = margin + i * kw
      doc.setFillColor(...lightBg); doc.roundedRect(kx, y, kw - 2, 18, 2, 2, 'F')
      doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(...k.color)
      doc.text(String(k.value), kx + kw / 2 - 2, y + 10, { align: 'center' })
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...gray)
      doc.text(k.label, kx + kw / 2 - 2, y + 15.5, { align: 'center' })
    })
    y += 24

    // ══════════════════════════════════════════════
    // A. BILAN DES DÉPÔTS (Cas 1 / 2 / 3) — synthèse rédigée
    // ══════════════════════════════════════════════
    sectionTitle('A', 'Bilan des dépôts')

    // Synthèse narrative
    checkPage(20)
    doc.setFillColor(...lightBg); doc.roundedRect(margin, y, cw, 14, 2, 2, 'F')
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(30, 40, 55)
    const bilanParts = []
    if (reportData.stats.nbCas1 > 0) bilanParts.push(`${reportData.stats.nbCas1} document(s) analysés avec succès, type reconnu (Cas 1)`)
    if (reportData.stats.nbCas2 > 0) bilanParts.push(`${reportData.stats.nbCas2} document(s) traités, type non identifié — classification manuelle requise (Cas 2)`)
    if (reportData.stats.nbCas3 > 0) bilanParts.push(`${reportData.stats.nbCas3} fichier(s) illisibles ou extraction échouée, exclus de l'analyse (Cas 3)`)
    const bilanNarr = reportData.stats.nbDocs === 0
      ? 'Aucun document déposé dans ce dossier.'
      : `Sur les ${reportData.stats.nbDocs} pièce(s) déposées : ${bilanParts.join(' ; ')}.`
    const bilanLines = doc.splitTextToSize(bilanNarr, cw - 6)
    doc.text(bilanLines, margin + 3, y + 5)
    y += Math.max(14, bilanLines.length * 5 + 4)
    y += 3

    // Lignes colorées par cas
    const bilanRows = [
      { cas: 'Cas 1', desc: 'Extraction réussie — type reconnu', nb: reportData.stats.nbCas1, color: green, files: reportData.docsValides.map(d => d.name) },
      { cas: 'Cas 2', desc: 'Extraction réussie — type non reconnu', nb: reportData.stats.nbCas2, color: yellow, files: reportData.docsInconnus.map(d => d.name) },
      { cas: 'Cas 3', desc: 'Extraction échouée / non lisible', nb: reportData.stats.nbCas3, color: red, files: reportData.docsEchoues.map(d => d.name) },
    ].filter(r => r.nb > 0)

    bilanRows.forEach(row => {
      checkPage(14)
      const rowH = 10
      doc.setFillColor(249, 251, 253); doc.roundedRect(margin, y, cw, rowH, 1, 1, 'F')
      doc.setFillColor(...row.color); doc.rect(margin, y, 2, rowH, 'F')
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...row.color)
      doc.text(row.cas, margin + 5, y + 6)
      doc.setFont('helvetica', 'normal'); doc.setTextColor(30, 40, 55)
      doc.text(row.desc, margin + 22, y + 6)
      doc.setFont('helvetica', 'bold'); doc.setTextColor(...row.color)
      doc.text(String(row.nb), margin + cw - 15, y + 6)
      doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor(...gray)
      const fileList = row.files.length > 0 ? row.files.join(', ').slice(0, 80) : '—'
      const fLines = doc.splitTextToSize(fileList, cw - 85)
      doc.text(fLines[0] || '', margin + 22, y + 9.5)
      y += rowH + 3
    })
    y += 2

    // ══════════════════════════════════════════════
    // B. SYNTHÈSE DES INFORMATIONS EXTRAITES (Cas 1 & 2) — rédigée par document
    // ══════════════════════════════════════════════
    checkPage(14)
    sectionTitle('B', 'Synthèse des informations extraites (Cas 1 & 2)')

    if (reportData.docsExploitables.length === 0) {
      doc.setFont('helvetica', 'italic'); doc.setFontSize(9); doc.setTextColor(...gray)
      doc.text('Aucun document exploitable dans ce dossier.', margin, y); y += 10
    } else {
      reportData.docsExploitables.forEach((d) => {
        const isCas2 = d.type === 'Type inconnu'
        // Construire une phrase de synthèse
        const synthese = d.fields_summary || d.fields
        const entites = d.entites
          ? Object.entries(d.entites).filter(([, v]) => v !== null && v !== undefined && v !== '')
          : []
        const syntheseText = synthese && synthese !== '—'
          ? synthese
          : entites.length > 0
            ? entites.map(([k, v]) => `${k.replace(/_/g, ' ')} : ${v}`).join(' · ')
            : 'Aucune information structurée extraite.'

        const docColor = isCas2 ? yellow : green
        checkPage(16)
        // En-tête
        doc.setFillColor(isCas2 ? 255 : 240, isCas2 ? 248 : 252, isCas2 ? 230 : 240)
        doc.roundedRect(margin, y, cw, 8, 1, 1, 'F')
        doc.setFillColor(...docColor); doc.rect(margin, y, 2, 8, 'F')
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(30, 40, 55)
        doc.text(d.name, margin + 5, y + 5)
        const casLabel = isCas2 ? 'Cas 2 — Type inconnu' : `Cas 1 — ${d.type}`
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...docColor)
        doc.text(casLabel, margin + cw - 2, y + 5, { align: 'right' })
        y += 10
        // Synthèse rédigée (pas de liste champ/valeur)
        checkPage(10)
        const synLines = doc.splitTextToSize(syntheseText, cw - 6)
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(50, 60, 75)
        doc.text(synLines, margin + 3, y)
        y += synLines.length * 4.5 + 2
        // Anomalie si présente
        if (d.anomalie) {
          checkPage(8)
          doc.setFillColor(255, 248, 230); doc.roundedRect(margin + 3, y, cw - 3, 7, 1, 1, 'F')
          doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(...yellow)
          doc.text('⚠ ' + d.anomalie, margin + 5, y + 4.5)
          y += 9
        }
        y += 3
      })
    }

    // ══════════════════════════════════════════════
    // C. CARTE DES PREUVES RELIÉES — explication narrative
    // ══════════════════════════════════════════════
    checkPage(14)
    sectionTitle('C', 'Carte des preuves reliées')

    // Synthèse narrative du réseau documentaire
    checkPage(20)
    const nbNoeuds = (jumeau?.noeuds || []).filter(n => n.type !== 'projet').length
    const nbLiensLat = (jumeau?.liens || []).filter(l => l.lateral && l.label).length
    const projetLabel = ficheContexte?.Projet || ficheContexte?.projet || 'le projet central'
    let carteNarr = `Le dossier regroupe ${nbNoeuds} pièce(s) rattachée(s) à « ${projetLabel} ».`
    if (nbLiensLat > 0)
      carteNarr += ` Ces documents entretiennent ${nbLiensLat} relation(s) transversale(s) établies automatiquement.`
    else if (nbNoeuds > 0)
      carteNarr += ' Aucun lien transversal n\'a été détecté entre les documents.'
    else
      carteNarr = 'Aucune relation documentaire établie — lancez la vérification de cohérence.'
    if (reportData.stats.nbCas3 > 0)
      carteNarr += ` Les ${reportData.stats.nbCas3} fichier(s) non lisibles (Cas 3) sont exclus de cette carte.`

    doc.setFillColor(...lightBg); doc.roundedRect(margin, y, cw, 14, 2, 2, 'F')
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(30, 40, 55)
    const carteLines = doc.splitTextToSize(carteNarr, cw - 6)
    doc.text(carteLines, margin + 3, y + 5)
    y += Math.max(14, carteLines.length * 5 + 4)
    y += 3

    if (twinMapImg) {
      checkPage(80)
      const imgH = cw * 0.52
      doc.addImage(twinMapImg, 'PNG', margin, y, cw, imgH)
      y += imgH + 6
    }

    // Relations transversales rédigées
    if (jumeau?.liens?.length > 0) {
      const lateraux = jumeau.liens.filter(l => l.lateral && l.label)
      if (lateraux.length > 0) {
        checkPage(10)
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(30, 40, 55)
        doc.text('Relations entre documents exploitables :', margin, y); y += 5
        lateraux.forEach(l => {
          checkPage(5)
          const from = jumeau.noeuds.find(n => n.id === l.from)
          const to   = jumeau.noeuds.find(n => n.id === l.to)
          if (!from || !to) return
          doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(50, 60, 75)
          doc.text(`• ${from.label}  →  ${to.label}  (${l.label})`, margin + 3, y); y += 5
        })
      }
    }
    y += 4

    // ══════════════════════════════════════════════
    // D. COHÉRENCE CIR / POINTS DE VIGILANCE / GRILLE DE CONTRÔLE
    // ══════════════════════════════════════════════
    checkPage(14)
    sectionTitle('D', 'Cohérence CIR · Points de vigilance · Grille de contrôle')

    const alertesOpen = alerts.filter(a => a.status === 'open')
    const alertesResolved = alerts.filter(a => a.status === 'resolved')
    const reglesActives = rules.filter(r => r.active)
    const reglesOkPDF = reglesActives.filter(r => !alertesOpen.find(a => (a.regle || a.rule) === r.label))

    // Synthèse narrative
    checkPage(18)
    const nbAnomaliesPDF = alertesOpen.length
    const nbCritiquesP = alertesOpen.filter(a => a.severity === 'high').length
    let coherenceNarr = ''
    if (nbAnomaliesPDF === 0 && reportData.stats.nbCas3 === 0)
      coherenceNarr = `Les ${reglesActives.length} règle(s) CIR actives ont été vérifiées et aucune anomalie n'a été détectée. Le dossier est cohérent sur l'ensemble des critères contrôlés.`
    else if (nbAnomaliesPDF === 0)
      coherenceNarr = `Aucune anomalie détectée sur les documents exploitables. ${reportData.stats.nbCas3} fichier(s) non lisible(s) empêche(nt) une vérification complète de certaines règles.`
    else {
      coherenceNarr = `Sur ${reglesActives.length} règle(s) vérifiées, ${reglesOkPDF.length} sont cohérentes et ${nbAnomaliesPDF} présentent des points d'attention`
      if (nbCritiquesP > 0) coherenceNarr += ` dont ${nbCritiquesP} critique(s)`
      coherenceNarr += '.'
      if (reportData.stats.nbCas3 > 0)
        coherenceNarr += ` De plus, ${reportData.stats.nbCas3} fichier(s) non lisible(s) limite(nt) la portée de cette analyse.`
    }
    doc.setFillColor(...lightBg); doc.roundedRect(margin, y, cw, 14, 2, 2, 'F')
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(30, 40, 55)
    const coherLines = doc.splitTextToSize(coherenceNarr, cw - 6)
    doc.text(coherLines, margin + 3, y + 5)
    y += Math.max(14, coherLines.length * 5 + 4)
    y += 4

    // Points de vigilance (anomalies)
    if (alertesOpen.length > 0) {
      checkPage(10)
      doc.setFillColor(255, 240, 240); doc.roundedRect(margin, y, cw, 7, 1, 1, 'F')
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...red)
      doc.text('Points de vigilance', margin + 3, y + 4.5); y += 9
      alerts.filter(a => a.status === 'open').map((a, i) => ({ id: `COH-${String(i+1).padStart(2,'0')}`, ...a })).forEach(a => {
        const rowH = 14
        checkPage(rowH + 2)
        const aColor = a.severity === 'high' ? red : yellow
        doc.setFillColor(249, 251, 253); doc.roundedRect(margin, y, cw, rowH, 1, 1, 'F')
        doc.setFillColor(...aColor); doc.rect(margin, y, 2, rowH, 'F')
        const badge = a.severity === 'high' ? 'Critique' : 'Moyen'
        doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...aColor)
        doc.text(badge, margin + 5, y + 5)
        doc.setFont('helvetica', 'bold'); doc.setTextColor(30, 40, 55)
        doc.text((a.regle || a.rule || '').slice(0, 30), margin + 25, y + 5)
        const descLines = doc.splitTextToSize(a.description || '', cw - 10)
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(50, 60, 75)
        doc.text(descLines[0] || '', margin + 5, y + 10)
        if (descLines[1]) doc.text(descLines[1], margin + 5, y + 14)
        if (a.sources?.length) {
          doc.setTextColor(...gray); doc.setFontSize(6.5)
          doc.text('Sources : ' + a.sources.join(', ').slice(0, 60), margin + cw - 2, y + 5, { align: 'right' })
        }
        y += rowH + 2
      })
      y += 3
    }

    // Règles cohérentes (résumé compact)
    if (reglesOkPDF.length > 0) {
      checkPage(10)
      doc.setFillColor(240, 252, 244); doc.roundedRect(margin, y, cw, 7, 1, 1, 'F')
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...green)
      doc.text(`Règles cohérentes (${reglesOkPDF.length}) : `, margin + 3, y + 4.5)
      doc.setFont('helvetica', 'normal'); doc.setTextColor(50, 70, 55)
      const okTxt = reglesOkPDF.map(r => r.label).join(' · ')
      const okLines = doc.splitTextToSize(okTxt, cw - 50)
      doc.text(okLines[0] || '', margin + 48, y + 4.5)
      y += 7 + (okLines.length > 1 ? (okLines.length - 1) * 4 : 0)
      y += 3
    }

    // Avertissement Cas 3
    if (reportData.stats.nbCas3 > 0) {
      checkPage(10)
      doc.setFillColor(255, 248, 230); doc.roundedRect(margin, y, cw, 10, 2, 2, 'F')
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...yellow)
      doc.text(`⚠  ${reportData.stats.nbCas3} fichier(s) non lisible(s) exclu(s) — certaines règles ne peuvent pas être vérifiées complètement.`, margin + 3, y + 6.5)
      y += 14
    }

    // ══════════════════════════════════════════════
    // E. DÉCLARATIONS COPILOT (conditionnelle — uniquement si fiche renseignée)
    // ══════════════════════════════════════════════
    if (ficheContexte) {
      checkPage(14)
      sectionTitle('E', 'Déclarations Copilot')

      const ficheEntries = Object.entries(ficheContexte).filter(([k]) => k !== '_confirmedAt')

      // Synthèse narrative
      const projetDecl = ficheContexte.Projet || ficheContexte.projet || 'non précisé'
      const periodeDecl = ficheContexte.Période || ficheContexte.periode || 'non précisée'
      const copilotNarr = `Le client a complété le copilote le ${ficheContexte._confirmedAt || '—'} en déclarant un projet « ${projetDecl} » sur la période ${periodeDecl}. Vérification de cohérence indicative — validation manuelle recommandée.`
      checkPage(16)
      doc.setFillColor(...lightBg); doc.roundedRect(margin, y, cw, 14, 2, 2, 'F')
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(30, 40, 55)
      const copLines = doc.splitTextToSize(copilotNarr, cw - 6)
      doc.text(copLines, margin + 3, y + 5)
      y += Math.max(14, copLines.length * 5 + 4)
      y += 4

      // Tableau des champs déclarés
      checkPage(8 + ficheEntries.length * 6)
      tableHeader([
        { label: 'Champ déclaré', x: 0 },
        { label: 'Valeur', x: 55 },
        { label: 'Cohérence avec les documents', x: 115 },
      ])
      ficheEntries.forEach((entry, idx) => {
        const [k, v] = entry
        const rowH = 7
        checkPage(rowH + 2)
        if (idx % 2 === 0) { doc.setFillColor(249, 251, 253); doc.rect(margin, y - 1, cw, rowH, 'F') }
        doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(60, 80, 120)
        doc.text(k, margin + 2, y + 4)
        doc.setFont('helvetica', 'normal'); doc.setTextColor(30, 40, 55)
        const val = String(v).length > 35 ? String(v).slice(0, 34) + '…' : String(v)
        doc.text(val, margin + 57, y + 4)
        let coherence = '—'
        let cohColor  = gray
        const kLower = k.toLowerCase()
        const vLower = String(v).toLowerCase()
        if (kLower.includes('projet') || kLower.includes('nom')) {
          const ok = reportData.docsExploitables.some(d => d.type === 'Fiche projet' || (d.fields_summary || '').toLowerCase().includes(vLower.slice(0, 10)))
          coherence = ok ? 'Fiche projet présente' : 'Fiche projet absente'
          cohColor = ok ? green : yellow
        } else if (kLower.includes('période') || kLower.includes('date')) {
          coherence = 'Vérifier dates documents'; cohColor = yellow
        } else if (kLower.includes('équipe') || kLower.includes('salarié')) {
          const ok = reportData.docsExploitables.some(d => d.type === 'Fiche personnel' || d.type === 'Relevé de temps')
          coherence = ok ? 'Personnel documenté' : 'Pièces personnel manquantes'
          cohColor = ok ? green : yellow
        } else if (kLower.includes('prestataire')) {
          const ok = reportData.docsExploitables.some(d => d.type === 'Contrat' || d.type === 'Facture')
          coherence = ok ? 'Contrat/facture présent' : 'Pas de contrat/facture'
          cohColor = ok ? green : yellow
        } else {
          coherence = 'Vérification manuelle'; cohColor = gray
        }
        doc.setTextColor(...cohColor); doc.setFont('helvetica', 'bold'); doc.setFontSize(7)
        doc.text(coherence, margin + 117, y + 4)
        y += rowH
      })
      y += 5
    }

    // ── Grille de contrôle (intégrée dans la section D) ──
    checkPage(14)
    doc.setFillColor(20, 35, 55); doc.rect(margin, y, cw, 7, 'F')
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...blue)
    doc.text('Grille de contrôle', margin + 3, y + 4.5); y += 9

    tableHeader([
      { label: 'Règle CIR', x: 0 },
      { label: 'Statut', x: 100 },
      { label: 'Note du consultant', x: 130 },
    ])

    reportData.grille.forEach((g, idx) => {
      checkPage(9)
      const rowH = 8
      if (idx % 2 === 0) { doc.setFillColor(249, 251, 253); doc.rect(margin, y - 1, cw, rowH, 'F') }
      const stColor = g.status === 'Validé' || g.status === 'Résolu' ? green
        : g.status === 'Anomalie' ? red
        : g.status === 'À vérifier' ? yellow : gray
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(30, 40, 55)
      doc.text(g.regle.slice(0, 50), margin + 2, y + 4)
      doc.setTextColor(...stColor); doc.setFont('helvetica', 'bold')
      doc.text(g.status, margin + 102, y + 4)
      doc.setTextColor(...gray); doc.setFont('helvetica', 'normal'); doc.setFontSize(7)
      doc.text((g.note || '').slice(0, 35), margin + 132, y + 4)
      y += rowH
    })
    y += 6

    // ── Pièces manquantes ──
    if (reportData.piecesManquantes.length > 0) {
      checkPage(10 + reportData.piecesManquantes.length * 5)
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...yellow)
      doc.text('Pièces manquantes (types requis pour un dossier CIR complet) :', margin, y); y += 5
      reportData.piecesManquantes.forEach(p => {
        checkPage(5)
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(80, 70, 30)
        doc.text(`• ${p}`, margin + 3, y); y += 5
      })
      y += 3
    }

    // ── Impact financier ──
    if (reportData.financier.assietteCIR || reportData.financier.cirEstime) {
      checkPage(22)
      doc.setFillColor(...lightBg); doc.roundedRect(margin, y, cw, 20, 2, 2, 'F')
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...blue)
      doc.text('Impact indicatif sur le CIR', margin + 4, y + 7)
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(30, 40, 55)
      if (reportData.financier.totalDepenses)
        doc.text(`Dépenses R&D déclarées : ${reportData.financier.totalDepenses} €`, margin + 4, y + 13)
      if (reportData.financier.assietteCIR)
        doc.text(`Assiette CIR : ${reportData.financier.assietteCIR} €`, margin + 90, y + 13)
      if (reportData.financier.cirEstime) {
        doc.setFont('helvetica', 'bold'); doc.setTextColor(...blue)
        doc.text(`CIR estimé : ${reportData.financier.cirEstime} €`, margin + 4, y + 18)
      }
      y += 25
    }

    // ── Décision consultant ──
    checkPage(22)
    y += 4
    doc.setFillColor(...lightBg); doc.roundedRect(margin, y, cw, 18, 2, 2, 'F')
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(30, 40, 55)
    doc.text('Décision du consultant', margin + 4, y + 6)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...gray)
    doc.text('Pour chaque signalement : Confirmé, Écarté ou En attente d\'une pièce.', margin + 4, y + 11)
    doc.text('Décision finale : ___________________________     Date : _______________', margin + 4, y + 16)
    y += 22

    // ── Footer sur toutes les pages ──
    const pageCount = doc.getNumberOfPages()
    for (let p = 1; p <= pageCount; p++) {
      doc.setPage(p)
      doc.setFillColor(240, 243, 246); doc.rect(0, 285, W, 12, 'F')
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...gray)
      doc.text(`Rapport CIR — ${reportData.projet.nom} — ${reportData.meta.client}`, margin, 291)
      doc.text(`Page ${p} de ${pageCount}`, W - margin, 291, { align: 'right' })
    }

    doc.save(`rapport_cir_${client?.nom ?? 'client'}_${reportData.meta.date.replace(/\//g, '-')}.pdf`)
  }

  // -- Email --
  async function envoyerEmail() {
    if (!emailTo.trim() || emailSending) return
    setEmailSending(true)
    setEmailStatus(null)
    setEmailError('')

    if (!isEmailJSConfigured()) {
      setEmailStatus('unconfigured')
      setEmailSending(false)
      return
    }

    const alertesOuvertes = alerts.filter(a => a.status === 'open')
    const statut = alertesOuvertes.length > 0 ? 'Anomalies détectées' : 'Cohérent'
    const projetNom = ficheContexte?.Projet || ficheContexte?.projet || 'Non précisé'
    const periode   = ficheContexte?.Période || ficheContexte?.periode || 'Non précisée'

    const result = await envoyerRapportEmail({
      toEmail:      emailTo.trim(),
      clientName:   `${client.prenom} ${client.nom}`,
      projetNom,
      periode,
      nbDocs:       documents.length,
      nbAlertes:    alertesOuvertes.length,
      statutGlobal: statut,
      senderName:   'CIR Intelligence · LEYTON',
      dateEnvoi:    new Date().toLocaleString('fr-FR'),
    })

    setEmailSending(false)
    if (result.success) {
      setEmailStatus('success')
      setEmailTo('')
    } else {
      setEmailStatus('error')
      setEmailError(result.error || 'Erreur inconnue')
    }
  }

  // -- Render ------------------------------------------------------------------
  return (
    <div className="min-h-screen bg-[#F6F3EE] flex flex-col">

      {/* Header */}
      <header className="flex items-center gap-4 px-8 py-5 bg-white border-b border-[#E5E0D8] shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
        <button onClick={onBack} className="flex items-center gap-2 text-[#6B7280] hover:text-[#111827] transition-colors text-sm">
          <ArrowLeft size={18} />
          {t('dossier.backBtn')}
        </button>
        <div className="flex-1 ml-2">
          <h1 className="text-[#111827] font-bold text-lg flex items-center gap-2">
            <span className="text-[#F25C19] font-black text-xl tracking-widest">LEYTON</span>
            <span className="text-[#E5E0D8]">|</span>
            <span className="text-[#111827] font-semibold">CIR Intelligence</span>
            <span className="text-[#6B7280] font-normal text-base">— {client?.prenom} {client?.nom}</span>
          </h1>
          <p className="text-[#6B7280] text-sm">{client?.email} · Inscrit le {client?.createdAt}</p>
        </div>
        <div className="flex gap-3">
          <div className="bg-white border border-[#E5E0D8] rounded-xl px-4 py-2 text-center shadow-[0_4px_20px_rgba(0,0,0,0.04)]">
            <p className="text-[#111827] font-bold text-lg">{documents.length}</p>
            <p className="text-[#6B7280] text-xs">Documents</p>
          </div>
          <div className="bg-[#fffbeb] border border-[#fde68a] rounded-xl px-4 py-2 text-center">
            <p className="text-[#b45309] font-bold text-lg">{totalAlertes}</p>
            <p className="text-[#b45309] text-xs">Alertes</p>
          </div>
          {unknownTypeDocs.length > 0 && (
            <div className="bg-[#FFF3ED] border border-[#FDDCC4] rounded-xl px-4 py-2 text-center">
              <p className="text-[#F25C19] font-bold text-lg">{unknownTypeDocs.length}</p>
              <p className="text-[#F25C19] text-xs">Type inconnu</p>
            </div>
          )}
          <div className="bg-[#f0fdf4] border border-[#bbf7d0] rounded-xl px-4 py-2 text-center">
            <p className="text-[#15803d] font-bold text-lg">{okDocs}</p>
            <p className="text-[#15803d] text-xs">Validés</p>
          </div>
        </div>
        <LangSwitch />
      </header>

      {/* Tabs */}
      <div className="flex gap-1 px-8 pt-5 bg-white border-b border-[#E5E0D8]">
        {[
          { key: 'documents', label: 'Documents déposés' },
          { key: 'rules',     label: 'Règles de cohérence' },
          { key: 'copilote',  label: 'Questions copilote' },
          { key: 'report',    label: 'Rapport & Grille' },
        ].map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-5 py-2.5 text-sm font-medium transition-all border-b-2 -mb-px
              ${tab === t.key ? 'text-[#F25C19] border-[#F25C19]' : 'text-[#6B7280] border-transparent hover:text-[#111827]'}`}>
            {t.label}
          </button>
        ))}
      </div>

      <main className="flex-1 px-8 pb-10 pt-6 max-w-5xl mx-auto w-full">

        {/* == TAB : Documents == */}
        {tab === 'documents' && (
          <div className="space-y-6">

            {/* Fiche de contexte */}
            {ficheContexte ? (
              <div className="bg-[#F25C19]/5 border border-[#F25C19]/20 rounded-2xl overflow-hidden">
                <div className="px-6 py-3 border-b border-[#F25C19]/15 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle size={15} className="text-[#F25C19]" />
                    <span className="text-[#F25C19] font-semibold text-sm">Fiche de contexte — déclarée par le client</span>
                  </div>
                  <span className="text-[#9CA3AF] text-xs">Confirmée le {ficheContexte._confirmedAt}</span>
                </div>
                <div className="px-6 py-4 grid grid-cols-2 gap-x-8 gap-y-2">
                  {Object.entries(ficheContexte)
                    .filter(([k]) => k !== '_confirmedAt')
                    .map(([k, v]) => (
                      <div key={k} className="flex gap-2 text-sm">
                        <span className="text-[#6B7280] shrink-0 w-24">{k} :</span>
                        <span className="text-[#111827]">{v}</span>
                      </div>
                    ))}
                </div>
              </div>
            ) : (
              <div className="bg-[#F6F3EE] border border-[#E5E0D8] rounded-2xl px-6 py-4 flex items-center gap-3">
                <div className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse" />
                <p className="text-[#6B7280] text-sm">En attente de la fiche de contexte — le client n'a pas encore complété le copilote.</p>
              </div>
            )}

            {/* Carte des preuves reliées */}
            <TwinMap jumeau={jumeau} alertes={alerts} />

            {/* Registre documentaire */}            <div className="bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E5E0D8] flex items-center justify-between">
                <span className="text-[#111827] font-semibold">Registre documentaire</span>
                <span className="text-[#6B7280] text-sm">{documents.length} document(s)</span>
              </div>
              <div className="divide-y divide-[#E5E0D8]">
                {documents.length === 0 ? (
                  <div className="px-6 py-8 flex flex-col items-center gap-3 text-center">
                    <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center">
                      <FileText size={20} className="text-[#9CA3AF]" />
                    </div>
                    <p className="text-[#9CA3AF] text-sm">Aucun document déposé pour le moment.</p>
                  </div>
                ) : (
                  <>
                    {documents.map((d, i) => {
                      const score      = d.score ?? 0
                      const isOk       = d.status === 'ok' || d.status === 'analysé'
                      const isSelected = selectedDoc?.name === d.name

                      return (
                        <div key={i}
                          className={`flex items-center gap-4 px-5 py-3 hover:bg-[#F6F3EE] cursor-pointer transition-colors ${isSelected ? 'bg-[#F25C19]/5' : ''}`}
                          onClick={() => setSelectedDoc(isSelected ? null : d)}
                        >
                          <FileText size={14} className={`shrink-0 ${isSelected ? 'text-[#F25C19]' : 'text-[#F25C19]/60'}`} />
                          <div className="flex-1 min-w-0">
                            <p className="text-[#111827] text-sm truncate">{d.name}</p>
                            <p className="text-[#6B7280] text-xs mt-0.5 truncate">{d.fields_summary || d.fields || '—'}</p>
                          </div>
                          <span className="text-[#6B7280] text-xs shrink-0 w-32 text-center">{d.type || '—'}</span>
                          {score > 0 ? (
                            <div className="flex items-center gap-2 shrink-0">
                              <div className="w-14 h-1.5 bg-white/10 rounded-full overflow-hidden">
                                <div className={`h-full rounded-full ${score >= 90 ? 'bg-green-400' : score >= 70 ? 'bg-yellow-400' : 'bg-red-400'}`}
                                  style={{ width: `${score}%` }} />
                              </div>
                              <span className="text-[#6B7280] text-xs">{score}%</span>
                            </div>
                          ) : <span className="text-[#9CA3AF] text-xs w-20 shrink-0">—</span>}
                          <span className={`text-xs px-2.5 py-1 rounded-full font-medium shrink-0
                            ${isOk ? 'bg-[#f0fdf4] text-[#15803d]' : 'bg-[#fffbeb] text-[#b45309]'}`}>
                            {isOk ? '● Passé' : '● À examiner'}
                          </span>
                          <Info size={13} className={`shrink-0 transition-colors ${isSelected ? 'text-[#F25C19]' : 'text-[#9CA3AF]'}`} />
                        </div>
                      )
                    })}
                  </>
                )}
              </div>
            </div>

            {/* Demander des documents */}
            <div className="bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E5E0D8] flex items-center gap-2">
                <FolderPlus size={16} className="text-[#F25C19]" />
                <span className="text-[#111827] font-semibold">Demander des documents au client</span>
              </div>
              <div className="px-6 py-5 space-y-4">
                <p className="text-[#6B7280] text-sm">Les demandes apparaissent immédiatement dans l'espace client comme notification.</p>
                <div className="flex gap-3">
                  <div className="flex-1 space-y-2">
                    <input
                      value={newDocType}
                      onChange={e => setNewDocType(e.target.value)}
                      placeholder="Type de document requis (ex : Avenant au contrat Tech Solutions)"
                      className="w-full bg-white border border-[#E5E0D8] rounded-xl px-4 py-2.5 text-[#111827] placeholder-[#9CA3AF] text-sm outline-none focus:border-[#F25C19] focus:ring-1 focus:ring-[#F25C19]"
                    />
                    <input
                      value={newDocNote}
                      onChange={e => setNewDocNote(e.target.value)}
                      placeholder="Note pour le client (optionnel)"
                      className="w-full bg-white border border-[#E5E0D8] rounded-xl px-4 py-2.5 text-[#111827] placeholder-[#9CA3AF] text-sm outline-none focus:border-[#F25C19] focus:ring-1 focus:ring-[#F25C19]"
                    />
                  </div>
                  <button
                    onClick={addRequiredDoc}
                    className="flex items-center gap-2 px-5 py-2.5 bg-[#F25C19] hover:bg-[#D84A10] text-[#111827] rounded-xl text-sm font-medium transition-colors self-start"
                  >
                    <Send size={15} /> Envoyer
                  </button>
                </div>

                {requiredDocs.length > 0 && (
                  <div className="border border-[#E5E0D8] rounded-xl overflow-hidden mt-2">
                    <div className="px-4 py-2 bg-white border-b border-[#E5E0D8]">
                      <span className="text-[#6B7280] text-xs font-medium uppercase tracking-wide">Demandes envoyées</span>
                    </div>
                    {requiredDocs.map(d => (
                      <div key={d.id} className="flex items-start gap-3 px-4 py-3 border-b border-[#E5E0D8] last:border-0">
                        <Bell size={14} className="text-[#F25C19] mt-0.5 shrink-0" />
                        <div className="flex-1">
                          <p className="text-[#111827] text-sm font-medium">{d.type}</p>
                          {d.note && <p className="text-[#6B7280] text-xs mt-0.5">{d.note}</p>}
                        </div>
                        <button onClick={() => removeRequiredDoc(d.id)} className="text-[#9CA3AF] hover:text-[#b91c1c] transition-colors">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Alertes */}
            <div className="bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E5E0D8] flex items-center justify-between">
                <span className="text-[#111827] font-semibold">Alertes</span>
                {totalAlertes > 0 && (
                  <span className="text-xs bg-[#fffbeb] text-[#b45309] px-2.5 py-1 rounded-full font-medium">
                    {totalAlertes} alerte(s)
                  </span>
                )}
              </div>
              {/* Bouton de vérification — toujours visible si des documents sont présents */}
              {documents.length > 0 && (
                <div className="px-6 pt-4 pb-2 flex items-center justify-between border-b border-[#E5E0D8]">
                  <p className="text-[#6B7280] text-xs">
                    {alerts.length > 0
                      ? `Dernière vérification : ${alerts.length} alerte(s). Relancez pour une analyse fraîche.`
                      : 'Aucune vérification effectuée — lancez l\'analyse de cohérence.'}
                  </p>
                  <button onClick={lancerVerification}
                    className="flex items-center gap-2 px-4 py-2 bg-[#F25C19] hover:bg-[#D84A10] text-white rounded-xl text-sm font-medium transition-colors shrink-0">
                    <ShieldCheck size={15} /> Lancer la vérification de cohérence
                  </button>
                </div>
              )}

            {alerts.length === 0 ? (
                <div className="px-6 py-5 space-y-4">

                  {/* Fichiers non lisibles (images/scans) → vraies alertes */}
                  {imageFiles.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[#6B7280] text-xs uppercase tracking-wide font-medium">Fichiers non lisibles — extraction impossible</p>
                      {imageFiles.map((d, i) => (
                        <div key={i} className="flex items-start gap-3 bg-[#fdecec] border border-[#b91c1c]/20 rounded-xl px-4 py-3">
                          <AlertTriangle size={14} className="text-[#b91c1c] mt-0.5 shrink-0" />
                          <div>
                            <p className="text-[#111827] text-sm font-medium">{d.name}</p>
                            <p className="text-[#6B7280] text-xs mt-0.5">Aucune information n'a pu être extraite de ce fichier (image / scan). Le client a été notifié de redéposer ce document en PDF texte ou Word.</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Fichiers extraction échouée (Cas 3b) → alertes */}
                  {failedDocs.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[#6B7280] text-xs uppercase tracking-wide font-medium">Fichiers avec extraction échouée</p>
                      {failedDocs.map((d, i) => (
                        <div key={i} className="flex items-start gap-3 bg-[#fdecec] border border-[#b91c1c]/20 rounded-xl px-4 py-3">
                          <AlertTriangle size={14} className="text-[#b91c1c] mt-0.5 shrink-0" />
                          <div>
                            <p className="text-[#111827] text-sm font-medium">{d.name}</p>
                            <p className="text-[#6B7280] text-xs mt-0.5">Le contenu de ce fichier n'a pas pu être extrait. Vérifiez que le fichier n'est pas corrompu ou protégé, et demandez au client de le redéposer.</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Fichiers type inconnu (Cas 2) → information, pas une alerte */}
                  {unknownTypeDocs.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[#6B7280] text-xs uppercase tracking-wide font-medium">Fichiers à classifier manuellement</p>
                      {unknownTypeDocs.map((d, i) => (
                        <div key={i} className="flex items-start gap-3 bg-[#FFF3ED] border border-[#FDDCC4] rounded-xl px-4 py-3">
                          <Info size={14} className="text-[#F25C19] mt-0.5 shrink-0" />
                          <div>
                            <p className="text-[#111827] text-sm font-medium">{d.name}</p>
                            <p className="text-[#6B7280] text-xs mt-0.5">Les informations ont été extraites mais le type de ce document n'a pas pu être reconnu automatiquement. Vérifiez et classifiez-le manuellement si nécessaire.</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {documents.length === 0 && (
                    <div className="flex flex-col items-center gap-2 text-center py-4">
                      <p className="text-[#9CA3AF] text-sm">Aucun document déposé — la vérification de cohérence n'est pas disponible.</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-[#E5E0D8]">
                  {alerts.map(a => (
                    <div key={a.id} className={`px-6 py-4 ${a.status === 'resolved' ? 'opacity-40' : ''}`}>
                      <div className="flex items-start gap-3 cursor-pointer"
                        onClick={() => setExpandedAlert(expandedAlert === a.id ? null : a.id)}>
                        <AlertTriangle size={16} className={`mt-0.5 shrink-0 ${a.severity === 'high' ? 'text-[#b91c1c]' : 'text-[#b45309]'}`} />
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[#111827] font-medium text-sm">{a.rule}</span>
                            <div className="flex items-center gap-2">
                              <span className={`text-xs px-2 py-0.5 rounded-full
                                ${a.status === 'resolved' ? 'bg-[#f0fdf4] text-[#15803d]'
                                  : a.severity === 'high' ? 'bg-[#fdecec] text-[#b91c1c]'
                                  : 'bg-[#fffbeb] text-[#b45309]'}`}>
                                {a.status === 'resolved' ? 'Résolu' : a.severity === 'high' ? 'Critique' : 'Moyen'}
                              </span>
                              {expandedAlert === a.id
                                ? <ChevronUp size={14} className="text-[#6B7280]" />
                                : <ChevronDown size={14} className="text-[#6B7280]" />}
                            </div>
                          </div>
                          <p className="text-[#6B7280] text-xs mt-0.5 line-clamp-1">{a.description}</p>
                        </div>
                      </div>
                      {expandedAlert === a.id && (
                        <div className="mt-4 ml-7 space-y-3">
                          <p className="text-[#6B7280] text-sm leading-relaxed">{a.description}</p>
                          <div className="flex flex-wrap gap-2">
                            {a.sources.map(s => (
                              <span key={s} className="bg-[#F25C19]/10 border border-[#F25C19]/20 text-[#F25C19] text-xs px-2.5 py-1 rounded-lg">{s}</span>
                            ))}
                          </div>
                          {a.status === 'open' && (
                            <div className="flex flex-col gap-2 pt-1">
                              <div className="flex gap-2">
                                <button onClick={() => resolveAlert(a.id)}
                                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#f0fdf4] text-[#15803d] rounded-lg text-xs font-medium hover:bg-[#dcfce7] transition-colors">
                                  <CheckCircle size={13} /> Marquer résolu
                                </button>
                                <button
                                  onClick={() => {
                                    if (demandeAlerte === a.id) {
                                      setDemandeAlerte(null)
                                      setDemandeNote('')
                                    } else {
                                      setDemandeAlerte(a.id)
                                      setDemandeNote(a.regle || '')
                                    }
                                  }}
                                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#FFF3ED] text-[#F25C19] border border-[#F25C19]/20 rounded-lg text-xs font-medium hover:bg-[#FFE8D6] transition-colors">
                                  <FolderPlus size={13} /> Demander une pièce
                                </button>
                              </div>
                              {demandeAlerte === a.id && (
                                <div className="mt-1 flex gap-2 items-center bg-[#FFF3ED] border border-[#F25C19]/20 rounded-xl px-3 py-2.5">
                                  <input
                                    value={demandeNote}
                                    onChange={e => setDemandeNote(e.target.value)}
                                    placeholder="Type de document à demander…"
                                    className="flex-1 bg-white border border-[#E5E0D8] rounded-lg px-3 py-1.5 text-[#111827] text-xs outline-none focus:border-[#F25C19]"
                                  />
                                  <button
                                    onClick={() => {
                                      if (!demandeNote.trim() || !client) return
                                      addMessage(client.id, {
                                        from: 'consultant',
                                        type: 'doc_request',
                                        docType: demandeNote.trim(),
                                        note: `Lié à l'alerte : ${a.regle || ''}`,
                                        text: `Le consultant vous demande de déposer : **${demandeNote.trim()}** (suite à l'anomalie détectée : ${a.regle || ''})`,
                                        read: false,
                                      })
                                      const updated = [
                                        ...requiredDocs,
                                        { id: Date.now(), type: demandeNote.trim(), note: `Alerte : ${a.regle || ''}`, done: false },
                                      ]
                                      setLocalRequiredDocs(updated)
                                      setRequiredDocs(client.id, updated)
                                      setDemandeAlerte(null)
                                      setDemandeNote('')
                                    }}
                                    className="flex items-center gap-1 px-3 py-1.5 bg-[#F25C19] hover:bg-[#D84A10] text-white rounded-lg text-xs font-medium transition-colors shrink-0">
                                    <Send size={12} /> Envoyer
                                  </button>
                                  <button onClick={() => { setDemandeAlerte(null); setDemandeNote('') }}
                                    className="text-[#9CA3AF] hover:text-[#111827] transition-colors">
                                    <X size={14} />
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* == TAB : Règles == */}
        {tab === 'rules' && (
          <div className="space-y-6">
            <div className="bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E5E0D8] flex items-center justify-between">
                <span className="text-[#111827] font-semibold">Règles de cohérence CIR</span>
                <span className="text-[#6B7280] text-sm">{rules.filter(r => r.active).length} actives sur {rules.length}</span>
              </div>
              <div className="divide-y divide-[#E5E0D8]">
                {rules.map(r => (
                  <div key={r.id} className="flex items-center gap-4 px-6 py-3.5">
                    <ShieldCheck size={15} className={r.active ? 'text-[#F25C19]' : 'text-[#9CA3AF]'} />
                    <span className={`flex-1 text-sm ${r.active ? 'text-[#111827]' : 'text-[#9CA3AF]'}`}>{r.label}</span>
                    <button onClick={() => toggleRule(r.id)}
                      className={`relative w-10 h-5 rounded-full transition-colors shrink-0 ${r.active ? 'bg-[#F25C19]' : 'bg-white/10'}`}>
                      <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${r.active ? 'left-[22px]' : 'left-0.5'}`} />
                    </button>
                    <button onClick={() => deleteRule(r.id)} className="text-[#9CA3AF] hover:text-[#b91c1c] transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#E5E0D8] rounded-2xl px-6 py-5">
              <p className="text-[#111827] font-medium text-sm mb-3">Ajouter une règle personnalisée</p>
              <div className="flex gap-3">
                <input value={newRule} onChange={e => setNewRule(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addRule()}
                  placeholder="Ex : Chaque rapport technique doit couvrir la même période que le relevé de temps"
                  className="flex-1 bg-white border border-[#E5E0D8] rounded-xl px-4 py-2.5 text-[#111827] placeholder-[#9CA3AF] text-sm outline-none focus:border-[#F25C19] focus:ring-1 focus:ring-[#F25C19]" />
                <button onClick={addRule}
                  className="flex items-center gap-2 px-4 py-2.5 bg-[#F25C19] hover:bg-[#D84A10] text-[#111827] rounded-xl text-sm font-medium transition-colors">
                  <Plus size={16} /> Ajouter
                </button>
              </div>
            </div>

            {/* ── Rapport narratif de cohérence ── */}
            {rapportCoherence ? (
              <div className="bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E5E0D8] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={16} className="text-[#F25C19]" />
                    <span className="text-[#111827] font-semibold">Résultat de la vérification</span>
                  </div>
                  <span className="text-[#9CA3AF] text-xs">{rapportCoherence.date}</span>
                </div>

                {/* Stats rapides */}
                <div className="px-6 py-4 grid grid-cols-4 gap-3 border-b border-[#E5E0D8]">
                  {[
                    { label: 'Analysés',  value: rapportCoherence.stats.analyses,  color: 'text-[#111827]' },
                    { label: 'Anomalies', value: rapportCoherence.stats.anomalies, color: rapportCoherence.stats.anomalies > 0 ? 'text-[#b91c1c]' : 'text-[#15803d]' },
                    { label: 'Validés',   value: rapportCoherence.stats.valides,   color: 'text-[#15803d]' },
                    { label: 'Non lisibles', value: rapportCoherence.stats.echoues, color: rapportCoherence.stats.echoues > 0 ? 'text-[#b45309]' : 'text-[#6B7280]' },
                  ].map(s => (
                    <div key={s.label} className="bg-white rounded-xl px-3 py-2.5 text-center">
                      <p className={`text-lg font-bold ${s.color}`}>{s.value}</p>
                      <p className="text-[#9CA3AF] text-xs mt-0.5">{s.label}</p>
                    </div>
                  ))}
                </div>

                {/* Lignes narratives règle par règle */}
                <div className="px-6 py-4 space-y-3">
                  {rapportCoherence.lignes.map((l, i) => {
                    if (l.type === 'intro') return (
                      <p key={i} className="text-[#6B7280] text-xs italic pb-2 border-b border-[#E5E0D8]">{l.text}</p>
                    )
                    if (l.type === 'conclusion') return (
                      <div key={i} className="mt-3 pt-3 border-t border-[#E5E0D8]">
                        <p className="text-[#111827] text-sm font-medium">{l.text}</p>
                      </div>
                    )
                    const icon  = l.type === 'ok' ? '✓' : l.type === 'critique' ? '✕' : l.type === 'warn' ? '⚠' : '—'
                    const color = l.type === 'ok' ? 'text-[#15803d]' : l.type === 'critique' ? 'text-[#b91c1c]' : l.type === 'warn' ? 'text-[#b45309]' : 'text-[#9CA3AF]'
                    const bg    = l.type === 'ok' ? 'bg-green-500/5 border border-green-500/10' : l.type === 'critique' ? 'bg-[#fdecec] border border-[#b91c1c]/20' : l.type === 'warn' ? 'bg-[#fffbeb] border border-[#b45309]/20' : 'bg-[#F6F3EE] border border-[#E5E0D8]'
                    return (
                      <div key={i} className={`flex items-start gap-3 rounded-xl px-4 py-3 ${bg}`}>
                        <span className={`text-sm font-bold shrink-0 mt-0.5 w-4 ${color}`}>{icon}</span>
                        <div className="flex-1 min-w-0">
                          {l.regle && (
                            <p className={`text-xs font-semibold uppercase tracking-wide mb-1 ${color}`}>{l.regle}</p>
                          )}
                          <p className="text-[#6B7280] text-sm leading-relaxed">{l.text}</p>
                          {l.sources?.length > 0 && (
                            <p className="text-[#9CA3AF] text-xs mt-1">Sources : {l.sources.join(', ')}</p>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div className="bg-[#F6F3EE] border border-[#E5E0D8] rounded-2xl px-6 py-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <ShieldCheck size={16} className="text-[#9CA3AF] shrink-0" />
                  <p className="text-[#9CA3AF] text-sm">La vérification n'a pas encore été lancée pour ce dossier.</p>
                </div>
                {documents.length > 0 && (
                  <button onClick={lancerVerification}
                    className="flex items-center gap-2 px-4 py-2 bg-[#F25C19] hover:bg-[#D84A10] text-white rounded-xl text-sm font-medium transition-colors shrink-0">
                    <ShieldCheck size={15} /> Lancer la vérification
                  </button>
                )}
              </div>
            )}

          </div>
        )}
        {tab === 'copilote' && (
          <div className="space-y-6">
            <div className="bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E5E0D8]">
                <span className="text-[#111827] font-semibold">Questions du copilote</span>
                <p className="text-[#6B7280] text-xs mt-0.5">Ces questions sont posées à tous les clients lors de la déclaration initiale</p>
              </div>
              <div className="divide-y divide-[#E5E0D8]">
                <div className="px-4 py-2 bg-[#F6F3EE]">
                  <p className="text-[#9CA3AF] text-xs uppercase tracking-wide font-medium">Questions standards (non modifiables)</p>
                </div>
                {FIXED_QUESTIONS.map((q, i) => (
                  <div key={i} className="flex items-center gap-3 px-6 py-3">
                    <div className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                      <span className="text-[#6B7280] text-[10px] font-bold">{i + 1}</span>
                    </div>
                    <span className="text-[#6B7280] text-sm flex-1">{q}</span>
                    <span className="text-[#9CA3AF] text-xs">Fixe</span>
                  </div>
                ))}
                {customQuestions.length > 0 && (
                  <>
                    <div className="px-4 py-2 bg-[#F25C19]/5">
                      <p className="text-[#F25C19]/60 text-xs uppercase tracking-wide font-medium">Questions ajoutées par le consultant</p>
                    </div>
                    {customQuestions.map((q, i) => (
                      <div key={q.id} className="flex items-center gap-3 px-6 py-3 bg-[#F25C19]/3">
                        <div className="w-5 h-5 rounded-full bg-[#F25C19]/20 flex items-center justify-center shrink-0">
                          <span className="text-[#F25C19] text-[10px] font-bold">{FIXED_QUESTIONS.length + i + 1}</span>
                        </div>
                        <span className="text-[#111827] text-sm flex-1">{q.text}</span>
                        <button onClick={() => deleteQuestion(q.id)} className="text-[#9CA3AF] hover:text-[#b91c1c] transition-colors">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </>
                )}
              </div>
              <div className="px-6 py-4 border-t border-[#E5E0D8] space-y-2">
                <p className="text-[#6B7280] text-xs">Exemple : "Avez-vous reçu des subventions publiques ?" ou "Le projet a-t-il fait l'objet d'un dépôt de brevet ?"</p>
                <div className="flex gap-3">
                  <input
                    value={newQuestion}
                    onChange={e => setNewQuestion(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && addQuestion()}
                    placeholder="Ajouter une question pour le copilote…"
                    className="flex-1 bg-white border border-[#E5E0D8] rounded-xl px-4 py-2.5 text-[#111827] placeholder-[#9CA3AF] text-sm outline-none focus:border-[#F25C19] focus:ring-1 focus:ring-[#F25C19]"
                  />
                  <button onClick={addQuestion}
                    className="flex items-center gap-2 px-4 py-2.5 bg-[#F25C19] hover:bg-[#D84A10] text-[#111827] rounded-xl text-sm font-medium transition-colors">
                    <Plus size={16} /> Ajouter
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* == TAB : Rapport & Grille == */}
        {tab === 'report' && (() => {
          // ── Données locales pour l'affichage écran ──
          const cas1Docs = documents.filter(d =>
            !d.manualReview && d.status === 'analysé' &&
            d.type !== 'Type inconnu' &&
            d.fields !== 'Extraction échouée' && d.fields_summary !== 'Extraction échouée'
          )
          const cas2Docs = documents.filter(d =>
            !d.manualReview && d.status === 'analysé' &&
            d.type === 'Type inconnu' &&
            d.fields !== 'Extraction échouée' && d.fields_summary !== 'Extraction échouée'
          )
          const cas3Docs = documents.filter(d =>
            d.manualReview === true ||
            d.fields === 'Extraction échouée' || d.fields_summary === 'Extraction échouée'
          )
          const exploitables = [...cas1Docs, ...cas2Docs]
          const alertesOuvertes = alerts.filter(a => a.status === 'open')
          const reglesVerifiees = rules.filter(r => r.active && !alertesOuvertes.find(a => (a.regle || a.rule) === r.label))
          const reglesAnomalies = alertesOuvertes
          const reglesNonVerif  = cas3Docs.length > 0 ? rules.filter(r => r.active).slice(0, 3) : []

          // Catégorisation des liens du jumeau pour l'explication
          const LINK_CATEGORIES = {
            'RH / Temps': ['temps', 'rh', 'personnel', 'salarié', 'relevé'],
            'Finance / Contrat': ['financ', 'contrat', 'facture', 'montant', 'budget'],
            'Projet': ['projet', 'technical', 'rapport', 'technique'],
            'Acteurs': ['prestataire', 'partenaire', 'sous-traitant'],
          }
          const liensParCategorie = {}
          if (jumeau?.liens) {
            jumeau.liens.filter(l => l.lateral && l.label).forEach(l => {
              const from = jumeau.noeuds?.find(n => n.id === l.from)
              const to   = jumeau.noeuds?.find(n => n.id === l.to)
              if (!from || !to) return
              let cat = 'Autres'
              for (const [c, kws] of Object.entries(LINK_CATEGORIES)) {
                if (kws.some(kw => l.label.toLowerCase().includes(kw) || from.label.toLowerCase().includes(kw) || to.label.toLowerCase().includes(kw))) {
                  cat = c; break
                }
              }
              if (!liensParCategorie[cat]) liensParCategorie[cat] = []
              liensParCategorie[cat].push({ from: from.label, to: to.label, label: l.label })
            })
          }

          return (
          <div className="space-y-6">

            {/* ── En-tête du rapport ── */}
            <div className="bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E5E0D8] flex items-center justify-between">
                <div>
                  <span className="text-[#111827] font-semibold text-base">Rapport de cohérence CIR</span>
                  <p className="text-[#6B7280] text-xs mt-0.5">
                    {ficheContexte
                      ? `Projet : ${ficheContexte.Projet || ficheContexte.projet || '—'}  ·  Période : ${ficheContexte.Période || ficheContexte.periode || '—'}`
                      : 'Fiche de contexte non renseignée'}
                    {' · '}{new Date().toLocaleDateString('fr-FR')}
                  </p>
                </div>
                <button onClick={downloadPDF}
                  className="flex items-center gap-2 px-4 py-2 bg-[#F25C19] hover:bg-[#D84A10] text-[#111827] rounded-xl text-sm font-semibold transition-colors shadow-lg shadow-[#F25C19]/20">
                  <Download size={15} /> Télécharger PDF
                </button>
              </div>

              {/* ── Envoi e-mail ── */}
              <div className="px-6 py-4 border-b border-[#E5E0D8] bg-[#F6F3EE]">
                <p className="text-[#6B7280] text-xs font-semibold uppercase tracking-wide mb-2 flex items-center gap-1.5">
                  <Mail size={12} /> Envoyer le rapport par e-mail
                </p>
                <div className="flex gap-2 items-center">
                  <input
                    type="email"
                    value={emailTo}
                    onChange={e => { setEmailTo(e.target.value); setEmailStatus(null) }}
                    placeholder="consultant@leyton.com"
                    className="flex-1 bg-white border border-[#E5E0D8] rounded-xl px-4 py-2 text-[#111827] text-sm placeholder-[#9CA3AF] outline-none focus:border-[#F25C19] focus:ring-1 focus:ring-[#F25C19]"
                  />
                  <button
                    onClick={() => {
                      if (!emailTo.trim()) return
                      const alertesOuvertes = alerts.filter(a => a.status === 'open')
                      const statut = alertesOuvertes.length > 0 ? 'Anomalies détectées' : 'Cohérent'
                      const projetNom = ficheContexte?.Projet || ficheContexte?.projet || 'Non précisé'
                      const periode   = ficheContexte?.Période || ficheContexte?.periode || 'Non précisée'
                      const sujet = encodeURIComponent(`Rapport CIR — ${client.prenom} ${client.nom} — ${projetNom}`)
                      const corps = encodeURIComponent(
`Bonjour,

Veuillez trouver ci-dessous le résumé du rapport de cohérence CIR généré le ${new Date().toLocaleString('fr-FR')}.

Client : ${client.prenom} ${client.nom}
Projet : ${projetNom}
Période : ${periode}
Documents déposés : ${documents.length}
Alertes détectées : ${alertesOuvertes.length}
Statut global : ${statut}

Ce rapport est un outil d'aide à la décision. La décision finale reste humaine.

Cordialement,
CIR Intelligence · LEYTON`
                      )
                      window.location.href = `mailto:${emailTo.trim()}?subject=${sujet}&body=${corps}`
                      setEmailStatus('success')
                    }}
                    disabled={!emailTo.trim()}
                    className="flex items-center gap-2 px-4 py-2 bg-[#111827] hover:bg-[#1f2937] disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl text-sm font-medium transition-colors shrink-0"
                  >
                    <Send size={14} /> Envoyer
                  </button>
                </div>
                {emailStatus === 'success' && (
                  <div className="mt-2 flex items-center gap-2 text-[#15803d] text-xs font-medium">
                    <CheckCircle size={13} />
                    Client mail ouvert — vérifiez votre messagerie et envoyez.
                  </div>
                )}
                <p className="text-[#9CA3AF] text-xs mt-2">
                  Ouvre votre client e-mail (Outlook, Gmail…) avec le rapport pré-rempli.
                </p>
              </div>

              {/* ── KPIs ── */}
              <div className="px-6 pt-5 grid grid-cols-4 gap-3">
                {[
                  { label: 'Total déposés',      value: documents.length,  color: 'text-[#111827]',   bg: 'bg-white border-[#E5E0D8]' },
                  { label: 'Cas 1 — type connu', value: cas1Docs.length,   color: 'text-[#15803d]',   bg: 'bg-green-500/8 border-green-500/20' },
                  { label: 'Cas 2 — inconnu',    value: cas2Docs.length,   color: 'text-[#b45309]',  bg: 'bg-yellow-500/8 border-yellow-500/20' },
                  { label: 'Cas 3 — non lisible',value: cas3Docs.length,   color: 'text-[#b91c1c]',     bg: 'bg-[#fdecec] border-[#b91c1c]/20' },
                ].map(s => (
                  <div key={s.label} className={`rounded-xl px-4 py-3 text-center border ${s.bg}`}>
                    <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                    <p className="text-[#6B7280] text-xs mt-1 leading-tight">{s.label}</p>
                  </div>
                ))}
              </div>

              <div className="px-6 pb-6 pt-5 space-y-8">

                {/* ══ A — BILAN DES DÉPÔTS (Cas 1 / 2 / 3) ══ */}
                <section>
                  <div className="flex items-center gap-2 mb-4">
                    <span className="w-5 h-5 rounded-full bg-[#F25C19] flex items-center justify-center text-[#111827] text-[10px] font-bold shrink-0">A</span>
                    <h3 className="text-[#111827] font-semibold text-sm">Bilan des dépôts</h3>
                  </div>
                  {/* Synthèse rédigée */}
                  <div className="bg-white border border-[#E5E0D8] rounded-xl px-5 py-4 space-y-3">
                    <p className="text-[#111827] text-sm leading-relaxed">
                      {documents.length === 0
                        ? 'Aucun document déposé dans ce dossier.'
                        : (() => {
                          const parts = []
                          if (cas1Docs.length > 0)
                            parts.push(`${cas1Docs.length} document${cas1Docs.length > 1 ? 's' : ''} ont été analysés avec succès et leur type a été reconnu automatiquement (Cas 1)`)
                          if (cas2Docs.length > 0)
                            parts.push(`${cas2Docs.length} document${cas2Docs.length > 1 ? 's' : ''} ont été traités mais leur type n'a pas pu être identifié — une classification manuelle est recommandée (Cas 2)`)
                          if (cas3Docs.length > 0)
                            parts.push(`${cas3Docs.length} fichier${cas3Docs.length > 1 ? 's' : ''} sont illisibles ou leur extraction a échoué et ne peuvent pas être inclus dans l'analyse automatique — une action du client est nécessaire (Cas 3)`)
                          if (parts.length === 0) return `${documents.length} document(s) déposé(s), aucun analysé.`
                          return `Sur les ${documents.length} pièce${documents.length > 1 ? 's' : ''} déposée${documents.length > 1 ? 's' : ''} dans ce dossier, ${parts.join(' ; ')}.`
                        })()
                      }
                    </p>
                    {/* Lignes colorées par cas */}
                    <div className="space-y-2 pt-1">
                      {[
                        { cas: 'Cas 1', docs: cas1Docs, color: 'text-[#15803d]', border: 'border-green-500/20', bg: 'bg-green-500/5', desc: 'Extraction réussie, type reconnu' },
                        { cas: 'Cas 2', docs: cas2Docs, color: 'text-[#b45309]', border: 'border-yellow-500/20', bg: 'bg-[#fffbeb]', desc: 'Extraction réussie, type non reconnu' },
                        { cas: 'Cas 3', docs: cas3Docs, color: 'text-[#b91c1c]', border: 'border-[#b91c1c]/20', bg: 'bg-red-500/5', desc: 'Non lisible ou extraction échouée' },
                      ].filter(r => r.docs.length > 0).map(r => (
                        <div key={r.cas} className={`flex items-start gap-3 rounded-lg border ${r.border} ${r.bg} px-4 py-2.5`}>
                          <span className={`text-xs font-bold shrink-0 mt-0.5 w-10 ${r.color}`}>{r.cas}</span>
                          <div className="flex-1 min-w-0">
                            <span className={`text-xs font-semibold ${r.color}`}>{r.desc}</span>
                            <span className="text-[#9CA3AF] text-xs ml-2">— {r.docs.map(d => d.name).join(', ')}</span>
                          </div>
                          <span className={`text-sm font-bold shrink-0 ${r.color}`}>{r.docs.length}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>

                {/* ══ B — SYNTHÈSE DES INFORMATIONS EXTRAITES (Cas 1 & 2) ══ */}
                <section>
                  <div className="flex items-center gap-2 mb-4">
                    <span className="w-5 h-5 rounded-full bg-[#F25C19] flex items-center justify-center text-[#111827] text-[10px] font-bold shrink-0">B</span>
                    <h3 className="text-[#111827] font-semibold text-sm">Synthèse des informations extraites</h3>
                    <span className="text-[#9CA3AF] text-xs">(Cas 1 & 2)</span>
                  </div>
                  {exploitables.length === 0 ? (
                    <p className="text-[#9CA3AF] text-sm italic px-1">Aucun document exploitable dans ce dossier.</p>
                  ) : (
                    <div className="space-y-3">
                      {exploitables.map((d, i) => {
                        const isCas2 = d.type === 'Type inconnu'
                        const entites = d.entites
                          ? Object.entries(d.entites).filter(([, v]) => v !== null && v !== undefined && v !== '' && String(v).trim() !== '')
                          : []
                        // Construire une phrase de synthèse à partir des entités
                        const buildSynthese = () => {
                          if (d.fields_summary && d.fields_summary !== '—') return d.fields_summary
                          if (d.fields && d.fields !== '—') return d.fields
                          if (entites.length === 0) return null
                          const kv = entites.map(([k, v]) => `${k.replace(/_/g, ' ')} : ${v}`).join(' · ')
                          return kv
                        }
                        const synthese = buildSynthese()
                        return (
                          <div key={i} className={`rounded-xl border overflow-hidden ${isCas2 ? 'border-yellow-500/20' : 'border-[#E5E0D8]'}`}>
                            <div className={`flex items-center justify-between px-4 py-2.5 ${isCas2 ? 'bg-yellow-500/8' : 'bg-white'}`}>
                              <div className="flex items-center gap-2 min-w-0">
                                <FileText size={13} className={`${isCas2 ? 'text-[#b45309]' : 'text-[#15803d]'} shrink-0`} />
                                <span className="text-[#111827] font-semibold text-sm truncate">{d.name}</span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0 ml-3">
                                {d.score > 0 && (
                                  <span className={`text-xs font-medium ${d.score >= 80 ? 'text-[#15803d]' : d.score >= 60 ? 'text-[#b45309]' : 'text-[#b91c1c]'}`}>
                                    {d.score}%
                                  </span>
                                )}
                                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${isCas2 ? 'bg-[#fffbeb] text-[#b45309]' : 'bg-[#f0fdf4] text-[#15803d]'}`}>
                                  {isCas2 ? 'Type inconnu' : d.type}
                                </span>
                              </div>
                            </div>
                            <div className="px-4 py-3 space-y-1.5">
                              {synthese ? (
                                <p className="text-[#374151] text-sm leading-relaxed">{synthese}</p>
                              ) : (
                                <p className="text-[#9CA3AF] text-xs italic">Aucune information structurée extraite.</p>
                              )}
                              {d.anomalie && (
                                <div className="flex items-start gap-2 bg-yellow-500/8 border border-yellow-500/20 rounded-lg px-3 py-2 mt-1">
                                  <AlertTriangle size={12} className="text-[#b45309] shrink-0 mt-0.5" />
                                  <span className="text-[#b45309]/90 text-xs">{d.anomalie}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </section>

                {/* ══ C — CARTE DES PREUVES RELIÉES ══ */}
                <section>
                  <div className="flex items-center gap-2 mb-4">
                    <span className="w-5 h-5 rounded-full bg-[#F25C19] flex items-center justify-center text-[#111827] text-[10px] font-bold shrink-0">C</span>
                    <h3 className="text-[#111827] font-semibold text-sm">Carte des preuves reliées</h3>
                  </div>
                  {!jumeau?.noeuds?.length ? (
                    <p className="text-[#9CA3AF] text-sm italic px-1">Lancez la vérification de cohérence pour établir la carte des preuves.</p>
                  ) : (
                    <div className="space-y-3">
                      {/* Synthèse narrative du réseau */}
                      <div className="bg-[#F25C19]/5 border border-[#F25C19]/15 rounded-xl px-5 py-4">
                        <p className="text-[#374151] text-sm leading-relaxed">
                          {(() => {
                            const nbNoeuds = jumeau.noeuds.filter(n => n.type !== 'projet').length
                            const nbLiens  = jumeau.liens?.filter(l => l.lateral && l.label).length ?? 0
                            const projetLabel = ficheContexte?.Projet || ficheContexte?.projet || 'le projet central'
                            const categs = Object.keys(liensParCategorie)
                            let txt = `Le dossier regroupe ${nbNoeuds} pièce${nbNoeuds > 1 ? 's' : ''} rattachée${nbNoeuds > 1 ? 's' : ''} à « ${projetLabel} ».`
                            if (nbLiens > 0) {
                              txt += ` Ces documents entretiennent ${nbLiens} relation${nbLiens > 1 ? 's' : ''} transversale${nbLiens > 1 ? 's' : ''}`
                              if (categs.length > 0) txt += ` couvrant les dimensions ${categs.join(', ')}`
                              txt += '.'
                            } else {
                              txt += ' Aucun lien transversal n\'a encore été détecté — lancez la vérification de cohérence pour compléter l\'analyse.'
                            }
                            if (cas3Docs.length > 0)
                              txt += ` Les ${cas3Docs.length} fichier${cas3Docs.length > 1 ? 's' : ''} non lisible${cas3Docs.length > 1 ? 's' : ''} (Cas 3) sont exclus de cette carte et ne peuvent pas être reliés automatiquement.`
                            return txt
                          })()}
                        </p>
                      </div>

                      {/* Relations transversales par catégorie (rédigées) */}
                      {Object.keys(liensParCategorie).length > 0 && (
                        <div className="space-y-2">
                          {Object.entries(liensParCategorie).map(([cat, liens]) => (
                            <div key={cat} className="bg-[#F6F3EE] border border-[#E5E0D8] rounded-xl px-4 py-3">
                              <p className="text-[#F25C19] text-xs font-semibold uppercase tracking-wide mb-2">{cat}</p>
                              <p className="text-[#374151] text-sm leading-relaxed">
                                {liens.map((l, i) => (
                                  <span key={i}>
                                    {i > 0 && ' · '}
                                    <span className="text-[#111827] font-medium">{l.from}</span>
                                    <span className="text-[#F25C19]"> → </span>
                                    <span className="text-[#111827] font-medium">{l.to}</span>
                                    <span className="text-[#9CA3AF]"> ({l.label})</span>
                                  </span>
                                ))}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </section>

                {/* ══ D — COHÉRENCE CIR / POINTS DE VIGILANCE / GRILLE DE CONTRÔLE ══ */}
                <section>
                  <div className="flex items-center gap-2 mb-4">
                    <span className="w-5 h-5 rounded-full bg-[#F25C19] flex items-center justify-center text-[#111827] text-[10px] font-bold shrink-0">D</span>
                    <h3 className="text-[#111827] font-semibold text-sm">Cohérence CIR · Points de vigilance · Grille de contrôle</h3>
                  </div>
                  {alerts.length === 0 && cas3Docs.length === 0 && documents.length === 0 ? (
                    <p className="text-[#9CA3AF] text-sm italic px-1">Lancez la vérification depuis l'onglet Documents pour voir les résultats.</p>
                  ) : (
                    <div className="space-y-4">
                      {/* Synthèse narrative des résultats */}
                      <div className="bg-white border border-[#E5E0D8] rounded-xl px-5 py-4">
                        <p className="text-[#374151] text-sm leading-relaxed">
                          {(() => {
                            const nbRegles = rules.filter(r => r.active).length
                            const nbOk = reglesVerifiees.length
                            const nbAno = reglesAnomalies.length
                            if (nbAno === 0 && cas3Docs.length === 0)
                              return `Les ${nbRegles} règle${nbRegles > 1 ? 's' : ''} CIR actives ont été vérifiées et aucune anomalie n'a été détectée. Le dossier est cohérent sur l'ensemble des critères contrôlés.`
                            if (nbAno === 0 && cas3Docs.length > 0)
                              return `Aucune anomalie détectée sur les documents exploitables. ${cas3Docs.length} fichier${cas3Docs.length > 1 ? 's' : ''} non lisible${cas3Docs.length > 1 ? 's' : ''} (Cas 3) empêche${cas3Docs.length > 1 ? 'nt' : ''} une vérification complète de certaines règles — une action du client est requise.`
                            const critiques = reglesAnomalies.filter(a => a.severity === 'high').length
                            const moyens = reglesAnomalies.filter(a => a.severity !== 'high').length
                            let msg = `Sur ${nbRegles} règle${nbRegles > 1 ? 's' : ''} vérifiées, ${nbOk} sont cohérentes et ${nbAno} présentent des points d'attention`
                            if (critiques > 0) msg += ` dont ${critiques} critique${critiques > 1 ? 's' : ''}`
                            if (moyens > 0) msg += ` et ${moyens} de gravité moyenne`
                            msg += '.'
                            if (cas3Docs.length > 0)
                              msg += ` De plus, ${cas3Docs.length} fichier${cas3Docs.length > 1 ? 's' : ''} non lisible${cas3Docs.length > 1 ? 's' : ''} limite${cas3Docs.length > 1 ? 'nt' : ''} la portée de cette analyse.`
                            return msg
                          })()}
                        </p>
                      </div>

                      {/* Points de vigilance (anomalies détectées) */}
                      {reglesAnomalies.length > 0 && (
                        <div className="rounded-xl border border-red-500/15 overflow-hidden">
                          <div className="bg-[#fdecec] px-4 py-2.5 flex items-center gap-2">
                            <AlertTriangle size={12} className="text-[#b91c1c]" />
                            <span className="text-[#b91c1c] text-xs font-semibold uppercase tracking-wide">Points de vigilance</span>
                          </div>
                          <div className="divide-y divide-[#E5E0D8] px-4">
                            {reglesAnomalies.map((a, i) => (
                              <div key={i} className="py-3">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className={`text-xs font-bold ${a.severity === 'high' ? 'text-[#b91c1c]' : 'text-[#b45309]'}`}>
                                    {a.severity === 'high' ? '✕ Critique' : '⚠ Moyen'}
                                  </span>
                                  <span className="text-[#111827] text-sm font-medium">{a.regle || a.rule}</span>
                                </div>
                                <p className="text-[#374151] text-sm leading-relaxed">{a.description}</p>
                                {a.sources?.length > 0 && (
                                  <p className="text-[#9CA3AF] text-xs mt-1">Sources : {a.sources.join(', ')}</p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Règles cohérentes (résumé) */}
                      {reglesVerifiees.length > 0 && (
                        <div className="rounded-xl border border-green-500/10 overflow-hidden">
                          <div className="bg-green-500/5 px-4 py-2.5 flex items-center gap-2">
                            <CheckCircle size={12} className="text-[#15803d]" />
                            <span className="text-[#15803d] text-xs font-semibold uppercase tracking-wide">Règles cohérentes ({reglesVerifiees.length})</span>
                          </div>
                          <div className="px-4 py-3">
                            <p className="text-[#6B7280] text-sm leading-relaxed">
                              {reglesVerifiees.map(r => r.label).join(' · ')}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Avertissement Cas 3 */}
                      {cas3Docs.length > 0 && (
                        <div className="bg-orange-500/5 border border-orange-500/15 rounded-xl px-4 py-3 flex items-start gap-2">
                          <AlertTriangle size={13} className="text-[#F25C19] shrink-0 mt-0.5" />
                          <p className="text-[#F25C19]/80 text-sm leading-relaxed">
                            {cas3Docs.length} fichier{cas3Docs.length > 1 ? 's' : ''} non lisible{cas3Docs.length > 1 ? 's' : ''} exclu{cas3Docs.length > 1 ? 's' : ''} ({cas3Docs.map(d => d.name).join(', ')}) — certaines règles CIR ne peuvent pas être vérifiées complètement tant que ces documents ne sont pas fournis en version lisible.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </section>

                {/* ══ E — DÉCLARATIONS COPILOT (conditionnelle : uniquement si ficheContexte existe) ══ */}
                {ficheContexte && (() => {
                  const entries = Object.entries(ficheContexte).filter(([k]) => k !== '_confirmedAt')
                  const checkCoherence = (k, v) => {
                    const kl = k.toLowerCase(), vl = String(v).toLowerCase()
                    if (kl.includes('projet') || kl.includes('nom')) {
                      const ok = exploitables.some(d => d.type === 'Fiche projet' || (d.fields_summary || '').toLowerCase().includes(vl.slice(0, 10)))
                      return { label: ok ? 'Fiche projet présente' : 'Fiche projet absente', ok }
                    }
                    if (kl.includes('équipe') || kl.includes('salarié')) {
                      const ok = exploitables.some(d => d.type === 'Fiche personnel' || d.type === 'Relevé de temps')
                      return { label: ok ? 'Personnel documenté' : 'Pièces RH manquantes', ok }
                    }
                    if (kl.includes('prestataire')) {
                      const ok = exploitables.some(d => d.type === 'Contrat' || d.type === 'Facture')
                      return { label: ok ? 'Contrat / facture présent' : 'Contrat / facture absent', ok }
                    }
                    if (kl.includes('période') || kl.includes('date')) {
                      return { label: 'Vérification manuelle recommandée', ok: null }
                    }
                    return { label: '—', ok: null }
                  }
                  // Synthèse narrative des déclarations
                  const nbOkDecl = entries.filter(([k, v]) => checkCoherence(k, v).ok === true).length
                  const nbWarnDecl = entries.filter(([k, v]) => checkCoherence(k, v).ok === false).length
                  return (
                    <section>
                      <div className="flex items-center gap-2 mb-4">
                        <span className="w-5 h-5 rounded-full bg-[#F25C19] flex items-center justify-center text-[#111827] text-[10px] font-bold shrink-0">E</span>
                        <h3 className="text-[#111827] font-semibold text-sm">Déclarations Copilot</h3>
                        <span className="text-[#9CA3AF] text-xs">Confirmées le {ficheContexte._confirmedAt}</span>
                      </div>
                      {/* Synthèse narrative */}
                      <div className="bg-[#F25C19]/5 border border-[#F25C19]/15 rounded-xl px-5 py-4 mb-3">
                        <p className="text-[#374151] text-sm leading-relaxed">
                          {(() => {
                            const projetDecl = ficheContexte.Projet || ficheContexte.projet || 'non précisé'
                            const periodeDecl = ficheContexte.Période || ficheContexte.periode || 'non précisée'
                            let msg = `Le client a complété le copilote le ${ficheContexte._confirmedAt || '—'} en déclarant un projet intitulé « ${projetDecl} » sur la période ${periodeDecl}.`
                            if (nbOkDecl > 0 && nbWarnDecl === 0)
                              msg += ` Les déclarations sont cohérentes avec les documents déposés.`
                            else if (nbWarnDecl > 0)
                              msg += ` ${nbWarnDecl} déclaration${nbWarnDecl > 1 ? 's' : ''} appelle${nbWarnDecl > 1 ? 'nt' : ''} une vérification manuelle — les pièces justificatives correspondantes sont absentes ou incomplètes.`
                            else
                              msg += ` La vérification automatique est partielle — une validation manuelle de chaque champ est recommandée.`
                            return msg
                          })()}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E5E0D8] overflow-hidden">
                        <div className="grid grid-cols-[1fr_1fr_160px] bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wide text-[#111827]/30">
                          <span>Champ déclaré</span><span>Valeur</span><span>Cohérence</span>
                        </div>
                        {entries.map(([k, v], i) => {
                          const { label, ok } = checkCoherence(k, v)
                          return (
                            <div key={k} className={`grid grid-cols-[1fr_1fr_160px] px-4 py-2.5 border-t border-[#E5E0D8] items-center gap-2 ${i % 2 === 0 ? 'bg-white' : 'bg-[#F6F3EE]'}`}>
                              <span className="text-[#6B7280] text-sm capitalize">{k}</span>
                              <span className="text-[#374151] text-sm font-medium truncate">{String(v)}</span>
                              <span className={`text-xs font-semibold ${ok === true ? 'text-[#15803d]' : ok === false ? 'text-[#b45309]' : 'text-[#9CA3AF]'}`}>
                                {ok === true ? '✓ ' : ok === false ? '⚠ ' : ''}{label}
                              </span>
                            </div>
                          )
                        })}
                      </div>
                      <p className="text-[#9CA3AF] text-xs mt-2 px-1">Vérification indicative — validation manuelle recommandée pour chaque champ.</p>
                    </section>
                  )
                })()}

              </div>
            </div>

            {/* ── Grille de contrôle (intégrée dans la partie D) ── */}
            <div className="bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E5E0D8] flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#F25C19] flex items-center justify-center text-[#111827] text-[10px] font-bold shrink-0">D</span>
                <span className="text-[#111827] font-semibold">Grille de contrôle</span>
                <span className="text-[#6B7280] text-xs ml-1">— partie D, à remplir par le consultant</span>
              </div>
              <div className="divide-y divide-[#E5E0D8]">
                {rules.filter(r => r.active).map(r => {
                  const alerteLiee = alerts.find(a => (a.regle || a.rule) === r.label && a.status === 'open')
                  const statusActuel = grilleStatus[r.id] || '—'
                  return (
                    <div key={r.id} className="px-6 py-3.5 flex items-center gap-4">
                      <div className="flex-1 flex items-center gap-2 min-w-0">
                        <span className="text-[#111827] text-sm">{r.label}</span>
                        {alerteLiee && !grilleStatus[r.id] && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-[#fdecec] text-[#b91c1c] font-medium shrink-0">
                            {alerteLiee.severity === 'high' ? '⚠ Alerte critique' : '⚠ À vérifier'}
                          </span>
                        )}
                      </div>
                      <select
                        value={statusActuel}
                        onChange={e => setGrilleRow(r.id, 'status', e.target.value)}
                        className={`bg-white border border-[#E5E0D8] rounded-lg px-3 py-1.5 text-sm outline-none cursor-pointer
                          ${statusActuel === 'Validé' || statusActuel === 'Résolu' ? 'text-[#15803d]'
                            : statusActuel === 'Anomalie' ? 'text-[#b91c1c]'
                            : statusActuel === 'À vérifier' ? 'text-[#b45309]'
                            : 'text-[#6B7280]'}`}>
                        {GRILLE_OPTIONS.map(o => <option key={o} value={o} className="bg-[#F6F3EE]">{o}</option>)}
                      </select>
                      <input
                        value={grilleNotes[r.id] || ''}
                        onChange={e => setGrilleRow(r.id, 'note', e.target.value)}
                        placeholder="Note du consultant…"
                        className="w-56 bg-white border border-[#E5E0D8] rounded-lg px-3 py-1.5 text-[#111827] placeholder-[#9CA3AF] text-sm outline-none focus:border-[#F25C19] focus:ring-1 focus:ring-[#F25C19]"
                      />
                    </div>
                  )
                })}

                {/* Lignes libres ajoutées par le consultant */}
                {grilleExtra.map((row, i) => (
                  <div key={row.id} className="px-6 py-3.5 flex items-center gap-4 bg-[#F25C19]/3">
                    <span className="text-[#F25C19]/70 text-sm flex-1 italic">{row.label}</span>
                    <select
                      value={row.status || '—'}
                      onChange={e => setGrilleExtra(prev => prev.map((r, idx) => idx === i ? { ...r, status: e.target.value } : r))}
                      className={`bg-white border border-[#E5E0D8] rounded-lg px-3 py-1.5 text-sm outline-none cursor-pointer
                        ${row.status === 'Validé' ? 'text-[#15803d]' : row.status === 'Anomalie' ? 'text-[#b91c1c]' : row.status === 'À vérifier' ? 'text-[#b45309]' : 'text-[#6B7280]'}`}>
                      {GRILLE_OPTIONS.map(o => <option key={o} value={o} className="bg-[#F6F3EE]">{o}</option>)}
                    </select>
                    <input
                      value={row.note || ''}
                      onChange={e => setGrilleExtra(prev => prev.map((r, idx) => idx === i ? { ...r, note: e.target.value } : r))}
                      placeholder="Note…"
                      className="w-56 bg-white border border-[#E5E0D8] rounded-lg px-3 py-1.5 text-[#111827] placeholder-white/20 text-sm outline-none focus:border-[#F25C19] focus:ring-1 focus:ring-[#F25C19]"
                    />
                    <button onClick={() => setGrilleExtra(prev => prev.filter((_, idx) => idx !== i))}
                      className="text-[#9CA3AF] hover:text-[#b91c1c] transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>

              {/* Ajouter une ligne libre */}
              <div className="px-6 py-4 border-t border-[#E5E0D8] flex gap-3">
                <input
                  value={newGrilleLabel}
                  onChange={e => setNewGrilleLabel(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && newGrilleLabel.trim()) {
                      setGrilleExtra(prev => [...prev, { id: Date.now(), label: newGrilleLabel.trim(), status: '—', note: '' }])
                      setNewGrilleLabel('')
                    }
                  }}
                  placeholder="Ajouter une observation personnalisée…"
                  className="flex-1 bg-white border border-[#E5E0D8] rounded-xl px-4 py-2.5 text-[#111827] placeholder-white/20 text-sm outline-none focus:border-[#F25C19] focus:ring-1 focus:ring-[#F25C19]"
                />
                <button
                  onClick={() => {
                    if (!newGrilleLabel.trim()) return
                    setGrilleExtra(prev => [...prev, { id: Date.now(), label: newGrilleLabel.trim(), status: '—', note: '' }])
                    setNewGrilleLabel('')
                  }}
                  className="flex items-center gap-2 px-4 py-2.5 bg-[#F25C19] hover:bg-[#D84A10] text-[#111827] rounded-xl text-sm font-medium transition-colors">
                  <Plus size={15} /> Ajouter
                </button>
              </div>
            </div>

          </div>
        )})()}

      </main>

      {/* Panneau latéral document */}
      {selectedDoc && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="flex-1 bg-black/40" onClick={() => setSelectedDoc(null)} />
          <div className="w-[420px] bg-[#F6F3EE] border-l border-[#E5E0D8] h-full overflow-y-auto flex flex-col">
            <div className="flex items-start justify-between px-6 py-5 border-b border-[#E5E0D8] sticky top-0 bg-[#F6F3EE] z-10">
              <div className="flex-1 min-w-0 mr-4">
                <div className="flex items-center gap-2 mb-1">
                  <FileText size={16} className="text-[#F25C19] shrink-0" />
                  <p className="text-[#111827] font-semibold text-sm truncate">{selectedDoc.name}</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs bg-[#F25C19]/15 text-[#F25C19] px-2 py-0.5 rounded-full font-medium">{selectedDoc.type || 'Type inconnu'}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${(selectedDoc.status === 'ok' || selectedDoc.status === 'analysé') ? 'bg-[#f0fdf4] text-[#15803d]' : 'bg-[#fffbeb] text-[#b45309]'}`}>
                    {(selectedDoc.status === 'ok' || selectedDoc.status === 'analysé') ? '● Contrôle passé' : '● À examiner'}
                  </span>
                </div>
              </div>
              <button onClick={() => setSelectedDoc(null)} className="text-[#9CA3AF] hover:text-white transition-colors shrink-0">
                <X size={18} />
              </button>
            </div>
            <div className="px-6 py-5 space-y-5 flex-1">
              <div>
                <p className="text-[#9CA3AF] text-xs uppercase tracking-wide font-medium mb-2">Score de qualité</p>
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${(selectedDoc.score ?? 0) >= 90 ? 'bg-green-400' : (selectedDoc.score ?? 0) >= 70 ? 'bg-yellow-400' : 'bg-red-400'}`}
                      style={{ width: `${selectedDoc.score ?? 0}%` }} />
                  </div>
                  <span className={`text-sm font-bold ${(selectedDoc.score ?? 0) >= 90 ? 'text-[#15803d]' : (selectedDoc.score ?? 0) >= 70 ? 'text-[#b45309]' : 'text-[#b91c1c]'}`}>
                    {selectedDoc.score ?? 0}%
                  </span>
                </div>
              </div>
              <div>
                <p className="text-[#9CA3AF] text-xs uppercase tracking-wide font-medium mb-2">Informations générales</p>
                <div className="bg-white border border-[#E5E0D8] rounded-xl divide-y divide-[#E5E0D8]">
                  <div className="flex justify-between px-4 py-2.5 text-sm"><span className="text-[#6B7280]">Fichier</span><span className="text-[#111827] font-medium truncate max-w-[220px]">{selectedDoc.name}</span></div>
                  <div className="flex justify-between px-4 py-2.5 text-sm"><span className="text-[#6B7280]">Type</span><span className="text-[#111827] font-medium">{selectedDoc.type || 'Type inconnu'}</span></div>
                  <div className="flex justify-between px-4 py-2.5 text-sm"><span className="text-[#6B7280]">Taille</span><span className="text-[#111827] font-medium">{selectedDoc.size || '—'}</span></div>
                  <div className="flex justify-between px-4 py-2.5 text-sm"><span className="text-[#6B7280]">Statut</span><span className="text-[#111827] font-medium capitalize">{selectedDoc.status || '—'}</span></div>
                </div>
              </div>
              {(selectedDoc.fields_summary || selectedDoc.fields) && (
                <div>
                  <p className="text-[#9CA3AF] text-xs uppercase tracking-wide font-medium mb-2">Résumé extrait</p>
                  <div className="bg-white border border-[#E5E0D8] rounded-xl px-4 py-3">
                    <p className="text-[#111827] text-sm leading-relaxed">{selectedDoc.fields_summary || selectedDoc.fields}</p>
                  </div>
                </div>
              )}
              {selectedDoc.entites && Object.values(selectedDoc.entites).some(v => v !== null && v !== undefined && v !== '') && (
                <div>
                  <p className="text-[#9CA3AF] text-xs uppercase tracking-wide font-medium mb-2">Entités extraites</p>
                  <div className="bg-white border border-[#E5E0D8] rounded-xl divide-y divide-[#E5E0D8]">
                    {Object.entries(selectedDoc.entites)
                      .filter(([, v]) => v !== null && v !== undefined && v !== '')
                      .map(([k, v]) => (
                        <div key={k} className="flex justify-between items-start px-4 py-2.5 gap-4">
                          <span className="text-[#6B7280] text-sm capitalize shrink-0">{k.replace(/_/g, ' ')}</span>
                          <span className="text-[#111827] text-sm font-medium text-right">{String(v)}</span>
                        </div>
                      ))}
                  </div>
                </div>
              )}
              {selectedDoc.anomalie && (
                <div>
                  <p className="text-[#9CA3AF] text-xs uppercase tracking-wide font-medium mb-2">Anomalie détectée</p>
                  <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl px-4 py-3 flex items-start gap-3">
                    <AlertTriangle size={15} className="text-[#b45309] mt-0.5 shrink-0" />
                    <p className="text-[#b45309]/90 text-sm leading-relaxed">{selectedDoc.anomalie}</p>
                  </div>
                </div>
              )}
              {selectedDoc.manualReview && (
                <div className="bg-white border border-[#E5E0D8] rounded-xl px-4 py-3 flex items-start gap-3">
                  <Info size={15} className="text-[#6B7280] mt-0.5 shrink-0" />
                  <p className="text-[#6B7280] text-sm">Image ou scan — vérification manuelle requise.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
