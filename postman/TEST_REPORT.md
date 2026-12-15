# Rapport de tests Postman - TRAKTIVO

Date : 15 décembre 2026

## Environnement

- API locale : `http://localhost:4000`
- API publique ngrok : `https://headpiece-unmasking-clubbing.ngrok-free.dev`
- En-tête ngrok : `ngrok-skip-browser-warning: true`
- Collection : `Traktivo.postman_collection.json`
- Environnement ngrok : `Traktivo.ngrok.postman_environment.json`

## Résultats positifs

| Test | Résultat |
|---|---|
| Health check local | Réussi |
| Health check ngrok | Réussi |
| Inscription agriculteur | Réussi |
| Inscription propriétaire | Réussi |
| Connexion | Réussi |
| Utilisateur courant | Réussi |
| Modification du profil | Réussi |
| Catalogue public | Accessible |
| Création d'une machine par le propriétaire | Réussi |
| Création d'une demande par l'agriculteur | Réussi |
| Création d'un devis par le propriétaire | Réussi |
| Acceptation du devis par l'agriculteur | Réussi |
| Création de la commande | Réussi |
| Déclaration du paiement | Réussi |

## Contrôles d'autorisation vérifiés

| Scénario | Attendu | Résultat |
|---|---|---|
| Propriétaire acceptant un devis | Refus | Vérifié |
| Agriculteur créant un devis | Refus | Vérifié |
| Deuxième déclaration de paiement | Conflit 409 | Vérifié |
| Avis avant service terminé | Refus | Vérifié |

## Tests administrateur

| Test | Résultat |
|---|---|
| Connexion avec le rôle ADMIN | Réussi |
| Statistiques du tableau de bord | Réussi |
| Publication de la machine de test | Réussi |
| Apparition de la machine dans le catalogue public | Réussi |

Statistiques observées :

- Utilisateurs : `6`
- Machines actives : `1`
- Commandes : `1`
- Litiges ouverts : `0`

## Valeurs observées

Exemple de données du parcours de test :

- Devis : `160000 XOF`
- Statut initial de la machine : `DRAFT`
- Statut de la commande : `CONFIRMED`
- Paiement : déclaration créée, non vérifiée
- Téléphones de test :
  - Agriculteur : `+22862398158`
  - Propriétaire : `+22875540500`

## Points à poursuivre

- Nettoyer les données de test dès que la connexion DNS vers MongoDB Atlas est rétablie.
- Vérifier l'avis après passage d'une commande au statut `COMPLETED`.
- Tester les captures Postman sur chaque scénario principal.
- Vérifier les routes Yeria via l'URL ngrok finale.

## Nettoyage

Le nettoyage ciblé a été exécuté avec succès pour les identifiants suivants :

- Utilisateurs de test : `+22827121429`, `+22862398158`, `+22875540500`, `+22866072954`
- Machine : `6b2146e410bd6d7aac16f1ad`
- Demande : `6b2146e510bd6d7aac16f1b0`
- Devis : `6b2146e710bd6d7aac16f1b7`
- Commande : `6b2146e810bd6d7aac16f1bf`

Résultat du nettoyage :

- Utilisateurs supprimés : `4`
- Machine supprimée : `1`
- Demande supprimée : `1`
- Devis supprimé : `1`
- Commande supprimée : `1`
- Blocage de disponibilité supprimé : `1`
- Paiement supprimé : `1`
- Ligne de demande supprimée : `1`

Vérification finale :

- Utilisateurs restants : `0`
- Machine restante : `0`
- Demande restante : `0`
- Devis restant : `0`
- Commande restante : `0`

La résolution DNS MongoDB Atlas a été rétablie avant le nettoyage. La connexion est maintenant validée.
