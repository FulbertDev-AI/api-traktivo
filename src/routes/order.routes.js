const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { YeriaUI, YeriaApp } = require('@numerum-tech/yeriasdk');
const orderController = require('../controllers/order.controller');

// Initialisation de YeriaApp
const privateKeyPath = path.resolve(process.cwd(), 'service_private.pem');
const privateKey = fs.existsSync(privateKeyPath) ? fs.readFileSync(privateKeyPath, 'utf8') : '';

const yeriaApp = new YeriaApp({
    appId: process.env.YERIA_APP_ID,
    baseUrl: process.env.YERIA_BASE_URL,
    privateKey: privateKey,
});

/* ==========================================================
 * 1. VUES YERIA (Interface Mobile - Commandes & Paiement)
 * ========================================================== */

// Formulaire pour déclarer / simuler un paiement sur une commande
router.get('/yeria/:id/declare-payment', (req, res) => {
    const orderId = req.params.id;
    const view = YeriaUI.createFormView('declare_payment_screen', 'Déclaration de Paiement')
        .setIntro(`Confirmez le paiement pour la commande #${orderId}`)
        .addTextField('transactionRef', 'Référence de la transaction (Mobile Money / Reçu)', true)
        .addNumberField('amountPaid', 'Montant payé (FCFA)', true)
        .submitButton('Soumettre le paiement', 'POST');

    return res.json(yeriaApp.serve(view));
});

// Écran récapitulatif : Suivi des commandes et réservations de l'utilisateur
router.get('/yeria/my-orders/list', (req, res) => {
    const view = YeriaUI.createFormView('my_orders_screen', 'Mes Commandes & Réservations')
        .setIntro('Suivez l\'état d\'avancement de vos locations en cours et passées')

        // Comme c'est une vue de liste/suivi, on peut laisser un champ texte informatif ou de filtre par statut
        .addTextField('statusFilter', 'Filtrer par statut (ex: PENDING, VALIDATED, COMPLETED)', false)

        .submitButton('Actualiser la liste', 'GET');

    return res.json(yeriaApp.serve(view));
});

/* ==========================================================
 * 2. ROUTES API CLASSIQUES
 * ========================================================== */

router.get('/my-orders', orderController.getMyOrders);
router.post('/:id/declare-payment', orderController.declarePayment);

module.exports = router;