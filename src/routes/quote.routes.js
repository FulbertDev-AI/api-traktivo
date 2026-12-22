const express = require('express');
const { YeriaUI } = require('@numerum-tech/yeriasdk');
const { Quote } = require('../models');
const quoteController = require('../controllers/quote.controller');
const { protect, requireActiveAccount, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { createQuoteSchema } = require('../validations/quote.validation');
const { serveYeriaView, serveYeriaFeedback } = require('../utils/yeria');

const router = express.Router();

const createQuoteFormView = () => YeriaUI.createFormView(
    'quotes/yeria/new',
    'Émettre un devis'
)
    .setIntro('Connectez-vous en tant que prestataire pour proposer un prix et des conditions claires.')
    .addTextField('requestId', 'Identifiant de la demande', true)
    .addTextField('machineId', 'Identifiant de la machine', true)
    .addNumberField('days', 'Nombre de jours', true)
    .addNumberField('basePricePerDay', 'Prix journalier de base (XOF)', true)
    .addNumberField('transportFee', 'Frais de transport (XOF)', false)
    .addNumberField('operatorFee', 'Frais d’opérateur (XOF)', false)
    .addNumberField('fuelFee', 'Frais de carburant (XOF)', false)
    .addTextField('conditions', 'Conditions et précisions', false)
    .submitButton('Envoyer le devis', 'POST');

const createQuoteResponseFormView = (quote, viewId = `quotes/yeria/${quote._id}/respond`) => YeriaUI.createFormView(
    viewId,
    `Répondre au devis ${quote.reference}`
)
    .setIntro([
        quote.machineId?.name,
        `${quote.days} jour(s) à ${Number(quote.basePricePerDay).toLocaleString('fr-FR')} XOF / jour`,
        `Total proposé : ${Number(quote.totalAmount).toLocaleString('fr-FR')} XOF`
    ].filter(Boolean).join(' • '))
    .addSelectField('decision', 'Votre décision', true, [
        { label: 'Accepter', value: 'accept' },
        { label: 'Refuser', value: 'reject' }
    ])
    .addTextField('comment', 'Motif ou commentaire (facultatif)', false)
    .submitButton('Confirmer', 'POST');

const renderQuoteForm = (req, res, next) =>
    serveYeriaView(createQuoteFormView(), res, next);

const renderQuoteResponseForm = (viewId) => async (req, res, next) => {
    try {
        const quote = await Quote.findOne({
            _id: req.params.id,
            farmerId: req.user._id
        }).populate('machineId', 'name').lean();
        if (!quote) return res.status(404).json({ error: 'Devis introuvable.' });
        return serveYeriaView(createQuoteResponseFormView(quote, viewId), res, next);
    } catch (error) {
        return next(error);
    }
};

router.get(['/quotes/yeria/new', '/yeria/quotes/new'], renderQuoteForm);
router.get('/quotes/yeria/:id/respond', protect, renderQuoteResponseForm());
router.get('/yeria/:id/respond', protect, (req, res, next) =>
    renderQuoteResponseForm(`yeria/${req.params.id}/respond`)(req, res, next)
);
router.post(
    ['/quotes/yeria/new', '/yeria/quotes/new'],
    serveYeriaFeedback('Devis envoyé', 'Votre proposition a été transmise au demandeur.'),
    protect,
    requireActiveAccount,
    authorize('OWNER'),
    validate(createQuoteSchema),
    quoteController.createQuote
);
const respondToQuote = (req, res, next) => {
    if (req.body.decision === 'accept') {
        return quoteController.acceptQuote(req, res, next);
    }
    if (req.body.decision === 'reject') {
        req.body.reason = req.body.comment;
        return quoteController.rejectQuote(req, res, next);
    }
    return res.status(400).json({ error: 'Choisissez une décision valide.' });
};
router.post(
    ['/quotes/yeria/:id/respond', '/yeria/:id/respond'],
    serveYeriaFeedback(
        (req) => req.body.decision === 'accept' ? 'Devis accepté' : 'Devis refusé',
        (req) => req.body.decision === 'accept'
            ? 'La réservation a été créée et reste à régler selon les étapes prévues.'
            : 'Votre réponse a été enregistrée.'
    ),
    protect,
    requireActiveAccount,
    respondToQuote
);

router.post('/quotes', protect, requireActiveAccount, authorize('OWNER'), validate(createQuoteSchema), quoteController.createQuote);
router.patch('/quotes/:id/accept', protect, requireActiveAccount, quoteController.acceptQuote);
router.patch('/quotes/:id/reject', protect, requireActiveAccount, quoteController.rejectQuote);

router.buildQuoteFormView = createQuoteFormView;
router.buildQuoteResponseFormView = createQuoteResponseFormView;

module.exports = router;
