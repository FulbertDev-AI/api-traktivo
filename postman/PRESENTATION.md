# Présentation du projet TRAKTIVO

## 1. Objectif

TRAKTIVO est une plateforme de mise en relation entre agriculteurs et propriétaires de machines agricoles au Togo.

## 2. Architecture testée

- Frontend Next.js pour l'administration.
- API Express pour les services mobiles et administrateur.
- MongoDB Atlas pour les données.
- Yeria pour les vues mobiles.
- JWT Bearer pour l'authentification.
- XOF comme devise de référence.

## 3. Rôles

- FARMER : recherche, demande, accepte/refuse les devis et utilise les commandes.
- OWNER : publie des machines, consulte les demandes et propose des devis.
- ADMIN : supervise les utilisateurs, machines, commandes, paiements et litiges.

## 4. Parcours principal démontré

1. Inscription et connexion.
2. Création d'une machine.
3. Création d'une demande.
4. Création d'un devis de 160000 XOF.
5. Acceptation du devis.
6. Création d'une commande confirmée.
7. Déclaration d'un paiement.
8. Création d'un litige.

## 5. Contrôles de sécurité observés

- Accès propriétaire requis pour créer un devis.
- Accès agriculteur requis pour créer une demande.
- Seul le destinataire peut accepter son devis.
- Propriétaire ou agriculteur participant peut déclarer un paiement.
- Une deuxième déclaration de paiement est refusée.
- Un avis exige une commande terminée.

## 6. Outils utilisés

- Postman pour les appels HTTP.
- ngrok pour exposer l'API Express.
- MongoDB Atlas pour les données.
- Yeria pour les interfaces mobiles.

## 7. Démonstration

- Documentation : `api/API.md`
- Collection Postman : `api/postman/Traktivo.postman_collection.json`
- Environnement local : `api/postman/Traktivo.local.postman_environment.json`
- Environnement ngrok : `api/postman/Traktivo.ngrok.postman_environment.json`
- Rapport de tests : `api/postman/TEST_REPORT.md`

## 8. État actuel

- API Express opérationnelle sur le port 4000.
- Tunnel ngrok opérationnel.
- Parcours principal testé.
- Contrôles de rôles testés.
- Administration testée.
- Nettoyage des données de test en attente du rétablissement DNS MongoDB Atlas.
- Déploiement permanent non effectué dans cette session.
