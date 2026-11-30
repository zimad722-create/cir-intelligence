import * as XLSX from 'xlsx'

// ── Configuration ─────────────────────────────────────────────────────────────

const FLASK_URL    = 'http://localhost:5000/analyze'

// Groq — fallback si Flask indisponible
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions'
const API_KEYS     = [
  import.meta.env.VITE_GROQ_API_KEY_STEP3,
  import.meta.env.VITE_GROQ_API_KEY_STEP3_B,
]
const MODEL        = 'qwen/qwen3.8-27b'

// Rotation des clés Groq
let keyIndex = 0
const lastCallTimes = API_KEYS.map(() => 0)
const DELAY = 4000

const sleep = ms => new Promise(res => setTimeout(res, ms))

async function getNextKeyWithDelay() {
  const idx = keyIndex % API_KEYS.length
  keyIndex++
  const now     = Date.now()
  const elapsed = now - lastCallTimes[idx]
  if (elapsed < DELAY) await sleep(DELAY - elapsed)
  lastCallTimes[idx] = Date.now()
  return API_KEYS[idx]
}

// ── Vérification Flask disponible ─────────────────────────────────────────────

let flaskAvailable = null // null = pas encore testé

async function checkFlask() {
  if (flaskAvailable !== null) return flaskAvailable
  try {
    const res = await fetch('http://localhost:5000/health', {
      signal: AbortSignal.timeout(2000),
    })
    flaskAvailable = res.ok
  } catch {
    flaskAvailable = false
  }
  console.log(flaskAvailable
    ? '✅ Flask local détecté — analyse sans API Groq'
    : '⚠️  Flask non disponible — fallback sur Groq'
  )
  return flaskAvailable
}

// ── Analyse via Flask (modèle local) ──────────────────────────────────────────

async function analyzeWithFlask(fileObject) {
  const formData = new FormData()
  formData.append('file', fileObject)

  const response = await fetch(FLASK_URL, {
    method: 'POST',
    body: formData,
    signal: AbortSignal.timeout(10000),
  })

  if (!response.ok) throw new Error('Flask error ' + response.status)

  const result = await response.json()
  return {
    type:           result.type,
    entites:        result.entites        || {},
    fields:         result.fields_summary || '—',
    fields_summary: result.fields_summary || '—',
    score:          result.score          || 50,
    anomalie:       result.anomalie       || null,
    manualReview:   result.manualReview   || false,
    source:         'flask',
  }
}

// ── Schémas Groq (fallback) ───────────────────────────────────────────────────

const SYSTEM_PROMPT = `Tu es un expert CIR français. Réponds UNIQUEMENT en JSON valide strict, sans markdown, sans commentaire.`

function buildUserPrompt(fileName, text) {
  return `Fichier: ${fileName}

Contenu (extrait):
${text.slice(0, 2500)}

Détermine le type parmi: Relevé de temps | Bulletin de paie | Fiche personnel | Contrat | Facture | Fiche projet | Rapport technique | Tableau financier | Type inconnu

Extrais les champs clés selon le type.

Réponds avec ce JSON (adapte "entites" au type trouvé):
{"type":"...","entites":{"champ1":"valeur1","champ2":"valeur2"},"fields_summary":"résumé en une phrase","score":85,"anomalie":null}`
}

function cleanJSON(raw) {
  raw = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
  raw = raw.replace(/<think>[\s\S]*?<\/think>/g, '').trim()
  const start = raw.indexOf('{')
  const end   = raw.lastIndexOf('}')
  if (start !== -1 && end !== -1) return raw.slice(start, end + 1)
  return raw
}

// ── Extraction texte locale (pour fallback Groq) ──────────────────────────────

export async function extractText(file) {
  const ext = file.name.split('.').pop().toLowerCase()
  if (ext === 'pdf')                                    return extractFromPDF(file)
  if (ext === 'docx' || ext === 'doc')                  return extractFromWord(file)
  if (ext === 'xlsx' || ext === 'xls')                  return extractFromExcel(file)
  if (['png','jpg','jpeg','gif','webp'].includes(ext))  return null
  return null
}

