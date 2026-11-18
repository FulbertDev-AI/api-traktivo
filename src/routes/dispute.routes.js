const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { YeriaUI, YeriaApp } = require('@numerum-tech/yeriasdk');
const disputeController = require('../controllers/dispute.controller');

// Initialisation de YeriaApp
const privateKeyPath = path.resolve(process.cwd(), 'service_private.pem');
const privateKey = fs.existsSync(privateKeyPath) ? fs.readFileSync(privateKeyPath, 'utf8') : '';

const yeriaApp = new YeriaApp({
    appId: process.env.YERIA_APP_ID,
    baseUrl: process.env.YERIA_BASE_URL,
    privateKey: privateKey,
});

/* ==========================================================
 * 1. VUES YERIA (Interface Mobile - Gestion des Litiges)
 * ========================================================== */

router.get('/yeria/new', (req, res) => {
    const view = YeriaUI.createFormView('create_dispute_screen', 'Signaler un litige')
        .setIntro('Expliquez le problème rencontré lors de la location')

        .addTextField('subject', 'Objet du litige (ex: Panne, Retard, Non-conformité)', true)
        .addTextField('description', 'Description détaillée du problème', true)

        .submitButton('Soumettre le litige', 'POST');

    return res.json(yeriaApp.serve(view));
});


/* ==========================================================
 * 2. ROUTES API CLASSIQUES
 * ========================================================== */

router.post('/', disputeController.createDispute);
router.patch('/:id', disputeController.updateDispute);

module.exports = router;