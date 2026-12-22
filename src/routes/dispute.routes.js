const express = require('express');
const { YeriaUI } = require('@numerum-tech/yeriasdk');
const disputeController = require('../controllers/dispute.controller');
const { protect, requireActiveAccount, authorize } = require('../middlewares/auth');
const { serveYeriaView, serveYeriaFeedback } = require('../utils/yeria');

const router = express.Router();

const createDisputeFormView = (orderId) => {
    const view = YeriaUI.createFormView(
    'disputes/yeria/new',
    'Signaler un litige'
)
    .setIntro('Connectez-vous avec un compte participant à la commande pour déclarer un incident.')
    .addSelectField('category', 'Type d’incident', true, [
        { label: 'Prestation non réalisée', value: 'NON_PERFORMANCE' },
        { label: 'Dommage', value: 'DAMAGE' },
        { label: 'Facturation excessive', value: 'OVERCHARGING' },
        { label: 'Comportement', value: 'BEHAVIOR' },
        { label: 'Autre', value: 'OTHER' }
    ]);

    if (orderId) {
        view.addHiddenField('orderId', 'Commande', orderId);
    } else {
        view.addTextField('orderId', 'Identifiant de la commande', true);
    }
    return view
        .addTextField('description', 'Description détaillée', true)
        .submitButton('Soumettre le signalement', 'POST');
};

router.get(['/disputes/yeria/new', '/yeria/disputes/new'], (req, res, next) =>
    serveYeriaView(createDisputeFormView(req.query.orderId), res, next)
);
router.post(
    ['/disputes/yeria/new', '/yeria/disputes/new'],
    serveYeriaFeedback(
        'Signalement envoyé',
        'Votre déclaration de litige a été enregistrée pour examen.'
    ),
    protect,
    requireActiveAccount,
    disputeController.createDispute
);

router.post('/disputes', protect, requireActiveAccount, disputeController.createDispute);
router.patch('/disputes/:id', protect, authorize('ADMIN'), disputeController.updateDispute);

router.buildDisputeFormView = createDisputeFormView;

module.exports = router;
