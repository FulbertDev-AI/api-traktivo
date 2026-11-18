const express = require('express');
const fs = require('fs');
const path = require('path');
const { YeriaUI, YeriaApp } = require('@numerum-tech/yeriasdk');
const authController = require('../controllers/auth.controller.js');
const { protect } = require('../middlewares/auth.js');
const validate = require('../middlewares/validate.js');
const { registerSchema, loginSchema } = require('../validations/auth.validation.js');

const router = express.Router();

// // Initialisation de YeriaApp (chargement sécurisé de la clé privée Ed25519)
// const privateKeyPath = path.resolve(process.cwd(), 'service_private.pem');
// const privateKey = fs.existsSync(privateKeyPath) ? fs.readFileSync(privateKeyPath, 'utf8') : '';

// const yeriaApp = new YeriaApp({
//     appId: process.env.YERIA_APP_ID,
//     baseUrl: process.env.YERIA_BASE_URL,
//     privateKey: privateKey,
// });

// /* ==========================================================
//  * 1. ROUTES YERIA (Pour l'affichage et la soumission mobile)
//  * ========================================================== */

// // A) Afficher l'écran de Connexion dans l'application mobile Yeria
// router.get('/yeria/login', (req, res) => {
//     const view = YeriaUI.createFormView('login_screen', 'Connexion - Traktivo')
//         .setIntro('Location de machines agricoles au Togo')
//         .addTextField('identifier', 'N° Téléphone ou Email', true)
//         .addPasswordField('password', 'Mot de passe', true)
//         .submitButton('Se connecter', 'POST');

//     return res.json(yeriaApp.serve(view));
// });

// // B) Afficher l'écran d'Inscription dans l'application mobile Yeria
// router.get('/yeria/register', (req, res) => {
//     const view = YeriaUI.createFormView('register_screen', 'Inscription - Traktivo')
//         .setIntro('Créez votre compte agriculteur ou propriétaire')
//         .addTextField('fullName', 'Nom complet', true)
//         .addTextField('phone', 'Numéro de téléphone', true)
//         .addPasswordField('password', 'Mot de passe', true)
//         .addSelectField('role', 'Rôle principal', [
//             { label: 'Agriculteur', value: 'farmer' },
//             { label: 'Propriétaire de machine', value: 'owner' }
//         ], true)
//         .submitButton("S'inscrire", 'POST');

//     return res.json(yeriaApp.serve(view));
// });


/* ==========================================================
 * 2. ROUTES API CLASSIQUES (Pour Postman / Frontend Next.js)
 * ========================================================== */

router.post('/register', validate(registerSchema), authController.register);
router.post('/login', validate(loginSchema), authController.login);
router.get('/me', protect, authController.getMe);

module.exports = router;