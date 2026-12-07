// ── Jumeau documentaire — construction et vérification des règles ─────────────
// Zéro appel API — tout en JavaScript pur

// ── Helpers ───────────────────────────────────────────────────────────────────

function normalize(str) {
  if (!str) return ''
  return str.toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, '').trim()
}

function similar(a, b) {
  if (!a || !b) return false
  const na = normalize(a)
  const nb = normalize(b)
  if (na === nb) return true
  if (na.includes(nb) || nb.includes(na)) return true
  return false
}

function getE(doc, key) {
  return doc?.entites?.[key] ?? null
}

function uid() {
  return Math.random().toString(36).slice(2, 9)
}

// ── Mots-clés CIR/R&D légitimes ──────────────────────────────────────────────
const RD_KEYWORDS = [
  'recherche','développement','innovation','prototype','algorithme','modèle','test',
  'expérimentation','analyse','conception','architecture','traitement','données',
  'intelligence','artificielle','machine learning','deep learning','nlp','ocr',
  'optimisation','performance','scalabilité','sécurité','chiffrement','automatisation',
  'intégration','migration','refactoring','api','cloud','microservice','blockchain',
  'iot','capteur','simulation','modélisation','validation','vérification','benchmark',
  'etude','etudes','r&d','rd','scientifique','technologique','cir','crédit','impôt',
  'research','development','software','hardware','firmware','infrastructure',
]

const ABSURD_PATTERNS = [
  /tomate/i, /légume/i, /jardin/i, /cuisinier/i, /recette/i, /restaurant/i,
  /vente/i, /commerce/i, /achat/i, /revente/i, /distribution/i,
  /n'importe/i, /test\s+test/i, /blabla/i, /azerty/i, /lorem/i,
  /je\s+sais\s+pas/i, /aucune\s+idée/i, /rien/i,
]

function isRdRelevant(text) {
  if (!text) return false
  const t = text.toLowerCase()
  return RD_KEYWORDS.some(kw => t.includes(kw))
}

function isAbsurd(text) {
  if (!text) return false
  return ABSURD_PATTERNS.some(p => p.test(text))
}

// Détermine le rôle d'un document vis-à-vis du projet central
function getRoleLabel(doc) {
  const t = doc.type
  if (t === 'Fiche projet')      return 'CADRE & PROTOCOLE'
  if (t === 'Rapport technique') return 'ÉVALUATION / RÉSULTATS'
  if (t === 'Relevé de temps')   return 'IMPUTATION DE TEMPS'
  if (t === 'Bulletin de paie')  return 'COÛT PERSONNEL'
  if (t === 'Fiche personnel')   return 'RESSOURCE HUMAINE'
  if (t === 'Contrat')           return 'ENGAGEMENT CONTRACTUEL'
  if (t === 'Facture')           return 'DÉPENSE / PAIEMENT'
  if (t === 'Tableau financier') return 'BUDGET R&D'
  if (doc.fields_summary) {
    const s = doc.fields_summary.toLowerCase()
    if (s.includes('paiement') || s.includes('virement') || s.includes('montant'))
      return 'FINANCEMENT R&D'
    if (s.includes('rapport') || s.includes('résultat') || s.includes('technique'))
      return 'DOCUMENT TECHNIQUE'
    if (s.includes('contrat') || s.includes('prestation'))
      return 'DOCUMENT CONTRACTUEL'
  }
  return 'DOCUMENT ASSOCIÉ'
}

function getSublabel(doc) {
  const t = doc.type
  if (t === 'Fiche projet')      return 'Fiche projet'
  if (t === 'Rapport technique') return 'Rapport technique'
  if (t === 'Relevé de temps')   return 'Relevé de temps'
  if (t === 'Bulletin de paie')  return 'Bulletin de paie'
  if (t === 'Fiche personnel')   return 'Fiche personnel'
  if (t === 'Contrat')           return 'Contrat'
  if (t === 'Facture')           return 'Facture'
  if (t === 'Tableau financier') return 'Tableau financier'
  return 'Type inconnu'
}

