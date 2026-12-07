// ── Store multi-clients — localStorage ───────────────────────────────────────

// ── Hash SHA-256 (Web Crypto API — natif navigateur) ─────────────────────────

export async function hashPassword(password) {
  const encoder = new TextEncoder()
  const data = encoder.encode(password + 'cir_salt_leyton_2025')
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}

export function validatePasswordStrength(password) {
  const errors = []
  if (password.length < 8)            errors.push('8 caractères minimum')
  if (!/[A-Z]/.test(password))        errors.push('1 majuscule minimum')
  if (!/[0-9]/.test(password))        errors.push('1 chiffre minimum')
  if (!/[^a-zA-Z0-9]/.test(password)) errors.push('1 caractère spécial minimum (!@#$...)')
  return errors
}

// ── Clients ──────────────────────────────────────────────────────────────────

export function getClients() {
  try { return JSON.parse(localStorage.getItem('cir_clients') || '[]') }
  catch { return [] }
}

export function saveClients(clients) {
  localStorage.setItem('cir_clients', JSON.stringify(clients))
}

export async function createClient(prenom, nom, email, password) {
  const clients = getClients()
  const existing = clients.find(c => c.email.toLowerCase() === email.toLowerCase())
  if (existing) return { error: 'Un compte existe déjà avec cet email. Connectez-vous.' }

  const passwordHash = await hashPassword(password)
  const client = {
    id: 'client_' + Date.now(),
    prenom,
    nom,
    email: email.toLowerCase(),
    passwordHash,
    createdAt: new Date().toLocaleString('fr-FR'),
    step: 0,
  }
  saveClients([...clients, client])
  saveDossier(client.id, getEmptyDossier())
  return { client }
}

export async function loginClient(email, password) {
  const clients = getClients()
  const client = clients.find(c => c.email.toLowerCase() === email.toLowerCase())
  if (!client) return { error: 'Aucun compte trouvé avec cet email.' }

  // Compatibilité : anciens comptes sans mot de passe
  if (!client.passwordHash) {
    // Mettre à jour avec le mot de passe fourni
    const passwordHash = await hashPassword(password)
    const updated = clients.map(c => c.id === client.id ? { ...c, passwordHash } : c)
    saveClients(updated)
    return { client }
  }

  const passwordHash = await hashPassword(password)
  if (passwordHash !== client.passwordHash) return { error: 'Mot de passe incorrect.' }
  return { client }
}

export function updateClientStep(clientId, step) {
  const clients = getClients().map(c =>
    c.id === clientId ? { ...c, step } : c
  )
  saveClients(clients)
}

// ── Session courante ──────────────────────────────────────────────────────────

export function getCurrentClientId() {
  return localStorage.getItem('cir_current_client') || null
}

export function setCurrentClientId(id) {
  localStorage.setItem('cir_current_client', id)
}

export function clearCurrentClient() {
  localStorage.removeItem('cir_current_client')
}

export function getCurrentClient() {
  const id = getCurrentClientId()
  if (!id) return null
  return getClients().find(c => c.id === id) || null
}

// ── Dossier par client ────────────────────────────────────────────────────────

function getEmptyDossier() {
  return {
    fiche: null,
    chatHistory: [],
    documents: [],
    messages: [],      // messages consultant → client
    requiredDocs: [],  // types de docs demandés par le consultant
  }
}

export function getDossier(clientId) {
  try {
    return JSON.parse(localStorage.getItem(`cir_dossier_${clientId}`) || 'null')
      || getEmptyDossier()
  } catch { return getEmptyDossier() }
}

export function saveDossier(clientId, dossier) {
  localStorage.setItem(`cir_dossier_${clientId}`, JSON.stringify(dossier))
}

// ── Fiche de contexte ─────────────────────────────────────────────────────────

export function getFicheContexte(clientId) {
  return getDossier(clientId).fiche
}

export function saveFicheContexte(clientId, fiche) {
  const dossier = getDossier(clientId)
  dossier.fiche = { ...fiche, _confirmedAt: new Date().toLocaleString('fr-FR') }
  saveDossier(clientId, dossier)
}

// ── Historique du chat copilote ───────────────────────────────────────────────

export function getChatHistory(clientId) {
  return getDossier(clientId).chatHistory || []
}

