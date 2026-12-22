const express = require('express');
const router = express.Router();
const { YeriaUI } = require('@numerum-tech/yeriasdk');
const reviewController = require('../controllers/review.controller');
const { protect, requireActiveAccount } = require('../middlewares/auth');
const { serveYeriaView, serveYeriaFeedback } = require('../utils/yeria');

/* ==========================================================
 * 1. VUES YERIA (Interface Mobile - Avis et Évaluations)
 * ========================================================== */

router.get('/yeria/new', (req, res, next) => {
    const orderId = typeof req.query.orderId === 'string' ? req.query.orderId : '';
    const view = YeriaUI.createFormView('reviews/yeria/new', 'Laisser un avis')
        .setIntro('Partagez votre expérience sur la location de la machine. Un avis n’est possible que pour une location terminée.')

        .addNumberField('rating', 'Note sur 5 (ex: 5)', true)
        .addTextField('comment', 'Votre commentaire ou retour d\'expérience', true)

        .submitButton('Envoyer l\'avis', 'POST');

    if (orderId) {
        view.addHiddenField('orderId', 'Commande', orderId);
    } else {
        view.addTextField('orderId', 'Identifiant de la commande', true);
    }

    return serveYeriaView(view, res, next);
});


/* ==========================================================
 * 2. ROUTES API CLASSIQUES
 * ========================================================== */

router.post(
    '/yeria/new',
    serveYeriaFeedback('Avis enregistré', 'Votre avis a été enregistré.'),
    protect,
    requireActiveAccount,
    reviewController.createReview
);
router.post('/', protect, requireActiveAccount, reviewController.createReview);

module.exports = router;