async function extractFromPDF(file) {
  try {
    const pdfjsLib = await import('pdfjs-dist')
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.mjs',
      import.meta.url
    ).toString()
    const arrayBuffer = await file.arrayBuffer()
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
    const maxPages = Math.min(pdf.numPages, 4)
    let text = ''
    for (let i = 1; i <= maxPages; i++) {
      const page    = await pdf.getPage(i)
      const content = await page.getTextContent()
      text += content.items.map(item => item.str).join(' ') + '\n'
    }
    return text.trim().slice(0, 3000)
  } catch { return null }
}

async function extractFromWord(file) {
  try {
    const mammoth     = await import('mammoth')
    const arrayBuffer = await file.arrayBuffer()
    const result      = await mammoth.extractRawText({ arrayBuffer })
    return result.value.trim().slice(0, 3000)
  } catch { return null }
}

function extractFromExcel(file) {
  return new Promise(resolve => {
    const reader = new FileReader()
    reader.onload = e => {
      try {
        const workbook = XLSX.read(e.target.result, { type: 'binary' })
        let text = ''
        workbook.SheetNames.slice(0, 2).forEach(name => {
          text += XLSX.utils.sheet_to_csv(workbook.Sheets[name]) + '\n'
        })
        resolve(text.trim().slice(0, 3000))
      } catch { resolve(null) }
    }
    reader.readAsBinaryString(file)
  })
}

// ── Analyse via Groq (fallback) ───────────────────────────────────────────────

async function analyzeWithGroq(text, fileName) {
  try {
    const apiKey = await getNextKeyWithDelay()

    const response = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user',   content: buildUserPrompt(fileName, text) },
        ],
        temperature: 0.1,
        max_tokens:  600,
      }),
    })

    if (!response.ok) throw new Error('API error')

    const data   = await response.json()
    const raw    = cleanJSON(data.choices[0].message.content.trim())
    const result = JSON.parse(raw)

    const type    = result.type    || 'Type inconnu'
    const entites = result.entites || {}

    const summary = result.fields_summary
      || Object.entries(entites)
           .filter(([, v]) => v !== null && v !== undefined)
           .slice(0, 5)
           .map(([k, v]) => `${k}: ${v}`)
           .join(', ')
      || '—'

    return {
      type,
      entites,
      fields:         summary,
      fields_summary: summary,
      score:          typeof result.score === 'number' ? result.score : 50,
      anomalie:       result.anomalie || null,
      source:         'groq',
    }
  } catch {
    return {
      type:           'Type inconnu',
      entites:        {},
      fields:         'Extraction échouée',
      fields_summary: 'Extraction échouée',
      score:          50,
      anomalie:       "Le document n'a pas pu être analysé automatiquement.",
    }
  }
}

// ── Fonction principale ───────────────────────────────────────────────────────

export async function analyzeDocument(text, fileName, fileObject) {

  // Image ou fichier illisible
  if (!text && !fileObject) {
    return {
      type:           'Image / Scan',
      fields:         'Analyse manuelle requise',
      fields_summary: 'Analyse manuelle requise',
      entites:        {},
      score:          50,
      anomalie:       null,
      manualReview:   true,
    }
  }

  // ── Essayer Flask en premier ──
  const flask = await checkFlask()

  if (flask && fileObject) {
    try {
      const result = await analyzeWithFlask(fileObject)
      console.log(`[Flask] ${fileName} → ${result.type} (${result.score}%)`)
      return result
    } catch (err) {
      console.warn('[Flask] Erreur, bascule sur Groq :', err.message)
      flaskAvailable = false // désactiver Flask pour les prochains fichiers
    }
  }

  // ── Fallback Groq ──
  if (!text) {
    return {
      type:           'Image / Scan',
      fields:         'Analyse manuelle requise',
      fields_summary: 'Analyse manuelle requise',
      entites:        {},
      score:          50,
      anomalie:       null,
      manualReview:   true,
    }
  }

  console.log(`[Groq] ${fileName} → analyse via API`)
  return analyzeWithGroq(text, fileName)
}

// ── Helpers ───────────────────────────────────────────────────────────────────

export function getDocsByType(documents, type) {
  return documents.filter(d => d.type === type)
}

export function getEntite(doc, key) {
  return doc?.entites?.[key] ?? null
}

export function formatEntites(entites) {
  if (!entites || Object.keys(entites).length === 0) return '—'
  return Object.entries(entites)
    .filter(([, v]) => v !== null && v !== undefined && v !== '')
    .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`)
    .join(' · ')
}
