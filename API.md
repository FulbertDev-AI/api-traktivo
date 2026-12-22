# Documentation de l'API TRAKTIVO

## Informations generales

- Base locale : `http://localhost:4000`
- Format : JSON, sauf les routes multipart et les exports CSV
- Authentification : JWT Bearer
- Header protege : `Authorization: Bearer <token>`
- Devise : XOF
- Format de telephone : `+228XXXXXXXX`
- Identifiants MongoDB : chaines MongoDB ObjectId sur 24 caracteres hexadecimaux

> Les noms, numeros de telephone, references, montants et identifiants presents dans les exemples ci-dessous sont fictifs et fournis a titre d'exemple.

## Demarrer l'API

```powershell
npm --prefix api install
npm --prefix api run dev
```

Verifier l'API :

```http
GET http://localhost:4000/api/health
```

Reponse attendue :

```json
{
  "status": "OK",
  "service": "Traktivo API",
  "timestamp": "2026-12-15T14:11:30.714Z"
}
```

## Authentification

Le token est obtenu a l'inscription ou a la connexion. Il doit etre envoye dans l'en-tete `Authorization` pour chaque route protegee.

### Inscription

```http
POST /api/auth/register
Content-Type: application/json
```

Corps :

```json
{
  "fullName": "Jean Koffi",
  "phone": "+22890000001",
  "email": "jean@example.com",
  "password": "MotDePasse123",
  "roles": ["FARMER", "OWNER"],
  "region": "Maritime"
}
```

Contraintes :

- `fullName` : minimum 3 caracteres
- `phone` : format togolais `+228XXXXXXXX`
- `email` : facultatif
- `password` : minimum 6 caracteres
- `roles` : tableau contenant `FARMER` et/ou `OWNER`
- `region` : facultatif

Reponse `201` :

```json
{
  "user": {
    "id": "ObjectId",
    "fullName": "Jean Koffi",
    "phone": "+22890000001",
    "roles": ["FARMER", "OWNER"],
    "activeRole": "OWNER",
    "status": "ACTIVE"
  },
  "token": "jwt"
}
```

### Connexion

```http
POST /api/auth/login
Content-Type: application/json
```

```json
{
  "phone": "+22890000001",
  "password": "MotDePasse123"
}
```

Reponse `200` :

```json
{
  "user": {
    "id": "ObjectId",
    "fullName": "Jean Koffi",
    "phone": "+22890000001",
    "roles": ["FARMER", "OWNER"],
    "activeRole": "OWNER",
    "isVerified": false,
    "status": "ACTIVE"
  },
  "token": "jwt"
}
```

### Utilisateur courant

```http
GET /api/auth/me
Authorization: Bearer <token>
```

## Machines

Les machines creees sont initialisees dans un statut non publie. L'administrateur doit publier la machine avant qu'elle apparaisse dans le catalogue public.

### Catalogue public

```http
GET /api/machines
GET /api/machines?category=LABOUR
GET /api/machines?region=Maritime
GET /api/machines?search=tracteur
```

Parametres facultatifs :

- `category` : `LABOUR`, `SEMIS`, `PREPARATION_SOL`, `RECOLTE`, `TRANSPORT`, `AUTRE`
- `region`
- `search`

### Mes machines

```http
GET /machines/my-machines
Authorization: Bearer <token>
```

Role requis : `OWNER`.

### Creer une machine

```http
POST /api/machines
Authorization: Bearer <token>
Content-Type: multipart/form-data
```

Champs :

```text
name=Tracteur MF 470
brand=Massey Ferguson
model=470
category=LABOUR
powerCV=75
dailyRate=35000
region=Maritime
locality=Lome
description=Tracteur disponible pour les travaux agricoles
conditions=Transport a confirmer
photos=<1 a 5 fichiers image>
```

Contraintes :

- `name` : minimum 3 caracteres
- `category` : valeur autorisee
- `dailyRate` : entier minimum 1000 XOF
- `region` et `locality` : minimum 2 caracteres
- `photos` : jusqu'a 5 fichiers pour cette route
- formats acceptes : JPEG, JPG, PNG, WEBP

### Modifier une machine

```http
PATCH /api/machines/:id
Authorization: Bearer <token>
Content-Type: multipart/form-data
```

Seul le proprietaire de la machine peut modifier ou supprimer celle-ci.

### Supprimer une machine

```http
DELETE /api/machines/:id
Authorization: Bearer <token>
```

## Demandes de location

### Creer une demande

```http
POST /api/requests
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "fieldLocation": {
    "region": "Maritime",
    "locality": "Agoe",
    "details": "Pres du marche"
  },
  "area": 2.5,
  "workType": "LABOUR",
  "startDate": "2026-12-20T08:00:00.000Z",
  "endDate": "2026-12-22T17:00:00.000Z",
  "notes": "Besoin d'un conducteur"
}
```

