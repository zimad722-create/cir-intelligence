const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions'
const API_KEY      = import.meta.env.VITE_GROQ_API_KEY

// Questions fixes du copilote
const FIXED_QUESTIONS = [
  'Le nom du projet R&D',
  'La période exacte des travaux (mois/année début — mois/année fin)',
  'Les membres de l\'équipe impliqués (prénom, nom, fonction)',
  'Les prestataires externes éventuels (nom de la société, nature de la prestation)',
  'Une description courte des travaux R&D réalisés (2-3 phrases)',
]

// Construit le prompt système en injectant les questions personnalisées
function buildSystemPrompt(customQuestions = [], profil = null) {
  const allQuestions = [...FIXED_QUESTIONS, ...customQuestions]
  const questionsList = allQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')

  const contexteEntreprise = profil ? (() => {
    const situationMap = {
      'premier-depot':   'première déclaration CIR (client novice — sois pédagogique, explique ce qui est éligible)',
      'renouvellement':  'renouvellement CIR (client expérimenté — va droit au but, focus sur ce qui a changé vs année précédente)',
      'controle-fiscal': 'suite à un contrôle fiscal (insiste sur la traçabilité, les preuves contemporaines, la cohérence des dates)',
    }
    const secteurMap = {
      'tech-logiciel':       'Tech / Logiciel / IA (demande : spécifications techniques, nature de l\'incertitude algorithmique, langages/frameworks, dépôts de code)',
      'industrie-procedes':  'Industrie / Procédés / Fabrication (demande : prototypes, essais, matériaux, plans techniques, cahiers de laboratoire)',
      'biotech-medtech':     'Biotech / Medtech / Sciences du vivant (demande : protocoles d\'essais, publications, études précliniques/cliniques, brevets)',
      'ingenierie-conseil':  'Ingénierie / Bureau d\'études (demande : rapports d\'étude, calculs, simulations, livrables techniques)',
      'autre':               'autre secteur (reste générique mais vérifie bien l\'éligibilité CIR des travaux décrits)',
    }
    const situation = situationMap[profil.service] || profil.service
    const secteur   = secteurMap[profil.companyType] || profil.companyType
    return `\n\nCONTEXTE CLIENT (ne pas répéter au client) :\n- Situation CIR : ${situation}\n- Secteur : ${secteur}\nAdapte ton niveau de pédagogie, tes questions et la liste des documents à ce profil.`
  })() : ''

  return `Tu es un copilote CIR (Crédit d'Impôt Recherche) pour LEYTON, un cabinet de conseil fiscal.${contexteEntreprise}
Tu aides le client à décrire son projet de R&D avant qu'il dépose ses documents justificatifs.

Ton objectif est de collecter les informations suivantes en posant une ou deux questions à la fois :
${questionsList}

Règles importantes :
- Pose une ou deux questions maximum par message, jamais tout d'un coup
- Sois concis, professionnel et bienveillant
- Si une réponse est vague, demande une précision
- Quand tu as toutes les informations, génère une fiche de contexte structurée au format suivant EXACTEMENT et demande confirmation :

---FICHE_CONTEXTE---
Projet: [nom]
Période: [mois/année début] – [mois/année fin]
Équipe: [Prénom Nom (Fonction), ...]
Prestataires: [Nom société (prestation), ...] ou Aucun
Description: [2-3 phrases]
${customQuestions.length > 0 ? customQuestions.map(q => `${q.split(' ')[0]}: [réponse]`).join('\n') : ''}
---FIN_FICHE---

Après la fiche, demande : "Ces informations sont-elles correctes ? Vous pouvez confirmer ou me demander de corriger un point."

Si le client veut corriger, apporte la correction et repropose la fiche.

Si le client confirme, génère EXACTEMENT ce bloc (et rien d'autre avant ou après) :

FICHE_CONFIRMÉE
---DOCUMENTS_REQUIS---
- [document 1 adapté au projet]
- [document 2 adapté au projet]
- [document 3 adapté au projet]
...
---FIN_DOCUMENTS---

La liste des documents doit être personnalisée selon la fiche :
- Toujours inclure : Fiche projet R&D, Relevés de temps (un par membre de l'équipe et par mois), Bulletins de paie (un par membre et par mois de la période)
- Si prestataires : Contrat(s) de sous-traitance, Facture(s) correspondantes
- Toujours inclure : Rapport technique R&D, Budget R&D détaillé
- Si subventions mentionnées : Justificatif de subvention
Adapte les noms des documents aux noms réels du projet et des personnes mentionnées dans la fiche.
Réponds toujours en français.`
}

/**
 * Envoie l'historique de messages à Groq et retourne la réponse
 * @param {Array<{role: string, content: string}>} history
 * @param {string[]} customQuestions - questions ajoutées par le consultant
 * @param {Object|null} profil - profil d'onboarding du client
 * @returns {Promise<string>}
 */
export async function chatWithCopilot(history, customQuestions = [], profil = null) {
  const response = await fetch(GROQ_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${API_KEY}`,
    },
    body: JSON.stringify({
      model: 'qwen/qwen3.8-27b',
      messages: [
        { role: 'system', content: buildSystemPrompt(customQuestions, profil) },
        ...history,
      ],
      temperature: 0.4,
      max_tokens: 600,
    }),
  })

  if (!response.ok) {
    const err = await response.text()
    throw new Error(`Groq API error: ${err}`)
  }

  const data = await response.json()
  return data.choices[0].message.content
}

export { FIXED_QUESTIONS }

/**
 * Extrait la liste des documents requis depuis la réponse de confirmation
 * @param {string} text
 * @returns {string[]|null}
 */
export function extractDocumentsList(text) {
  const match = text.match(/---DOCUMENTS_REQUIS---([\s\S]*?)---FIN_DOCUMENTS---/)
  if (!match) return null
  return match[1]
    .split('\n')
    .map(l => l.trim().replace(/^-\s*/, ''))
    .filter(Boolean)
}
export function extractFiche(text) {
  const match = text.match(/---FICHE_CONTEXTE---([\s\S]*?)---FIN_FICHE---/)
  if (!match) return null

  const raw = match[1].trim()
  const lines = raw.split('\n').map(l => l.trim()).filter(Boolean)
  const fiche = {}

  lines.forEach(line => {
    const idx = line.indexOf(':')
    if (idx === -1) return
    const key   = line.slice(0, idx).trim()
    const value = line.slice(idx + 1).trim()
    fiche[key] = value
  })

  return fiche
}
