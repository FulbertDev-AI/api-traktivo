const express = require('express');
const router = express.Router();
const { YeriaUI } = require('@numerum-tech/yeriasdk');
const reviewController = require('../controllers/review.controller');
const { protect } = require('../middlewares/auth');
const { serveYeriaView, serveControllerResult } = require('../utils/yeria');

/* ==========================================================
 * 1. VUES YERIA (Interface Mobile - Avis et Évaluations)
 * ========================================================== */

router.get('/yeria/new', (req, res, next) => {
    const view = YeriaUI.createFormView('reviews/yeria/new', 'Laisser un avis')
        .setIntro('Partagez votre expérience sur la location de la machine')

        .addTextField('orderId', 'Identifiant de la commande', true)
        .addNumberField('rating', 'Note sur 5 (ex: 5)', true)
        .addTextField('comment', 'Votre commentaire ou retour d\'expérience', true)

        .submitButton('Envoyer l\'avis', 'POST');

    return serveYeriaView(view, res, next);
});


/* ==========================================================
 * 2. ROUTES API CLASSIQUES
 * ========================================================== */

router.post(
    '/yeria/new',
    protect,
    serveControllerResult(reviewController.createReview, 'Avis enregistré', 'Votre avis a été enregistré.')
);
router.post('/', protect, reviewController.createReview);

module.exports = router;