export function saveChatHistory(clientId, history) {
  const dossier = getDossier(clientId)
  dossier.chatHistory = history
  saveDossier(clientId, dossier)
}

// ── Documents ─────────────────────────────────────────────────────────────────

export function getDocuments(clientId) {
  return getDossier(clientId).documents || []
}

export function saveDocuments(clientId, documents) {
  const dossier = getDossier(clientId)
  dossier.documents = documents
  saveDossier(clientId, dossier)
}

// ── Messages consultant → client ──────────────────────────────────────────────

export function getMessages(clientId) {
  return getDossier(clientId).messages || []
}

export function addMessage(clientId, msg) {
  const dossier = getDossier(clientId)
  dossier.messages = [
    ...dossier.messages,
    { ...msg, id: Date.now(), date: new Date().toLocaleString('fr-FR'), read: false },
  ]
  saveDossier(clientId, dossier)
}

export function markMessageRead(clientId, msgId) {
  const dossier = getDossier(clientId)
  dossier.messages = dossier.messages.map(m =>
    m.id === msgId ? { ...m, read: true } : m
  )
  saveDossier(clientId, dossier)
}

// ── Documents requis (demandes du consultant) ─────────────────────────────────

export function getRequiredDocs(clientId) {
  return getDossier(clientId).requiredDocs || []
}

export function setRequiredDocs(clientId, docs) {
  const dossier = getDossier(clientId)
  dossier.requiredDocs = docs
  saveDossier(clientId, dossier)
}

// ── Questions personnalisées du copilote (globales, gérées par le consultant) ─

export function getCustomQuestions() {
  try { return JSON.parse(localStorage.getItem('cir_custom_questions') || '[]') }
  catch { return [] }
}

export function saveCustomQuestions(questions) {
  localStorage.setItem('cir_custom_questions', JSON.stringify(questions))
}

// ── Jumeau documentaire ───────────────────────────────────────────────────────

export function getJumeau(clientId) {
  return getDossier(clientId).jumeau || null
}

export function saveJumeau(clientId, jumeau) {
  const dossier = getDossier(clientId)
  dossier.jumeau = { ...jumeau, builtAt: new Date().toLocaleString('fr-FR') }
  saveDossier(clientId, dossier)
}

// ── Alertes de cohérence ──────────────────────────────────────────────────────

export function getAlertes(clientId) {
  return getDossier(clientId).alertes || []
}

export function saveAlertes(clientId, alertes) {
  const dossier = getDossier(clientId)
  dossier.alertes = alertes
  saveDossier(clientId, dossier)
}

export function updateAlerteStatus(clientId, alerteId, status) {
  const dossier = getDossier(clientId)
  dossier.alertes = (dossier.alertes || []).map(a =>
    a.id === alerteId ? { ...a, status } : a
  )
  saveDossier(clientId, dossier)
}

// ── Profil d'onboarding ───────────────────────────────────────────────────────

export function getProfil(clientId) {
  return getDossier(clientId).profil || null
}

export function saveProfil(clientId, profil) {
  const dossier = getDossier(clientId)
  dossier.profil = profil
  saveDossier(clientId, dossier)
}

// ── Authentification consultant ───────────────────────────────────────────────

const CONSULTANT_AUTH_KEY = 'cir_consultant_auth'

export function isConsultantPasswordSet() {
  try {
    const data = JSON.parse(localStorage.getItem(CONSULTANT_AUTH_KEY) || 'null')
    return !!(data?.passwordHash)
  } catch { return false }
}

export async function setConsultantPassword(password) {
  const passwordHash = await hashPassword(password)
  localStorage.setItem(CONSULTANT_AUTH_KEY, JSON.stringify({ passwordHash }))
}

export async function verifyConsultantPassword(password) {
  try {
    const data = JSON.parse(localStorage.getItem(CONSULTANT_AUTH_KEY) || 'null')
    if (!data?.passwordHash) return false
    const hash = await hashPassword(password)
    return hash === data.passwordHash
  } catch { return false }
}

export function isConsultantLoggedIn() {
  return sessionStorage.getItem('cir_consultant_session') === 'true'
}

export function setConsultantLoggedIn() {
  sessionStorage.setItem('cir_consultant_session', 'true')
}

export function logoutConsultant() {
  sessionStorage.removeItem('cir_consultant_session')
}
