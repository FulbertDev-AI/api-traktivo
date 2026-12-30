# Traktivo API

API REST de **Traktivo**, plateforme de mise en relation entre agriculteurs et propriétaires de machines agricoles au Togo.

Cette application Express gère l'authentification, les comptes et la vérification KYC, les machines, les demandes de location, les devis, les commandes, les paiements, les litiges, les avis, l'administration et les vues mobiles Yéria.

## Stack technique

- **Node.js** (CommonJS) et **Express 4**
- **MongoDB** avec **Mongoose 8**
- **JWT** pour l'authentification (`jsonwebtoken`)
- **Zod** pour la validation des requêtes
- **Multer** pour les uploads, **bcryptjs** pour les mots de passe
- **Helmet**, **CORS** et **express-rate-limit** pour la sécurité HTTP
- **SDK Yéria** (`@numerum-tech/yeriasdk`) pour les vues et parcours mobiles
- **Jest** et **Supertest** pour les tests

## Prérequis

- Node.js LTS et npm
- Une instance MongoDB accessible (locale ou MongoDB Atlas)
- Pour les routes Yéria : un identifiant d'application et une clé privée Ed25519 fournis par Yéria

## Installation

```bash
cd api
npm install
cp .env.example .env
```

Sous PowerShell :

```powershell
Copy-Item .env.example .env
```

Renseignez ensuite `api/.env` sans jamais committer ce fichier.

## Variables d'environnement

| Variable | Rôle | Valeur par défaut / remarque |
|---|---|---|
| `PORT` | Port d'écoute de l'API | `4000` |
| `CLIENT_URL` | Origine(s) autorisée(s) par CORS, séparées par des virgules | `http://localhost:3000` |
| `MONGODB_URI` | URI de connexion MongoDB | Inclure explicitement le nom de la base, par exemple `.../traktivo` |
| `JWT_SECRET` | Secret de signature des tokens JWT | Valeur longue et aléatoire obligatoire en production |
| `JWT_EXPIRES_IN` | Durée de validité des tokens | `30d` |
| `UPLOAD_DIR` | Dossier des photos de machines, relatif à `api/` | `./uploads` |
| `VERIFICATION_UPLOAD_DIR` | Dossier privé des justificatifs KYC | `./uploads/verification` |
| `MAX_UPLOAD_MB` | Taille maximale d'un fichier envoyé | `5` |
| `YERIA_APP_ID` | Identifiant de l'application Yéria | — |
| `YERIA_BASE_URL` | URL publique de l'API accessible par Yéria, se terminant par `/api` | — |
| `SERVICE_ED25519_PRIVATE_KEY` | Clé privée Ed25519 PEM complète (recommandé en déploiement) | Les `\n` échappés sont acceptés |
| `YERIA_PRIVATE_KEY_PATH` | Alternative locale : chemin du fichier de clé privée, relatif à `api/` | `service_private.pem` |
| `API_TRUST_PROXY` | Nombre de proxys de confiance devant l'API | `0` ; à définir précisément derrière un reverse proxy |

> **Base de données :** `src/config/db.js` transmet `MONGODB_URI` directement à Mongoose. Si l'URI ne contient pas de nom de base, MongoDB utilise une base par défaut (`test`). Indiquez donc explicitement le nom de la base dans l'URI.

> **Clé Yéria :** `SERVICE_ED25519_PRIVATE_KEY` est prioritaire sur `YERIA_PRIVATE_KEY_PATH`. La clé doit être une clé Ed25519 PEM non chiffrée. En cas de compromission, révoquez-la chez Yéria, générez une nouvelle paire et mettez à jour le serveur. Ne commitez jamais `*.pem`, `api/secrets/` ni `api/.env`.

## Démarrage

```bash
npm run dev
```

Ou en mode production :

```bash
npm start
```

Le serveur écoute sur `0.0.0.0` et sur le port défini par `PORT` (`4000` par défaut).

Vérification rapide :

```http
GET http://localhost:4000/api/health
```

