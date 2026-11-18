const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { YeriaUI, YeriaApp } = require('@numerum-tech/yeriasdk');

// Initialisation de YeriaApp
const privateKeyPath = path.resolve(process.cwd(), 'service_private.pem');
const privateKey = fs.existsSync(privateKeyPath) ? fs.readFileSync(privateKeyPath, 'utf8') : '';

const yeriaApp = new YeriaApp({
    appId: process.env.YERIA_APP_ID,
    baseUrl: process.env.YERIA_BASE_URL,
    privateKey: privateKey,
});

// Écran d'accueil principal (Menu de navigation visuel sous forme d'ActionListView)
router.get('/yeria/home', (req, res) => {
    const view = YeriaUI.createActionListView('home_menu_screen', 'Traktivo')
        .setIntro('Retrouvez toutes les fonctionnalités de la plateforme Traktivo pour la location d\'équipements agricoles au Togo. Choisissez une action pour continuer.')

        // Ajout des boutons cliquables du menu principal selon ton cahier des charges
        .addAction('browse_machines', 'Parcourir', 'Parcourir les machines et équipements disponibles', 'https://img.icons8.com/ios/50/tractor.png')
        .addAction('search_machine', 'Rechercher', 'Retrouver une machine en fonction de votre localisation', 'https://img.icons8.com/ios/50/search--v1.png')
        .addAction('new_machine', 'Devenir prestataire', 'Enregistrer et gérer vos machines sur la plateforme', 'https://img.icons8.com/ios/50/add-user-male.png')
        .addAction('new_request', 'Créer une demande', 'Exprimer un besoin de location d\'équipements pour vos travaux', 'https://img.icons8.com/ios/50/document.png')
        .addAction('my_orders', 'Mes commandes', 'Suivre l\'état de vos réservations et locations en cours', 'https://img.icons8.com/ios/50/checklist.png')
        .addAction('disputes', 'Signaler un litige', 'Déclarer un problème ou un incident de location', 'https://img.icons8.com/ios/50/appointment-reminders.png');

    return res.json(yeriaApp.serve(view));
});

module.exports = router;