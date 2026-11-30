# CIR Intelligence — Plateforme d'analyse documentaire CIR

> Outil intelligent d'aide à la constitution et à la vérification des dossiers  
> **Crédit d'Impôt Recherche (CIR)** — développé pour **LEYTON Maroc**

---

## Aperçu

CIR Intelligence est une plateforme web qui accompagne les consultants et leurs clients dans la préparation des dossiers CIR. Elle automatise la classification des documents, l'extraction des informations clés et la vérification de cohérence, tout en garantissant la **confidentialité totale des données sensibles**.

---

## Fonctionnalités principales

### Espace Client
- **Copilote conversationnel** — guide le client pour décrire son projet R&D et générer une fiche de contexte structurée
- **Dépôt de documents** — interface drag & drop acceptant PDF, Word, Excel
- **Analyse automatique** — classification et extraction des informations en temps réel
- **Notifications** — réception des demandes de pièces complémentaires du consultant

### Espace Consultant
- **Tableau de bord** — vue d'ensemble de tous les dossiers clients
- **Registre documentaire** — visualisation détaillée de chaque pièce déposée
- **Carte des preuves reliées** — graphe des relations entre les documents
- **Vérification de cohérence** — contrôle automatique sur 10 règles CIR
- **Rapport structuré** — synthèse en 4 parties exportable en PDF
- **Grille de contrôle** — tableau de suivi par règle CIR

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

## Confidentialité et protection des données

### Principe fondamental

> **Les documents déposés par les clients ne quittent jamais leur machine.**

L'analyse documentaire (classification, extraction des entités, scoring) est réalisée par un **modèle de machine learning entraîné localement**, sans aucun appel à un service externe.

### Ce qui se passe concrètement

| Action | Traitement | Données sortantes |
|---|---|---|
| Chat copilote | API Groq (description projet) | Nom projet, période, équipe — aucune pièce |
| Dépôt de documents | Modèle local | ❌ Aucune |
| Classification du type | Modèle local | ❌ Aucune |
| Extraction des entités | Modèle local | ❌ Aucune |
| Génération du rapport | Calcul local | ❌ Aucune |
| Export PDF | Calcul local | ❌ Aucune |

### Données jamais transmises à l'extérieur
- Bulletins de paie et salaires
- Contrats et montants de prestations
- Factures et données financières
- Relevés de temps et noms de salariés
- Informations R&D confidentielles

---

## Modèle d'analyse documentaire

### Technologie

Le moteur d'analyse repose sur un classifieur **scikit-learn (LinearSVC + TF-IDF)** entraîné sur des documents CIR représentatifs, tournant via une API Flask locale.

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

### Performances du modèle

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
| Déploiement | Vercel |

---

## Installation et lancement

### Prérequis
- Node.js 18+
- Python 3.11+

### Frontend

```bash
cd frontend
npm install
npm run dev
# → http://localhost:5173
```

### Modèle local (analyse documents)

```bash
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
# Copilote uniquement
VITE_GROQ_API_KEY=votre_cle_copilote
```

> Les clés d'analyse de documents ne sont plus nécessaires — le modèle local les remplace.

---

## Structure du projet

```
cir-intelligence/
├── frontend/                  # Application React
│   ├── src/
│   │   ├── pages/
│   │   │   ├── ClientSpace.jsx      # Espace client
│   │   │   ├── ConsultantSpace.jsx  # Espace consultant
│   │   │   ├── LandingPage.jsx      # Page d'accueil
│   │   │   └── AuthPage.jsx         # Authentification
│   │   ├── services/
│   │   │   ├── fileAnalyzer.js      # Analyse documents (→ Flask local)
│   │   │   ├── groq.js              # Copilote conversationnel
│   │   │   ├── twinBuilder.js       # Carte des preuves
│   │   │   └── reportGenerator.js   # Génération du rapport
│   │   ├── components/
│   │   │   └── TwinMap.jsx          # Visualisation du graphe
│   │   └── store.js                 # État global (localStorage)
│   └── package.json
│
└── ml/                        # Modèle local (non déployé)
    ├── data/                  # Documents d'entraînement
    ├── train.py               # Script d'entraînement
    ├── app.py                 # API Flask locale
    ├── classifier.pkl         # Modèle entraîné
    └── visualize.py           # Graphes d'évaluation
```

---

## Rapport de cohérence CIR

Le rapport généré par le consultant est structuré en 4 parties :

**A — Bilan des dépôts**
Synthèse des documents déposés classés en 3 catégories : extraction réussie type reconnu (Cas 1), extraction réussie type non reconnu (Cas 2), non lisibles (Cas 3).

**B — Synthèse des informations extraites**
Résumé narratif par document avec les informations clés extraites (Cas 1 et Cas 2 uniquement).

**C — Carte des preuves reliées**
Explication des relations entre les documents et leur rattachement au projet R&D central.

**D — Cohérence CIR · Points de vigilance · Grille de contrôle**
Résultat de la vérification sur les règles CIR, anomalies détectées et grille de suivi remplie par le consultant.

> La section **Déclarations Copilot** apparaît uniquement si le client a complété l'étape copilote.

---

## Développé par

**LEYTON Maroc** — Cabinet de conseil en financement de l'innovation

---

*CIR Intelligence — Vérification intelligente, données protégées.*
