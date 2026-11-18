const express = require('express');
const { YeriaUI } = require('@numerum-tech/yeriasdk');
const machineRoutes = require('./machine.routes');
const requestRoutes = require('./request.routes');
const disputeRoutes = require('./dispute.routes');
const { serveYeriaView } = require('../utils/yeria');

const router = express.Router();

const createHomeView = () => YeriaUI.createActionListView('yeria/home', 'Traktivo')
    .setIntro('Location de machines agricoles au Togo. Choisissez une action pour continuer.')
    .addAction('browse_machines', 'Parcourir', 'Voir les machines publiées')
    .addAction('search_machine', 'Rechercher', 'Filtrer par usage, zone et tarif')
    .addAction('new_machine', 'Devenir prestataire / Ajouter une machine', 'Publier un équipement')
    .addAction('new_request', 'Créer une demande', 'Décrire les travaux agricoles recherchés')
    .addAction('my_orders', 'Mes commandes', 'Consulter ses réservations')
    .addAction('disputes', 'Signaler un litige', 'Déclarer un incident de location');

const createOrdersAccessView = () => YeriaUI.createCardView(
    'orders/yeria/access-required',
    'Mes commandes'
).setDescription(
    'La consultation des commandes est privée. Connectez-vous pour afficher les réservations associées à votre compte.'
);

const renderView = (view, res, next) => serveYeriaView(view, res, next);

const renderHomeView = (req, res, next) =>
    renderView(createHomeView(), res, next);

router.get('/', renderHomeView);
router.get('/yeria/home', renderHomeView);

const dispatchHomeAction = async (req, res, next) => {
    const body = req.body || {};
    const submittedAction = body.code
        ?? body.actionCode
        ?? body.action_code
        ?? body.selectedAction
        ?? body.selected_action
        ?? body.action;
    const actionCode = typeof submittedAction === 'string'
        ? submittedAction
        : submittedAction?.code;

    try {
        switch (actionCode) {
            case 'browse_machines':
                return renderView(await machineRoutes.buildCatalogView(), res, next);
            case 'search_machine':
                return renderView(machineRoutes.buildMachineSearchView(), res, next);
            case 'new_machine':
                return renderView(machineRoutes.buildMachineFormView(), res, next);
            case 'new_request':
                return renderView(requestRoutes.buildRequestFormView(), res, next);
            case 'my_orders':
                return renderView(createOrdersAccessView(), res, next);
            case 'disputes':
                return renderView(disputeRoutes.buildDisputeFormView(), res, next);
            default:
                return res.status(400).json({ error: 'Action de navigation inconnue.' });
        }
    } catch (error) {
        return next(error);
    }
};

router.post('/', dispatchHomeAction);
router.post('/home', dispatchHomeAction);
router.post('/yeria/home', dispatchHomeAction);

module.exports = router;