Role requis : `FARMER`.

Types de travaux :

- `LABOUR`
- `SEMIS`
- `PREPARATION_SOL`
- `RECOLTE`
- `AUTRE`

### Mes demandes

```http
GET /api/requests/my-requests
Authorization: Bearer <token>
```

Role requis : `FARMER`.

### Demandes disponibles pour un proprietaire

```http
GET /api/requests/available-for-owner?workType=LABOUR&region=Maritime
Authorization: Bearer <token>
```

Role requis : `OWNER`.

## Devis

### Emettre un devis

```http
POST /api/quotes
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "requestId": "ObjectId",
  "machineId": "ObjectId",
  "days": 3,
  "basePricePerDay": 35000,
  "transportFee": 15000,
  "operatorFee": 30000,
  "fuelFee": 10000,
  "inclusions": {
    "driver": true,
    "fuel": false
  },
  "conditions": "Chantier accessible en vehicule"
}
```

Role requis : `OWNER`.

Calcul du montant total :

```text
totalAmount =
  days * basePricePerDay
  + transportFee
  + operatorFee
  + fuelFee
```

### Accepter un devis

```http
PATCH /api/quotes/:id/accept
Authorization: Bearer <token>
```

Seul l'agriculteur destinataire peut accepter. Cette action cree une commande et bloque la periode de la machine de facon atomique.

En cas de chevauchement avec une reservation existante ou d'acceptation concurrente, l'API renvoie `409` avec le code `RESERVATION_CONFLICT`. Si le devis a deja ete traite par une requete concurrente, le code est `QUOTE_ALREADY_PROCESSED`.

### Refuser un devis

```http
PATCH /api/quotes/:id/reject
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "reason": "Budget insuffisant"
}
```

## Commandes et paiements

### Mes commandes

```http
GET /api/orders/my-orders
Authorization: Bearer <token>
```

Accessible aux utilisateurs participant comme agriculteur ou proprietaire.

### Declarer un paiement

```http
POST /api/orders/:id/declare-payment
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "mode": "MOBILE_MONEY",
  "reference": "TM123456789",
  "notes": "Paiement effectue par l'agriculteur"
}
```

Modes autorises :

- `CASH`
- `MOBILE_MONEY`

Important : une declaration de paiement ne signifie pas que le paiement est verifie. Le statut initial reste declaratif jusqu'a verification ou contestation par un administrateur.

### Terminer une location

```http
PATCH /api/orders/:id/complete
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "completionNotes": "Machine restituee en bon etat (exemple)"
}
```

Accessible aux participants de la commande ou a un administrateur. La commande doit etre `CONFIRMED` ou `IN_PROGRESS` ; elle passe a `COMPLETED` et les avis deviennent disponibles. Une commande deja cloturee ou dans un autre etat renvoie `409`.

## Avis

### Laisser un avis

```http
POST /api/reviews
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "orderId": "ObjectId",
  "rating": 5,
  "comment": "Service conforme et prestataire professionnel"
}
```

Un avis n'est possible que pour une commande dont le statut est `COMPLETED` (apres clôture explicite de la location) et uniquement pour un participant a cette commande. Une commande non terminee renvoie `409`.

## Litiges

### Ouvrir un litige

```http
POST /api/disputes
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "orderId": "ObjectId",
  "category": "NON_PERFORMANCE",
  "description": "La prestation n'a pas ete realisee selon les modalites convenues",
  "evidenceUrls": []
}
```

Categories :

- `NON_PERFORMANCE`
- `DAMAGE`
- `OVERCHARGING`
- `BEHAVIOR`
- `OTHER`

Seul un participant a la commande peut ouvrir le litige.

### Modifier un litige

```http
PATCH /api/disputes/:id
Authorization: Bearer <token>
Content-Type: application/json
```

Role requis : `ADMIN`.

## Profil utilisateur

### Modifier le profil

```http
PATCH /api/users/profile
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "fullName": "Jean Koffi",
  "email": "jean@example.com",
  "region": "Maritime",
  "locality": "Agoe",
  "activeRole": "FARMER"
}
```

`activeRole` doit appartenir aux roles actuels de l'utilisateur.

### Televerser les pieces de verification

```http
POST /api/users/verification-docs
Authorization: Bearer <token>
Content-Type: multipart/form-data
```

Champ : `docs`, jusqu'a 3 fichiers. Les fichiers sont stockes dans le dossier prive `VERIFICATION_UPLOAD_DIR` et le compte passe au statut `PENDING`.

### Consulter un justificatif

```http
GET /api/users/verification-docs/:filename
Authorization: Bearer <token>
```

Acces reserve au proprietaire du document ou a un administrateur. Les justificatifs ne sont pas exposes statiquement. Un compte `PENDING` conserve l'acces a son profil et a ses documents, mais les actions sensibles exigent un compte `ACTIVE` (`403`, code `KYC_PENDING`).