Réponse attendue :

```json
{
  "status": "OK",
  "service": "Traktivo API",
  "timestamp": "..."
}
```

## Scripts npm

| Commande | Description |
|---|---|
| `npm run dev` | Démarre l'API avec `nodemon` |
| `npm start` | Démarre l'API avec Node |
| `npm test` | Lance la suite Jest (`jest --runInBand`) |
| `npm run test:watch` | Lance Jest en mode surveillance |
| `npm run admin:create` | Crée un compte administrateur actif |
| `npm run admin:reset-password` | Réinitialise le mot de passe d'un administrateur existant |
| `npm run test:yeria-db` | Exécute le script de vérification de la base / Yéria (`scripts/test-yeria-db.js`) |

### Créer un compte administrateur

Définissez temporairement dans `api/.env` :

- `CREATE_ADMIN_FULL_NAME` (2 à 100 caractères)
- `CREATE_ADMIN_PHONE` (format `+228XXXXXXXX`)
- `CREATE_ADMIN_PASSWORD` (12 à 200 caractères)

Puis exécutez :

```bash
npm run admin:create
```

Le script crée un compte `ADMIN` actif et échoue si le téléphone existe déjà. Supprimez ensuite les variables `CREATE_ADMIN_*`.

### Réinitialiser le mot de passe administrateur

Définissez temporairement dans `api/.env` :

- `RESET_ADMIN_PHONE` (`+228XXXXXXXX`)
- `RESET_ADMIN_PASSWORD` (12 à 200 caractères)

Puis exécutez :

```bash
npm run admin:reset-password
```

Le script ne modifie qu'un compte `ADMIN` existant non suspendu et non fermé. Retirez ensuite les variables `RESET_ADMIN_*`.

## Vue d'ensemble des routes

La documentation détaillée des requêtes, réponses et erreurs se trouve dans [`API.md`](./API.md).

| Domaine | Préfixe principal | Contenu |
|---|---|---|
| Santé | `/api/health` | État de l'API |
| Authentification | `/api/auth` | Inscription, connexion, profil courant |
| Utilisateurs | `/api/users` | Profil et justificatifs de vérification |
| Machines | `/api/machines` | Catalogue public, « mes machines », création/modification/suppression |
| Demandes | `/api/requests` | Création, demandes de l'agriculteur, demandes disponibles pour un propriétaire |
| Devis | `/api/quotes` | Émission, acceptation, refus |
| Commandes | `/api/orders` | Liste, déclaration de paiement, clôture de location |
| Avis | `/api/reviews` | Dépôt d'avis après location terminée |
| Litiges | `/api/disputes` | Ouverture et suivi |
| Administration | `/api/admin` | Statistiques, utilisateurs, machines, demandes, commandes, paiements, litiges, export CSV |
| Uploads | `/uploads` et `/api/uploads` | Photos de machines et justificatifs |
| Yéria | `/yeria/*`, `/machines/yeria/*`, etc. | Vues et formulaires mobiles, également accessibles sous `/api` |
| Icônes | `/icons` et `/api/icons` | Fichiers statiques d'icônes |

Les routes Yéria et métier sont montées à la fois à la racine et sous `/api`. Le format général est JSON, avec `Authorization: Bearer <token>` pour les routes protégées. La devise est le XOF et les téléphones suivent le format `+228XXXXXXXX`.

## Règles métier et sécurité

