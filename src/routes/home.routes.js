const express = require('express');
const { YeriaUI } = require('@numerum-tech/yeriasdk');
const { protect } = require('../middlewares/auth');
const machineRoutes = require('./machine.routes');
const requestRoutes = require('./request.routes');
const orderRoutes = require('./order.routes');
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

const renderView = (view, res, next) => serveYeriaView(view, res, next);

router.get('/yeria/home', (req, res, next) =>
    renderView(createHomeView(), res, next)
);

router.post('/yeria/home', async (req, res, next) => {
    const actionCode = req.body.code || req.body.actionCode || req.body.action;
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
                return protect(req, res, () => {
                    orderRoutes.buildOrdersListView(req.user._id)
                        .then((view) => renderView(view, res, next))
                        .catch(next);
                });
            case 'disputes':
                return renderView(disputeRoutes.buildDisputeFormView(), res, next);
            default:
                return res.status(400).json({ error: 'Action de navigation inconnue.' });
        }
    } catch (error) {
        return next(error);
    }
});

module.exports = router;
