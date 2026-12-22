const express = require('express');
const { YeriaUI } = require('@numerum-tech/yeriasdk');
const requestController = require('../controllers/request.controller');
const { protect, requireActiveAccount, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { createRequestSchema } = require('../validations/request.validation');
const { serveYeriaView, serveYeriaFeedback } = require('../utils/yeria');

const router = express.Router();

const workTypes = [
    { label: 'Labour', value: 'LABOUR' },
    { label: 'Semis', value: 'SEMIS' },
    { label: 'Préparation du sol', value: 'PREPARATION_SOL' },
    { label: 'Récolte', value: 'RECOLTE' },
    { label: 'Autre', value: 'AUTRE' }
];

const createRequestFormView = () => YeriaUI.createFormView(
    'requests/yeria/new',
    'Nouvelle demande de location'
)
    .setIntro('Connectez-vous pour envoyer la demande. Décrivez le lieu, la durée et les travaux à réaliser.')
    .addSelectField('workType', 'Travaux à effectuer', true, workTypes)
    .addDateField('startDate', 'Date de début souhaitée', true)
    .addNumberField('duration', 'Durée souhaitée (jours)', true)
    .addNumberField('area', 'Superficie (hectares)', false)
    .addTextField('region', 'Région du champ', true)
    .addTextField('locality', 'Localité / canton', true)
    .addTextField('details', 'Précisions sur le lieu', false)
    .addTextField('notes', 'Informations complémentaires', false)
    .submitButton('Envoyer la demande', 'POST');

const mapYeriaRequestBody = (req, res, next) => {
    const duration = Number(req.body.duration);
    const startDate = new Date(req.body.startDate);
    if (!Number.isInteger(duration) || duration < 1 || Number.isNaN(startDate.getTime())) {
        return res.status(400).json({ error: 'Date de début ou durée invalide.' });
    }

    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + duration - 1);
    req.body = {
        ...req.body,
        fieldLocation: {
            region: req.body.region,
            locality: req.body.locality,
            details: req.body.details
        },
        endDate: endDate.toISOString(),
        area: req.body.area ? Number(req.body.area) : undefined
    };
    next();
};

const renderRequestForm = (req, res, next) =>
    serveYeriaView(createRequestFormView(), res, next);

router.get(['/requests/yeria/new', '/yeria/requests/new'], renderRequestForm);
router.post(
    ['/requests/yeria/new', '/yeria/requests/new'],
    serveYeriaFeedback(
        'Demande envoyée avec succès',
        'Votre demande de location a été enregistrée.'
    ),
    protect,
    requireActiveAccount,
    authorize('FARMER'),
    mapYeriaRequestBody,
    validate(createRequestSchema),
    requestController.createRequest
);

router.post('/requests', protect, requireActiveAccount, authorize('FARMER'), validate(createRequestSchema), requestController.createRequest);
router.get('/requests/my-requests', protect, authorize('FARMER'), requestController.getMyRequests);
router.get('/requests/available-for-owner', protect, authorize('OWNER'), requestController.getRequestsForOwner);

router.buildRequestFormView = createRequestFormView;

module.exports = router;
