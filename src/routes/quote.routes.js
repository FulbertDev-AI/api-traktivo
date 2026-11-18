const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { YeriaUI, YeriaApp } = require('@numerum-tech/yeriasdk');
const quoteController = require('../controllers/quote.controller');
const validate = require('../middlewares/validate');
const { createQuoteSchema } = require('../validations/quote.validation');

// Initialisation de YeriaApp
const privateKeyPath = path.resolve(process.cwd(), 'service_private.pem');
const privateKey = fs.existsSync(privateKeyPath) ? fs.readFileSync(privateKeyPath, 'utf8') : '';

const yeriaApp = new YeriaApp({
    appId: process.env.YERIA_APP_ID,
    baseUrl: process.env.YERIA_BASE_URL,
    privateKey: privateKey,
});

/* ==========================================================
 * 1. VUES YERIA (Interface Mobile - Devis)
 * ========================================================== */

// Vue pour le propriétaire : Établir un devis
router.get('/yeria/new', (req, res) => {
    const view = YeriaUI.createFormView('create_quote_screen', 'Établir un Devis')
        .setIntro('Proposez votre tarif et vos conditions pour la location')

        .addNumberField('amount', 'Montant proposé (FCFA)', true)
        .addTextField('message', 'Message ou conditions particulières', false)

        .submitButton('Envoyer le devis', 'POST');

    return res.json(yeriaApp.serve(view));
});

// Vue pour l'agriculteur : Répondre à un devis (Accepté / Refusé) sous forme de texte simple
router.get('/yeria/:id/respond', (req, res) => {
    const quoteId = req.params.id;
    const view = YeriaUI.createFormView('respond_quote_screen', `Gestion du devis #${quoteId}`)
        .setIntro('Examinez la proposition tarifaire et indiquez votre décision')

        .addTextField('decision', 'Votre décision (Écrire "accept" ou "reject")', true)
        .addTextField('comment', 'Commentaire ou motif (optionnel)', false)

        .submitButton('Confirmer la décision', 'POST');

    return res.json(yeriaApp.serve(view));
});


/* ==========================================================
 * 2. ROUTES API CLASSIQUES
 * ========================================================== */

router.post('/', validate(createQuoteSchema), quoteController.createQuote);
router.patch('/:id/accept', quoteController.acceptQuote);
router.patch('/:id/reject', quoteController.rejectQuote);

module.exports = router;