function getLinkDetail(doc) {
  const t = doc.type
  if (t === 'Relevé de temps') {
    const nom    = getE(doc, 'salarie_nom') || getE(doc, 'salarie_prenom')
    const heures = getE(doc, 'heures_totales')
    if (nom && heures) return `${heures}h ${nom}`
    if (heures) return `${heures}h`
    if (nom) return nom
  }
  if (t === 'Facture') {
    const montant  = getE(doc, 'montant_ht') || getE(doc, 'montant_ttc')
    const emetteur = getE(doc, 'emetteur')
    if (montant && emetteur) return `${emetteur} (${montant} €)`
    if (montant) return `${montant} €`
  }
  if (t === 'Contrat') {
    const prest = getE(doc, 'prestataire')
    return prest || null
  }
  if (t === 'Rapport technique') {
    const titre = getE(doc, 'titre')
    return titre ? titre.slice(0, 30) : null
  }
  if (t === 'Fiche projet') {
    const periode = getE(doc, 'periode_debut')
    return periode ? `Période ${periode}` : null
  }
  if (doc.fields_summary) {
    const m = doc.fields_summary.match(/[\d\s]+€/)
    if (m) return m[0].trim()
  }
  return null
}

// ── Construction du jumeau ────────────────────────────────────────────────────

export function buildTwin(documents, fiche) {
  const noeuds = []
  const liens  = []

  const extractedDocs = documents.filter(d => {
    if (d.manualReview) return false
    if (d.status !== 'analysé') return false
    const f = d.fields_summary || d.fields || ''
    if (!f || f === 'Extraction échouée' || f === 'Analyse manuelle requise') return false
    return true
  })

  if (extractedDocs.length === 0) return { noeuds: [], liens: [] }

  let projetNom = fiche?.Projet || fiche?.projet || null
  if (!projetNom) {
    const ficheProj = extractedDocs.find(d => d.type === 'Fiche projet')
    projetNom = getE(ficheProj, 'nom_projet') || 'Projet R&D'
  }

  const projetNode = {
    id:       'projet_central',
    type:     'projet',
    label:    projetNom,
    sublabel: 'Opération R&D',
    sources:  extractedDocs.map(d => d.name),
    statut:   'central',
    entites:  {},
  }
  noeuds.push(projetNode)

  const docNodes = extractedDocs.map(doc => {
    const node = {
      id:            'doc_' + uid(),
      type:          'document',
      docType:       doc.type,
      fileName:      doc.name,
      label:         doc.name,
      sublabel:      getSublabel(doc),
      roleLabel:     getRoleLabel(doc),
      linkDetail:    getLinkDetail(doc),
      sources:       [doc.name],
      entites:       doc.entites || {},
      fields_summary: doc.fields_summary || doc.fields || '',
      score:         doc.score ?? 0,
      statut:        (doc.score ?? 0) >= 70 ? 'ok' : 'warn',
    }
    return { node, doc }
  })

  docNodes.forEach(({ node }) => noeuds.push(node))

  docNodes.forEach(({ node }) => {
    const detail = node.linkDetail
    liens.push({
      from:    node.id,
      to:      projetNode.id,
      label:   node.roleLabel + (detail ? `\n(${detail})` : ''),
      lateral: false,
      toCenter: true,
    })
  })

  function getEntitesDoc(doc) {
    const e = doc.entites || {}
    return {
      projet:       e.projet || e.nom_projet || null,
      orgs:         [e.employeur, e.entreprise, e.emetteur, e.client, e.destinataire, e.prestataire]
                      .filter(Boolean).map(v => normalize(v)),
      personnes:    [e.salarie_nom, e.salarie_prenom, e.nom, e.prenom, e.auteur, e.responsable]
                      .filter(Boolean).map(v => normalize(v)),
      periode:      e.periode_debut || e.periode_fin || e.periode || null,
      montant:      e.montant_ht || e.montant_ttc || e.salaire_brut || null,
      prestataire:  e.prestataire || e.emetteur || null,
      contrat_ref:  e.contrat_ref || e.numero_contrat || null,
    }
  }

  for (let i = 0; i < docNodes.length; i++) {
    for (let j = i + 1; j < docNodes.length; j++) {
      const { node: na, doc: da } = docNodes[i]
      const { node: nb, doc: db } = docNodes[j]
      const ea = getEntitesDoc(da)
      const eb = getEntitesDoc(db)
      const liens_found = []

      if (ea.projet && eb.projet && similar(ea.projet, eb.projet)) {
        liens_found.push(ea.projet.length > 18 ? ea.projet.slice(0, 17) + '…' : ea.projet)
      }

      for (const orgA of ea.orgs) {
        for (const orgB of eb.orgs) {
          if (similar(orgA, orgB) && orgA.length > 2) {
            const orgDisplay = da.entites?.employeur || da.entites?.entreprise || da.entites?.emetteur ||
                               da.entites?.client || da.entites?.destinataire || da.entites?.prestataire ||
                               db.entites?.employeur || db.entites?.entreprise || db.entites?.emetteur || orgA
            const label = orgDisplay.length > 22 ? orgDisplay.slice(0, 21) + '…' : orgDisplay
            if (!liens_found.some(l => similar(l, label))) liens_found.push(label)
            break
          }
        }
        if (liens_found.length > 0) break
      }

      for (const pA of ea.personnes) {
        for (const pB of eb.personnes) {
          if (similar(pA, pB) && pA.length > 2) {
            const pDisplay = da.entites?.salarie_nom || da.entites?.nom || da.entites?.auteur ||
                             db.entites?.salarie_nom || db.entites?.nom || pA
            const label = pDisplay.length > 20 ? pDisplay.slice(0, 19) + '…' : pDisplay
            if (!liens_found.some(l => similar(l, label))) liens_found.push(label)
            break
          }
        }
        if (liens_found.length >= 2) break
      }

      const prestA = da.entites?.prestataire || da.entites?.destinataire
      const prestB = db.entites?.prestataire || db.entites?.destinataire
      const emA    = da.entites?.emetteur
      const emB    = db.entites?.emetteur
      if ((prestA && emB && similar(prestA, emB)) || (prestB && emA && similar(prestB, emA))) {
        const label = 'Financement / Facturation'
        if (!liens_found.some(l => l.includes('Financement'))) liens_found.push(label)
      }

      if (ea.contrat_ref && eb.contrat_ref && similar(ea.contrat_ref, eb.contrat_ref)) {
        const label = 'Contrat ' + ea.contrat_ref.slice(0, 12)
        if (!liens_found.some(l => l.includes('Contrat'))) liens_found.push(label)
      }

      if (liens_found.length === 0 && ea.periode && eb.periode && similar(ea.periode, eb.periode)) {
        liens_found.push('Période ' + ea.periode)
      }

      liens_found.slice(0, 2).forEach(label => {
        liens.push({
          from:     na.id,
          to:       nb.id,
          label,
          lateral:  true,
          toCenter: false,
        })
      })
    }
  }

  return { noeuds, liens }
}