## Administration

Toutes les routes suivantes exigent les roles `ADMIN` et commencent par `/api/admin`.

| Methode | Route | Description |
|---|---|---|
| GET | `/api/admin/stats` | Statistiques du tableau de bord |
| GET | `/api/admin/users?page=1&limit=20` | Liste paginee des utilisateurs |
| PATCH | `/api/admin/users/:id/verify` | Verifier un utilisateur |
| PATCH | `/api/admin/users/:id/status` | Modifier le statut d'un utilisateur |
| GET | `/api/admin/machines?page=1&limit=20` | Liste paginee des machines |
| PATCH | `/api/admin/machines/:id/status` | Publier ou suspendre une machine |
| GET | `/api/admin/orders?page=1&limit=20` | Liste paginee des commandes |
| GET | `/api/admin/disputes?page=1&limit=20` | Liste paginee des litiges |
| PATCH | `/api/admin/disputes/:id/status` | Modifier le statut d'un litige |
| GET | `/api/admin/requests?page=1&limit=20` | Liste paginee des demandes |
| GET | `/api/admin/payments?page=1&limit=20` | Liste paginee des paiements |
| PATCH | `/api/admin/payments/:id/status` | Verifier ou contester un paiement |
| GET | `/api/admin/export?type=users` | Export CSV |

Types d'export CSV autorises : `stats`, `users`, `machines`, `requests`, `orders`, `payments`, `disputes`.

Exemples de corps admin :

```json
{
  "status": "PUBLISHED"
}
```

```json
{
  "status": "VERIFIED"
}
```

Pour un paiement, seules les valeurs `VERIFIED` et `CONTESTED` sont acceptees.

## Routes Yeria

Ces routes servent les vues mobiles Yeria et sont accessibles directement ou sous `/api`.

| Methode | Route | Description |
|---|---|---|
| GET | `/` ou `/api/health` | Page d'accueil Yeria ou sante |
| GET | `/yeria/home` | Menu principal Yeria |
| GET | `/yeria/about` | Informations sur TRAKTIVO |
| GET | `/machines/yeria/catalog` | Catalogue Yeria |
| GET | `/machines/yeria/search` | Formulaire de recherche Yeria |
| POST | `/machines/yeria/new` | Creation Yeria d'une machine |
| GET | `/requests/yeria/new` | Formulaire Yeria de demande |
| POST | `/requests/yeria/new` | Creation Yeria d'une demande |
| GET | `/quotes/yeria/new` | Formulaire Yeria de devis |
| POST | `/quotes/yeria/new` | Creation Yeria d'un devis |
| GET | `/quotes/yeria/:id/respond` | Reponse Yeria a un devis |
| POST | `/quotes/yeria/:id/respond` | Acceptation ou refus Yeria |
| GET | `/orders/yeria/my-orders/list` | Commandes Yeria |
| POST | `/orders/yeria/:id/declare-payment` | Declaration Yeria d'un paiement |
| GET | `/orders/yeria/:id/complete` | Formulaire Yeria de cloture de location |
| POST | `/orders/yeria/:id/complete` | Cloture Yeria d'une location (`COMPLETED`) |
| GET | `/disputes/yeria/new` | Formulaire Yeria de litige |
| POST | `/disputes/yeria/new` | Creation Yeria d'un litige |
| GET | `/reviews/yeria/new` | Formulaire Yeria d'avis |
| POST | `/reviews/yeria/new` | Creation Yeria d'un avis |

## Fichiers statiques

```http
GET /icons/:nom-du-fichier
GET /api/icons/:nom-du-fichier
GET /uploads/:nom-du-fichier
```

`/icons` sert les icones Yeria. `/uploads/:filename` ne sert plus un dossier statique : seules les photos effectivement referencees dans `Machine.photos` sont renvoyees. Les justificatifs passent par `GET /api/users/verification-docs/:filename` avec authentification.

## Erreurs courantes

| Code | Signification |
|---|---|
| 400 | Corps invalide ou etat incompatible |
| 401 | Token absent, invalide ou expire |
| 403 | Compte suspendu/ferme (`ACCOUNT_BLOCKED`), KYC en attente (`KYC_PENDING`) ou role non autorise |
| 404 | Ressource introuvable |
| 409 | Ressource en conflit (ex. `RESERVATION_CONFLICT`, commande deja cloturee, avis premature) |
| 429 | Limite de 100 requetes par 15 minutes depassee |
| 500 | Erreur interne du serveur |

Format standard de validation :

```json
{
  "error": "Erreur de validation des donnees",
  "details": [
    {
      "field": "phone",
      "message": "Format telephone togolais requis (+228XXXXXXXX)"
    }
  ]
}
```
