// ── Service d'envoi d'e-mail via EmailJS ─────────────────────────────────────
import emailjs from '@emailjs/browser'

const SERVICE_ID  = import.meta.env.VITE_EMAILJS_SERVICE_ID
const TEMPLATE_ID = import.meta.env.VITE_EMAILJS_TEMPLATE_ID
const PUBLIC_KEY  = import.meta.env.VITE_EMAILJS_PUBLIC_KEY

/**
 * Envoie le rapport de cohérence par e-mail au destinataire.
 *
 * @param {object} params
 * @param {string} params.toEmail        - Adresse e-mail du destinataire
 * @param {string} params.clientName     - Nom complet du client
 * @param {string} params.projetNom      - Nom du projet déclaré
 * @param {string} params.periode        - Période déclarée
 * @param {number} params.nbDocs         - Nombre de documents déposés
 * @param {number} params.nbAlertes      - Nombre d'alertes ouvertes
 * @param {string} params.statutGlobal   - "Cohérent" | "Anomalies détectées"
 * @param {string} params.senderName     - Nom de l'expéditeur (consultant)
 * @param {string} params.dateEnvoi      - Date de génération du rapport
 * @returns {Promise<{success: boolean, error?: string}>}
 */
export async function envoyerRapportEmail({
  toEmail,
  clientName,
  projetNom,
  periode,
  nbDocs,
  nbAlertes,
  statutGlobal,
  senderName = 'CIR Intelligence · LEYTON',
  dateEnvoi,
}) {
  if (!SERVICE_ID || SERVICE_ID === 'YOUR_SERVICE_ID') {
    return { success: false, error: 'EmailJS non configuré — renseignez les variables VITE_EMAILJS_* dans .env' }
  }

  try {
    await emailjs.send(
      SERVICE_ID,
      TEMPLATE_ID,
      {
        to_email:      toEmail,
        client_name:   clientName,
        projet_nom:    projetNom || 'Non précisé',
        periode:       periode   || 'Non précisée',
        nb_docs:       String(nbDocs   ?? 0),
        nb_alertes:    String(nbAlertes ?? 0),
        statut_global: statutGlobal || (nbAlertes > 0 ? 'Anomalies détectées' : 'Cohérent'),
        sender_name:   senderName,
        date_envoi:    dateEnvoi || new Date().toLocaleString('fr-FR'),
      },
      PUBLIC_KEY,
    )
    return { success: true }
  } catch (err) {
    return { success: false, error: err?.text || err?.message || 'Erreur inconnue EmailJS' }
  }
}

/** Vérifie si EmailJS est configuré (clés non vides) */
export function isEmailJSConfigured() {
  return (
    SERVICE_ID  && SERVICE_ID  !== 'YOUR_SERVICE_ID'  &&
    TEMPLATE_ID && TEMPLATE_ID !== 'YOUR_TEMPLATE_ID' &&
    PUBLIC_KEY  && PUBLIC_KEY  !== 'YOUR_PUBLIC_KEY'
  )
}