- **Rôles :** `FARMER`, `OWNER`, `ADMIN`. Un compte peut porter plusieurs rôles.
- **Statuts de compte :** `PENDING`, `ACTIVE`, `SUSPENDED`, `CLOSED`.
- **Authentification :** `protect` refuse les comptes `SUSPENDED` ou `CLOSED` (`403`, code `ACCOUNT_BLOCKED`).
- **KYC :** un compte `PENDING` peut consulter et modifier son profil et déposer ses justificatifs, mais les actions sensibles exigent un compte `ACTIVE` (`403`, code `KYC_PENDING`).
- **Cycle de location :** l'acceptation d'un devis crée une commande `CONFIRMED` et réserve les jours de la machine dans `Availability.bookedDays` (index unique par machine et par jour, conflit renvoyé en `409`). Le paiement est déclaré hors ligne, sans validation automatique. Une location `CONFIRMED` ou `IN_PROGRESS` peut être clôturée en `COMPLETED`. Les avis ne sont acceptés qu'après passage en `COMPLETED`.
- **CORS :** seules les origines de `CLIENT_URL` sont autorisées (les requêtes sans en-tête `Origin` sont également permises).
- **Rate limiting :** 1 000 requêtes / 15 minutes au global et 5 requêtes / 15 minutes sur `/api/auth/login`.
- **Uploads :** les photos de machines sont stockées dans `UPLOAD_DIR` et seules celles référencées par une machine sont servies publiquement via `/uploads/:filename`. Les justificatifs KYC sont stockés dans `VERIFICATION_UPLOAD_DIR` et servis uniquement via `/api/users/verification-docs/:filename`, pour le propriétaire du document ou un administrateur. Aucun dossier d'upload n'est exposé statiquement.
- **Proxy :** configurez `API_TRUST_PROXY` avec le nombre exact de proxys de confiance si l'API est derrière un reverse proxy ; ne mettez pas une valeur illimitée.

## Structure du projet

```text
api/
├── src/
│   ├── app.js              # Configuration Express, middlewares, montage des routes
│   ├── server.js           # Connexion MongoDB et démarrage HTTP
│   ├── config/             # Connexion BDD et chemins d'uploads
│   ├── controllers/        # Logique métier
│   ├── middlewares/        # Auth, rôles, validation, upload, gestion d'erreurs
│   ├── models/             # Schémas Mongoose (User, Machine, Request, Quote, Order, etc.)
│   ├── routes/             # Routes REST et vues Yéria
│   ├── utils/              # Utilitaires (Yéria, etc.)
│   └── validations/        # Schémas Zod
├── scripts/                # Scripts admin, icônes et vérification Yéria
├── tests/                  # Tests Jest / Supertest
├── public/                 # Icônes Yéria
├── uploads/                # Fichiers locaux (ignorés par Git)
├── API.md                  # Documentation détaillée des endpoints
├── .env.example
└── package.json
```

## Tests et vérifications

```bash
npm test
npm run test:yeria-db
```

`npm test` exécute les tests unitaires et d'intégration Jest. Les tests nécessitant une vraie base MongoDB requièrent une connexion valide configurée dans l'environnement.

## Dépannage

- **Erreur MongoDB au démarrage :** vérifiez `MONGODB_URI`, l'accès réseau à Atlas ou au serveur local, et la présence du nom de la base dans l'URI.
- **`ENOTFOUND` / problème Atlas :** vérifiez que votre IP est autorisée dans le cluster et que l'URI est complète.
- **`429` sur la connexion :** la limite de 5 tentatives par 15 minutes sur `/api/auth/login` est atteinte.
- **`403 KYC_PENDING` :** le compte doit être validé par un administrateur avant les actions sensibles.
- **CORS bloqué :** ajoutez l'origine du frontend dans `CLIENT_URL`, séparée par une virgule si plusieurs origines.
- **Upload refusé :** vérifiez `MAX_UPLOAD_MB`, les formats autorisés (JPEG, JPG, PNG, WEBP) et la présence des dossiers définis par `UPLOAD_DIR` / `VERIFICATION_UPLOAD_DIR`.

## Sécurité

- Ne committez jamais `api/.env`, les clés privées (`*.pem`), `api/secrets/` ni les fichiers de `uploads/`.
- Utilisez un `JWT_SECRET` long, aléatoire et différent selon les environnements.
- En production, servez l'API derrière HTTPS et configurez précisément `CLIENT_URL` et `API_TRUST_PROXY`.
- Révoquez toute clé Yéria publiée ou compromise avant de la remplacer.
