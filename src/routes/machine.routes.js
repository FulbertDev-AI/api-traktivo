const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { YeriaUI, YeriaApp } = require('@numerum-tech/yeriasdk');
const machineController = require('../controllers/machine.controller');
const validate = require('../middlewares/validate');
const { machineSchema } = require('../validations/machine.validation');
const upload = require('../middlewares/upload');

// Initialisation de YeriaApp
const privateKeyPath = path.resolve(process.cwd(), 'service_private.pem');
const privateKey = fs.existsSync(privateKeyPath) ? fs.readFileSync(privateKeyPath, 'utf8') : '';

const yeriaApp = new YeriaApp({
    appId: process.env.YERIA_APP_ID,
    baseUrl: process.env.YERIA_BASE_URL,
    privateKey: privateKey,
});

/* ==========================================================
 * 1. VUES YERIA (Interface Mobile - Sans Token)
 * ========================================================== */

// Formulaire d'ajout de machine (Accessible directement)
router.get('/yeria/new', (req, res) => {
    const view = YeriaUI.createFormView('add_machine_screen', 'Ajouter une machine')
        .setIntro('Renseignez les caractéristiques de votre équipement agricole')
        .addTextField('name', 'Nom / Désignation (ex: Tracteur MF 375)', true)
        .addTextField('category', 'Catégorie (ex: Labour, Semis, Récolte)', true)
        .addTextField('brand', 'Marque & Modèle', false)
        .addTextField('power', 'Puissance ou Capacité (ex: 75 CV)', false)
        .addNumberField('dailyRate', 'Tarif Journalier (FCFA)', true)
        .addTextField('location', 'Localisation (Région / Préfecture / Canton)', true)
        .submitButton('Publier la machine', 'POST');

    return res.json(yeriaApp.serve(view));
});

// À ajouter dans ton fichier api/src/routes/machine.routes.js

// Écran de recherche et de filtrage des machines
router.get('/yeria/search', (req, res) => {
    const view = YeriaUI.createFormView('search_machine_screen', 'Rechercher une machine')
        .setIntro('Trouvez l\'équipement idéal pour vos travaux agricoles')

        .addTextField('keyword', 'Mot-clé ou nom de l\'équipement', false)
        .addTextField('category', 'Filtrer par catégorie (ex: Labour, Semis)', false)
        .addTextField('location', 'Zone ou localité souhaitée', false)
        .addNumberField('maxRate', 'Tarif journalier maximum (FCFA)', false)

        .submitButton('Rechercher les machines', 'GET');

    return res.json(yeriaApp.serve(view));
});

// Écran pour bloquer une période d'indisponibilité pour une machine
router.get('/yeria/:id/availability', (req, res) => {
    const machineId = req.params.id;
    const view = YeriaUI.createFormView('manage_availability_screen', 'Gérer la disponibilité')
        .setIntro(`Définissez une période d'indisponibilité pour la machine #${machineId}`)

        .addTextField('startDate', 'Date de début d\'indisponibilité (JJ/MM/AAAA)', true)
        .addTextField('endDate', 'Date de fin d\'indisponibilité (JJ/MM/AAAA)', true)
        .addTextField('reason', 'Motif (ex: Maintenance, Révision moteur)', false)

        .submitButton('Enregistrer l\'indisponibilité', 'POST');

    return res.json(yeriaApp.serve(view));
});

// Écran récapitulatif : Mes machines enregistrées
router.get('/yeria/my-machines/list', (req, res) => {
    const view = YeriaUI.createFormView('my_machines_screen', 'Mes Machines Publiées')
        .setIntro('Gérez vos équipements agricoles enregistrés sur la plateforme')

        .addTextField('searchQuery', 'Filtrer par nom ou modèle', false)

        .submitButton('Rechercher dans mes machines', 'GET');

    return res.json(yeriaApp.serve(view));
});

/* ==========================================================
 * 2. ROUTES API CLASSIQUES
 * ========================================================== */

router.get('/', machineController.getPublicMachines);
router.post('/', upload.array('photos', 5), validate(machineSchema), machineController.createMachine);
router.get('/my-machines', machineController.getMyMachines);
router.patch('/:id', upload.array('photos', 5), machineController.updateMachine);
router.delete('/:id', machineController.deleteMachine);

module.exports = router;