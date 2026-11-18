const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { YeriaUI, YeriaApp } = require('@numerum-tech/yeriasdk');
const reviewController = require('../controllers/review.controller');

// Initialisation de YeriaApp
const privateKeyPath = path.resolve(process.cwd(), 'service_private.pem');
const privateKey = fs.existsSync(privateKeyPath) ? fs.readFileSync(privateKeyPath, 'utf8') : '';

const yeriaApp = new YeriaApp({
    appId: process.env.YERIA_APP_ID,
    baseUrl: process.env.YERIA_BASE_URL,
    privateKey: privateKey,
});

/* ==========================================================
 * 1. VUES YERIA (Interface Mobile - Avis et Évaluations)
 * ========================================================== */

router.get('/yeria/new', (req, res) => {
    const view = YeriaUI.createFormView('create_review_screen', 'Laisser un avis')
        .setIntro('Partagez votre expérience sur la location de la machine')

        .addNumberField('rating', 'Note sur 5 (ex: 5)', true)
        .addTextField('comment', 'Votre commentaire ou retour d\'expérience', true)

        .submitButton('Envoyer l\'avis', 'POST');

    return res.json(yeriaApp.serve(view));
});


/* ==========================================================
 * 2. ROUTES API CLASSIQUES
 * ========================================================== */

router.post('/', reviewController.createReview);

module.exports = router;