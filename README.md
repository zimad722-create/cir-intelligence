# CIR Intelligence — Plateforme d'analyse documentaire CIR

> Outil intelligent d'aide à la constitution et à la vérification des dossiers  
> **Crédit d'Impôt Recherche (CIR)** — développé pour **LEYTON Maroc**  
> Soutenance prévue le **8 décembre**

---

## Vue d'ensemble et appréciation générale

CIR Intelligence est une plateforme web qui accompagne les **entreprises** (et non des particuliers) dans la préparation de leurs dossiers CIR, et leurs consultants dans la vérification de ces dossiers. L'interlocuteur du projet a salué la compréhension du sujet et des attentes, en se disant agréablement surpris par l'avancement constaté **côté client comme côté consultant**.

Plusieurs fonctionnalités ont été jugées **très pertinentes** :

- **Saisie vocale** — dictée Push-to-Talk intégrée au copilote (reconnaissance vocale native navigateur, rien n'est envoyé à un service tiers)
- **Contrôle de cohérence inter-documentaire** — validation croisée entre les pièces déposées (relevé de temps ↔ bulletin de paie, facture ↔ contrat, etc.)
- **Traduction anglais / français** — interface bilingue commutable à tout moment
- **Traçabilité** — dates d'inscription avec horaires, règles de cohérence horodatées, historique des actions sur les alertes
- **Demande manuelle de fichiers complémentaires** — le consultant peut demander précisément la pièce qui manque au dossier, en plus des règles automatiques

Ces points (validation croisée, LLM et son entraînement, sécurité) constituent les **axes à mettre en avant** lors de la présentation.

---

## Ciblage : le CIR concerne les entreprises

Le CIR s'adresse aux **entreprises** et non à des « personnes en difficulté financière ». Le discours de présentation, l'introduction et les pages de la plateforme ciblent donc explicitement l'entreprise cliente (PME, ETI, groupe industriel) et non l'individu. Cette distinction est centrale : elle cadre le périmètre documentaire ci-dessous.

---

## Fonctionnalités principales

### Espace Client
- **Copilote conversationnel** — guide la description du projet R&D et génère une fiche de contexte structurée, avec **saisie vocale** optionnelle
- **Dépôt de documents** — interface drag & drop acceptant PDF, Word, Excel
- **Analyse automatique** — classification et extraction des informations clés par le modèle local
- **Notifications** — réception des demandes de pièces complémentaires du consultant
- **Authentification** — inscription avec mot de passe (8 caractères min., 1 majuscule, 1 chiffre, 1 caractère spécial), hashé en SHA-256 ; connexion par email + mot de passe

### Espace Consultant
- **Tableau de bord** — vue de tous les dossiers clients avec traçabilité (dates d'inscription avec horaires)
- **Registre documentaire** — visualisation détaillée de chaque pièce déposée, scores d'extraction
- **Carte des preuves reliées** — graphe des relations entre documents (D3.js)
- **Vérification de cohérence** — contrôle automatique sur 10 règles CIR, validation croisée inter-documentaire
- **Demande manuelle de pièces** — demande de fichiers complémentaires au client, avec notification
- **Rapport structuré** — synthèse en 4 parties exportable en PDF et **envoyable par e-mail**
- **Grille de contrôle** — tableau de suivi par règle CIR
- **Accès protégé** — mot de passe consultant (première connexion : création ; ensuite : authentification à chaque visite), route `/consultant` protégée

---

## Périmètre documentaire : un choix assumé

### Fonctionnel / R&D plutôt qu'administratif

Les profils d'entreprises varient : il n'existe pas une liste figée unique de documents, mais des **besoins structurés pour défendre un dossier CIR** :

- Contexte de l'entreprise et du projet
- État de l'art et limites des connaissances existantes face au besoin de R&D / innovation
- Démarche scientifique et technique
- Travaux réalisés
- Résultats et ressources

L'équipe a fait le choix de se concentrer sur l'aspect **fonctionnel / R&D** plutôt que sur l'administratif (liasse fiscale, IBAN, identité de l'entreprise), tout en laissant :

- la possibilité pour le **consultant de demander des pièces supplémentaires** (documentés, administratifs ou autres) au cas par cas ;
- une **option de paramétrage** de la liste des types reconnus.

Ce choix est **assumé et explicité** lors de la présentation du 8 décembre. Quelques pièces administratives clés pourront être ajoutées si le temps le permet, **sans chercher l'exhaustivité**.

---

## Données d'entraînement et sources

Le modèle d'analyse documentaire a été construit à partir d'un travail de recherche et de génération, à valoriser lors de la présentation :

1. **Génération synthétique / générique** de documents représentatifs via des scripts Python (160 documents : 20 par type × 8 types × 3 formats PDF/DOCX/XLSX)
2. **Recherches sur des sources officielles / gouvernementales**, notamment des exemples anonymisés liés aux déclarations et fiches de paie
3. **Entraînement d'un LLM / classifieur interne** dédié à l'extraction et à la classification des documents CIR

Aucune donnée réelle de client n'est utilisée pour l'entraînement, et aucun document déposé ne sert à ré-entraîner le modèle.

---

## Confidentialité, sécurité et authentification

### Principe fondamental

> **Les documents déposés par les clients ne quittent jamais leur machine.**

| Action | Traitement | Données sortantes |
|---|---|---|
| Chat copilote | API Groq (description projet) | Nom projet, période, équipe — aucune pièce |
| Dépôt de documents | Modèle local | ❌ Aucune |
| Classification / extraction | Modèle local | ❌ Aucune |
| Génération du rapport | Calcul local | ❌ Aucune |
| Export PDF | Calcul local | ❌ Aucune |

### État actuel de l'authentification

- Authentification par couple **e-mail / mot de passe**, le mot de passe étant créé à l'inscription
- Mots de passe **hashés (SHA-256 + salt)**, jamais stockés en clair
- Aucune API externe risquée, aucun stockage local non maîtrisé pour l'entraînement
- La plateforme n'utilise aucune dépendance exotique côté Python / Node.js ; les dépendances sont minimales et auditables

### Évolutions de sécurité prévues (feuille de route)

- **Analyse antivirus** des fichiers avant traitement
- **Empreinte (hash) des documents** pour éviter les analyses répétées
- **Sécurisation du stockage** (chiffrement au repos)
- **Tokens par utilisateur** plutôt que des secrets en clair ou en stockage local
- **Keycloak** (open source) pour la gestion de l'authentification et des permissions
- **Intégration de l'espace consultant à l'identité d'entreprise** (Active Directory / SSO) plutôt que des comptes séparés

---

## Relances et notifications par e-mail

Pour éviter qu'un client ne dépose ses documents puis ne se déconnecte en pensant que tout est terminé, des **notifications par e-mail** sont envoyées sur l'adresse d'inscription en cas d'élément manquant. L'envoi du rapport de cohérence par e-mail au client est également disponible depuis l'espace consultant (via **EmailJS**, en cours de finalisation).

---

## Architecture technique

```
┌─────────────────────────────────────────────────────┐
│                    FRONTEND                          │
│              React + Vite + TailwindCSS              │
│                 Déployé sur Vercel                   │
└──────────────────────┬──────────────────────────────┘
                       │
          ┌────────────┴────────────┐
          │                         │
          ▼                         ▼
┌─────────────────┐       ┌──────────────────────┐
│  Copilote CIR   │       │  Analyse Documents    │
│                 │       │                       │
│  API Groq       │       │  Modèle local         │
│  (chat guidé)   │       │  entraîné sur         │
│                 │       │  documents CIR        │
│  Seul usage     │       │  (aucune donnée       │
│  d'une API      │       │   ne quitte           │
│  externe        │       │   la machine)         │
└─────────────────┘       └──────────────────────┘
```

---

## Modèle d'analyse documentaire

Le moteur repose sur un classifieur **scikit-learn (LinearSVC + TF-IDF)** entraîné sur des documents CIR représentatifs, servi par une API Flask locale.

### Types de documents reconnus

| Type | Entités extraites |
|---|---|
| Bulletin de paie | Salarié, employeur, période, salaire brut, salaire net |
| Relevé de temps | Salarié, projet, heures totales, période |
| Fiche personnel | Nom, fonction, employeur, qualification |
| Contrat | Prestataire, client, montant, dates |
| Facture | Émetteur, montant HT/TTC, numéro, date |
| Fiche projet | Nom projet, responsable, période, budget |
| Rapport technique | Titre, auteur, projet, période |
| Tableau financier | Dépenses R&D, assiette CIR, CIR estimé |

### Performances

```
Documents d'entraînement : 160 (20 par type × 8 types × 3 formats)
Formats couverts         : PDF, DOCX, XLSX
Précision validation     : 100%
Validation croisée       : 100% (5 folds)
```

---

## Stack technique

| Composant | Technologie |
|---|---|
| Frontend | React 18, Vite, TailwindCSS |
| Routage | React Router |
| Export PDF | jsPDF |
| Graphe documentaire | D3.js / Canvas |
| Analyse documents | Python, scikit-learn, Flask |
| Extraction PDF | pdfplumber |
| Extraction Word | python-docx |
| Extraction Excel | openpyxl |
| Copilote | Groq API (chat uniquement) |
| E-mails | EmailJS |
| Déploiement | Vercel |

---

## Installation et lancement

### Prérequis
- Node.js 18+
- Python 3.11+

### Frontend

```powershell
cd frontend
npm install
npm run dev
# → http://localhost:5173
```

### Modèle local (analyse documents)

```powershell
cd ml

# Installer les dépendances Python
python -m pip install pdfplumber python-docx openpyxl scikit-learn flask flask-cors

# Entraîner le modèle
python train.py

# Lancer l'API locale
python app.py
# → http://localhost:5000
```

### Variables d'environnement

Créer `frontend/.env` :

```env
# Copilote
VITE_GROQ_API_KEY=votre_cle_copilote

# Notifications e-mail (EmailJS)
VITE_EMAILJS_SERVICE_ID=votre_service_id
VITE_EMAILJS_TEMPLATE_ID=votre_template_id
VITE_EMAILJS_PUBLIC_KEY=votre_cle_publique
```

---

## Structure du projet

```
projet_innovation/
├── frontend/                  # Application React
│   ├── src/
│   │   ├── pages/
│   │   │   ├── ClientSpace.jsx       # Espace client
│   │   │   ├── ConsultantSpace.jsx    # Espace consultant
│   │   ├── ConsultantLogin.jsx        # Authentification consultant
│   │   ├── OnboardingPage.jsx        # Parcours d'inscription
│   │   ├── LandingPage.jsx           # Page d'accueil
│   │   │   └── AuthPage.jsx          # Inscription / connexion client
│   │   ├── services/
│   │   │   ├── fileAnalyzer.js      # Analyse documents (→ Flask local)
│   │   │   ├── groq.js              # Copilote conversationnel
│   │   │   ├── twinBuilder.js       # Carte des preuves
│   │   │   ├── reportGenerator.js   # Génération du rapport
│   │   │   ├── emailService.js      # Envoi du rapport par e-mail
│   │   │   └── useVoice.js          # Saisie vocale (Push-to-Talk)
│   │   ├── components/
│   │   │   └── TwinMap.jsx          # Visualisation du graphe
│   │   └── store.js                 # État global (localStorage)
│   └── package.json
│
└── ml/                        # Modèle local (non déployé)
    ├── data/                  # Documents d'entraînement (8 types × 20)
    ├── train.py               # Script d'entraînement
    ├── app.py                 # API Flask locale
    ├── classifier.pkl         # Modèle entraîné
    └── visualize.py           # Graphes d'évaluation
```

---

## Rapport de cohérence CIR

Le rapport généré par le consultant est structuré en 4 parties :

**A — Bilan des dépôts**
Synthèse des documents déposés classés en 3 catégories : extraction réussie / type reconnu (Cas 1), extraction réussie / type non reconnu (Cas 2), non lisibles (Cas 3).

**B — Synthèse des informations extraites**
Résumé narratif par document avec les informations clés extraites (Cas 1 et 2 uniquement).

**C — Carte des preuves reliées**
Explication des relations entre les documents et leur rattachement au projet R&D central.

**D — Cohérence CIR · Points de vigilance · Grille de contrôle**
Résultat de la vérification sur les règles CIR, anomalies détectées et grille de suivi remplie par le consultant.

> La section **Déclarations Copilot** apparaît uniquement si le client a complété l'étape copilote.

---

## Conseils pour la présentation du 8 décembre

- **Ne pas perdre de minutes au début** sur la saisie ou la démonstration répétitive de 3-4 questions similaires posées au LLM : **1 ou 2 exemples suffisent**
- **Mettre en valeur** :
  - le LLM et son travail d'entraînement / recherche de sources (génération synthétique + sources officielles anonymisées)
  - la sécurité et l'authentification
  - l'innovation, notamment la **validation croisée entre documents**
- **Expliciter clairement le choix de périmètre** (fonctionnel / R&D plutôt qu'administratif) et l'assumer
- **Cibler les entreprises** dans le discours d'introduction, jamais des « personnes »
- **Respecter le temps imparti**

---

## Feuille de route synthétique

| Axe | État |
|---|---|
| Classification + extraction (modèle local) | ✅ Opérationnel |
| Cohérence inter-documentaire (10 règles) | ✅ Opérationnel |
| Authentification client (email + mot de passe hashé) | ✅ Opérationnel |
| Accès consultant protégé | ✅ Opérationnel |
| Saisie vocale, bilinguisme FR/EN, traçabilité | ✅ Opérationnel |
| Notifications e-mail (pièces manquantes) | 🚧 En cours (EmailJS) |
| Analyse antivirus + empreinte des fichiers | 📋 Prévu |
| Chiffrement du stockage | 📋 Prévu |
| Tokens par utilisateur / Keycloak / SSO entreprise | 📋 Prévu |
| Pièces administratives clés | 📋 Optionnel, non exhaustif |

---

## Développé par

**LEYTON Maroc** — Cabinet de conseil en financement de l'innovation

---

*CIR Intelligence — Vérification intelligente, données protégées.*
