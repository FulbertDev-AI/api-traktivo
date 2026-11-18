const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { YeriaUI, YeriaApp } = require('@numerum-tech/yeriasdk');
const requestController = require('../controllers/request.controller');
const validate = require('../middlewares/validate');
const { createRequestSchema } = require('../validations/request.validation');

// Initialisation de YeriaApp
const privateKeyPath = path.resolve(process.cwd(), 'service_private.pem');
const privateKey = fs.existsSync(privateKeyPath) ? fs.readFileSync(privateKeyPath, 'utf8') : '';

const yeriaApp = new YeriaApp({
    appId: process.env.YERIA_APP_ID,
    baseUrl: process.env.YERIA_BASE_URL,
    privateKey: privateKey,
});

/* ==========================================================
 * 1. VUES YERIA (Interface Mobile - Demande de location)
 * ========================================================== */

router.get('/yeria/new', (req, res) => {
    const view = YeriaUI.createFormView('create_request_screen', 'Nouvelle Demande de Location')
        .setIntro('Exprimez votre besoin en équipement agricole')

        .addTextField('machineCategory', 'Type de machine souhaité (ex: Labour, Semis)', true)
        .addTextField('startDate', 'Date de début souhaitée (JJ/MM/AAAA)', true)
        .addTextField('endDate', 'Date de fin souhaitée (JJ/MM/AAAA)', true)
        .addTextField('duration', 'Durée estimée (en jours)', true)
        .addTextField('location', 'Lieu d\'intervention (Ville / Canton / Coordonnées)', true)

        .submitButton('Envoyer la demande', 'POST');

    return res.json(yeriaApp.serve(view));
});


/* ==========================================================
 * 2. ROUTES API CLASSIQUES
 * ========================================================== */

router.post('/', validate(createRequestSchema), requestController.createRequest);
router.get('/my-requests', requestController.getMyRequests);
router.get('/available-for-owner', requestController.getRequestsForOwner);

module.exports = router;