// ── Vérification des règles de cohérence ──────────────────────────────────────
// Croise : fiche copilote × documents × règles métier CIR

export function checkRules(documents, jumeau, fiche) {
  const alertes = []
  let alertId = 1

  function alerte(regle, severity, description, sources) {
    alertes.push({ id: alertId++, regle, severity, description, sources, status: 'open' })
  }

  const byType = (type) => documents.filter(d =>
    d.type === type && d.status === 'analysé' && !d.manualReview &&
    d.fields !== 'Extraction échouée' && d.fields_summary !== 'Extraction échouée'
  )

  // ══════════════════════════════════════════════════════════════
  // BLOC A — Vérification de la fiche copilote (pertinence CIR)
  // ══════════════════════════════════════════════════════════════

  if (!fiche) {
    alerte(
      'Fiche de contexte absente',
      'high',
      'Le client n\'a pas complété le copilote de cadrage. Aucune déclaration de projet R&D n\'est disponible pour vérifier la cohérence avec les documents. La fiche de contexte est obligatoire.',
      []
    )
  } else {
    const projetDeclare = fiche?.Projet || fiche?.projet || ''
    const description   = fiche?.Description || fiche?.description || ''
    const equipe        = fiche?.Équipe || fiche?.equipe || ''
    const prestataires  = fiche?.Prestataires || fiche?.prestataires || ''
    const periode       = fiche?.Période || fiche?.periode || ''

    // A1 — Le projet déclaré est-il R&D ?
    const texteComplet = `${projetDeclare} ${description}`.toLowerCase()
    if (projetDeclare && isAbsurd(texteComplet)) {
      alerte(
        'Pertinence CIR — projet',
        'high',
        `Le projet déclaré "${projetDeclare}" ne semble pas relever d'activités de R&D éligibles au CIR. Les activités commerciales, de vente ou sans caractère scientifique/technologique ne sont pas éligibles.`,
        []
      )
    } else if (projetDeclare && !isRdRelevant(texteComplet) && description.length < 20) {
      alerte(
        'Pertinence CIR — description insuffisante',
        'medium',
        `La description du projet "${projetDeclare}" est trop vague ou incomplète pour justifier l'éligibilité CIR. Une description de 2 à 3 phrases précisant la nature des travaux R&D est requise.`,
        []
      )
    }

    // A2 — Champs obligatoires manquants
    const champsMissing = []
    if (!projetDeclare || projetDeclare.length < 3)   champsMissing.push('Nom du projet')
    if (!periode || periode.length < 4)                champsMissing.push('Période')
    if (!equipe || equipe.length < 3)                  champsMissing.push('Équipe / Personnel')
    if (!description || description.length < 15)       champsMissing.push('Description des travaux')
    if (champsMissing.length > 0) {
      alerte(
        'Fiche de contexte incomplète',
        'medium',
        `La fiche de contexte est incomplète : champs manquants ou insuffisants : ${champsMissing.join(', ')}. Ces informations sont nécessaires pour croiser les déclarations avec les justificatifs.`,
        []
      )
    }

    // A3 — Nom du projet copilote vs TOUS les documents
    // Cherche le nom déclaré dans la fiche projet ET dans tous les autres documents
    if (projetDeclare && projetDeclare.length >= 3) {
      const docsAnalyses = documents.filter(d =>
        d.status === 'analysé' && !d.manualReview &&
        d.fields !== 'Extraction échouée' && d.fields_summary !== 'Extraction échouée'
      )
      if (docsAnalyses.length > 0) {
        // Cherche le nom dans les entités extraites et dans le résumé de tous les docs
        const nomTrouveDansDoc = docsAnalyses.some(d => {
          const nomPossibles = [
            getE(d, 'nom_projet'), getE(d, 'projet'), getE(d, 'intitule'),
            getE(d, 'objet'), getE(d, 'titre'), d.fields_summary || '', d.fields || '',
          ].filter(Boolean)
          return nomPossibles.some(v => similar(v, projetDeclare))
        })
        if (!nomTrouveDansDoc) {
          alerte(
            'Nom de projet introuvable dans les documents',
            'high',
            `Le projet déclaré au copilote "${projetDeclare}" n'a été retrouvé dans aucun des ${docsAnalyses.length} document(s) déposé(s). Soit le nom est différent dans les pièces justificatives, soit les documents concernent un autre projet.`,
            docsAnalyses.map(d => d.name)
          )
        }
      }
    }

    // A4 — Membres d'équipe déclarés vs TOUS les documents RH
    // Vérifie dans relevés de temps, bulletins de paie, fiches personnel et contrats
    if (equipe && equipe.length > 2) {
      const membresEquipe = equipe.split(',').map(m => m.split('(')[0].trim()).filter(Boolean)
      const relevesDeTps  = byType('Relevé de temps')
      const bulletins     = byType('Bulletin de paie')
      const fichesPers    = byType('Fiche personnel')
      const contrats      = byType('Contrat')
      const tousDocsRH    = [...relevesDeTps, ...bulletins, ...fichesPers, ...contrats]

      membresEquipe.forEach(membre => {
        if (membre.length < 2) return

        // Cherche le membre dans n'importe quel document RH
        const trouveRH = tousDocsRH.some(doc => {
          const candidats = [
            getE(doc, 'salarie_nom'), getE(doc, 'salarie_prenom'),
            getE(doc, 'nom'), getE(doc, 'prenom'),
            getE(doc, 'auteur'), getE(doc, 'responsable'),
            getE(doc, 'signataire'),
            doc.fields_summary || '', doc.fields || '',
          ].filter(Boolean)
          return candidats.some(v => similar(membre, v))
        })

        if (!trouveRH) {
          if (tousDocsRH.length > 0) {
            alerte(
              'Intervenant non trouvé dans les documents',
              'high',
              `"${membre}" est déclaré(e) dans l'équipe CIR au copilote mais n'apparaît dans aucun document déposé (relevé de temps, bulletin de paie, fiche personnel, contrat). Cette personne est inconnue des justificatifs.`,
              tousDocsRH.map(r => r.name)
            )
          } else if (relevesDeTps.length === 0 && bulletins.length === 0) {
            alerte(
              'Personnel — membre non justifié',
              'medium',
              `${membre} est déclaré(e) dans l'équipe CIR mais aucun document RH (relevé de temps, bulletin de paie, fiche personnel) n'a été déposé pour le justifier.`,
              []
            )
          }
        }
      })
    }

    // A5 — Prestataires déclarés vs contrats/factures
    if (prestataires && prestataires !== 'Aucun' && prestataires.length > 2) {
      const prestList = prestataires.split(',').map(p => p.split('(')[0].trim()).filter(Boolean)
      const contrats  = byType('Contrat')
      const factures  = byType('Facture')
      prestList.forEach(prest => {
        const dansContrat = contrats.some(c => {
          const p = getE(c, 'prestataire') || c.fields_summary || ''
          return similar(prest, p)
        })
        const dansFact = factures.some(f => {
          const e = getE(f, 'emetteur') || f.fields_summary || ''
          return similar(prest, e)
        })
        if (!dansContrat && !dansFact && prest.length > 2) {
          alerte(
            'Prestataire déclaré — justificatif absent',
            'medium',
            `Le prestataire "${prest}" est déclaré au copilote mais aucun contrat ni facture à son nom n'a été trouvé parmi les documents déposés.`,
            [...contrats.map(c => c.name), ...factures.map(f => f.name)]
          )
        }
      })
    }

    // A6 — Cohérence stricte de la période déclarée vs documents
    // Extrait toutes les années des documents et compare avec la période déclarée
    if (periode && periode.length > 3) {
      const docsAnalyses = documents.filter(d => d.status === 'analysé' && !d.manualReview)

      // Extraire toutes les années présentes dans les documents
      const anneesDocuments = new Set()
      docsAnalyses.forEach(d => {
        const textes = [
          getE(d, 'periode_debut'), getE(d, 'periode_fin'), getE(d, 'periode'),
          getE(d, 'date'), getE(d, 'annee'),
          d.fields_summary || '', d.fields || '',
        ].filter(Boolean).join(' ')
        const matches = textes.match(/\b(19|20)\d{2}\b/g) || []
        matches.forEach(a => anneesDocuments.add(a))
      })

      // Extraire toutes les années de la période déclarée (gère "1977-1989", "2025", "2023 à 2024")
      const anneesPeriodeDeclare = (periode.match(/\b(19|20)\d{2}\b/g) || [])

      if (anneesPeriodeDeclare.length > 0 && docsAnalyses.length > 0 && anneesDocuments.size > 0) {
        // Vérifier si AU MOINS une année déclarée est présente dans les documents
        const aucunMatch = anneesPeriodeDeclare.every(a => !anneesDocuments.has(a))

        if (aucunMatch) {
          const anneesDocs = [...anneesDocuments].sort().join(', ')
          alerte(
            'Incohérence de période — copilote vs documents',
            'high',
            `La période déclarée au copilote (${periode}) est incompatible avec les dates trouvées dans les documents (années détectées : ${anneesDocs}). Cette contradiction est un signal critique pour un contrôle CIR.`,
            docsAnalyses.filter(d => {
              const t = [d.fields_summary, d.fields].filter(Boolean).join(' ')
              return (t.match(/\b(19|20)\d{2}\b/g) || []).length > 0
            }).map(d => d.name)
          )
        }
      } else if (anneesPeriodeDeclare.length === 0 && docsAnalyses.length > 0) {
        // Période déclarée ne contient pas d'année reconnaissable
        alerte(
          'Cohérence des dates — période introuvable',
          'medium',
          `La période déclarée au copilote (${periode}) ne contient pas d'année identifiable. Vérifiez le format (ex : 2024-2025) pour permettre la vérification automatique.`,
          []
        )
      }
    }
  }

  // ══════════════════════════════════════════════════════════════
  // BLOC B — Règles documents × documents (logique existante renforcée)
  // ══════════════════════════════════════════════════════════════

  // B1 — Temps et personnel
  byType('Relevé de temps').forEach(releve => {
    const nomReleve    = getE(releve, 'salarie_nom')
    const projetReleve = getE(releve, 'projet')

    byType('Fiche personnel').forEach(ficheP => {
      const nomFiche    = getE(ficheP, 'nom')
      const affectFiche = getE(ficheP, 'affectation')

      if (similar(nomReleve, nomFiche)) {
        if (affectFiche && projetReleve && !similar(affectFiche, projetReleve)) {
          alerte(
            'Temps et personnel',
            'high',
            `${nomReleve} est rattaché à "${projetReleve}" dans le relevé de temps, mais la fiche personnel indique une affectation à "${affectFiche}".`,
            [releve.name, ficheP.name]
          )
        }
      }
    })

    // Salarié hors équipe déclarée
    if (fiche && (fiche.Équipe || fiche.equipe)) {
      const equipe = fiche.Équipe || fiche.equipe || ''
      const noms = equipe.split(',').map(e => e.split('(')[0].trim())
      if (nomReleve && !noms.some(n => similar(n, nomReleve))) {
        alerte(
          'Salarié non déclaré',
          'medium',
          `${nomReleve} apparaît dans le relevé de temps mais n'a pas été déclaré dans la fiche de contexte du copilote.`,
          [releve.name]
        )
      }
    }
  })

  // B2 — Contrat et facture
  byType('Facture').forEach(facture => {
    const emetteurFact = getE(facture, 'emetteur')
    const montantFact  = getE(facture, 'montant_ht')

    const contratsLies = byType('Contrat').filter(c => similar(getE(c, 'prestataire'), emetteurFact))

    if (emetteurFact && contratsLies.length === 0 && byType('Contrat').length > 0) {
      alerte(
        'Contrat et facture',
        'medium',
        `La facture de "${emetteurFact}" n'a pas de contrat associé parmi les documents déposés. Tout engagement de sous-traitance doit être couvert par un contrat signé.`,
        [facture.name]
      )
    }

    contratsLies.forEach(contrat => {
      const plafond = getE(contrat, 'montant_max')
      if (montantFact && plafond && Number(montantFact) > Number(plafond)) {
        alerte(
          'Contrat et facture',
          'high',
          `La facture ${emetteurFact} (${montantFact} € HT) dépasse le plafond du contrat (${plafond} €). Un avenant est nécessaire.`,
          [facture.name, contrat.name]
        )
      }
    })
  })

  // B3 — Période cohérente
  const ficheProjet = byType('Fiche projet')[0]
  const debutProjet = getE(ficheProjet, 'periode_debut') || (fiche?.Période?.split('–')?.[0]?.trim())
  const finProjet   = getE(ficheProjet, 'periode_fin')   || (fiche?.Période?.split('–')?.[1]?.trim())

  if (debutProjet && finProjet) {
    byType('Relevé de temps').forEach(releve => {
      const periodeReleve = getE(releve, 'periode_debut')
      if (periodeReleve && periodeReleve < debutProjet) {
        alerte(
          'Cohérence des dates',
          'medium',
          `Le relevé "${releve.name}" couvre une période (${periodeReleve}) antérieure au début du projet (${debutProjet}).`,
          [releve.name, ficheProjet?.name].filter(Boolean)
        )
      }
    })
  }

  // B4 — Salaire cohérent
  byType('Bulletin de paie').forEach(bulletin => {
    const salaire     = getE(bulletin, 'salaire_brut')
    const budget      = byType('Tableau financier')[0]
    const totalBudget = getE(budget, 'total_depenses')

    if (salaire && totalBudget) {
      const annuel = Number(salaire) * 12
      if (annuel > Number(totalBudget) * 0.9) {
        alerte(
          'Salaire et budget',
          'medium',
          `Le salaire annuel estimé (${salaire} € × 12 = ${annuel} €) représente plus de 90% du budget R&D total (${totalBudget} €). Vérifiez la cohérence.`,
          [bulletin.name, budget?.name].filter(Boolean)
        )
      }
    }
  })

  // B5 — Temps contemporain
  byType('Relevé de temps').forEach(releve => {
    const anomalie = releve.anomalie || ''
    if (anomalie.toLowerCase().includes('identique') ||
        anomalie.toLowerCase().includes('uniforme') ||
        anomalie.toLowerCase().includes('reconstitu')) {
      alerte(
        'Temps contemporain',
        'medium',
        `Le relevé "${releve.name}" présente des entrées suspectes (${anomalie}). Ce type de relevé peut être signalé lors d'un contrôle fiscal.`,
        [releve.name]
      )
    }
  })

  // ══════════════════════════════════════════════════════════════
  // BLOC C — Pièces manquantes critiques
  // ══════════════════════════════════════════════════════════════

  const typesPresents = new Set(documents.filter(d => d.status === 'analysé').map(d => d.type))
  const piecesRequises = [
    { type: 'Fiche projet',      severity: 'high',   msg: 'La fiche projet R&D est obligatoire pour tout dossier CIR.' },
    { type: 'Relevé de temps',   severity: 'high',   msg: 'Les relevés de temps sont indispensables pour justifier l\'affectation du personnel.' },
    { type: 'Rapport technique', severity: 'medium', msg: 'Le rapport technique décrit les travaux R&D réalisés.' },
    { type: 'Bulletin de paie',  severity: 'medium', msg: 'Les bulletins de paie justifient les coûts de personnel déclarés.' },
  ]

  piecesRequises.forEach(({ type, severity, msg }) => {
    if (!typesPresents.has(type) && documents.length > 0) {
      alerte(
        'Pièce manquante',
        severity,
        `Pièce manquante : "${type}". ${msg}`,
        []
      )
    }
  })

  return alertes
}
