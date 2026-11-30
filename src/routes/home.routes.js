const express = require('express');
const { YeriaUI } = require('@numerum-tech/yeriasdk');
const machineRoutes = require('./machine.routes');
const requestRoutes = require('./request.routes');
const orderRoutes = require('./order.routes');
const disputeRoutes = require('./dispute.routes');
const { serveYeriaView } = require('../utils/yeria');

const router = express.Router();

const resolveIconUrl = (fileName) => {
    const cleanFile = String(fileName || '').replace(/^\/+/, '');
    const rawBase = typeof process.env.YERIA_BASE_URL === 'string'
        ? process.env.YERIA_BASE_URL.trim().replace(/\/+$/, '')
        : '';

    if (rawBase) {
        return `${rawBase}/icons/${cleanFile}`;
    }
    return `/icons/${cleanFile}`;
};

const buildActionIcons = () => ({
    browse_machines: resolveIconUrl('browse-machines.png'),
    search_machine: resolveIconUrl('search-machine.png'),
    new_machine: resolveIconUrl('new-machine.png'),
    new_request: resolveIconUrl('new-request.png'),
    my_orders: resolveIconUrl('my-orders.png'),
    disputes: resolveIconUrl('disputes.png'),
    about_traktivo: resolveIconUrl('about.png'),
});

const createHomeView = () => {
    const icons = buildActionIcons();

    return YeriaUI.createActionListView('yeria-home', 'Traktivo')
        .setIntro('Location de machines agricoles au Togo. Choisissez une action pour continuer.')
        .addAction(
            'browse_machines',
            'Parcourir',
            'Voir les machines publiées',
            icons.browse_machines,
            false,
            { route: '/machines/yeria/catalog', category: 'catalog' }
        )
        .addAction(
            'search_machine',
            'Rechercher',
            'Filtrer par usage, zone et tarif',
            icons.search_machine,
            false,
            { route: '/machines/yeria/search', category: 'search' }
        )
        .addAction(
            'new_machine',
            'Devenir prestataire / Ajouter une machine',
            'Publier un équipement',
            icons.new_machine,
            false,
            { route: '/machines/yeria/new', category: 'provider' }
        )
        .addAction(
            'new_request',
            'Créer une demande',
            'Décrire les travaux agricoles recherchés',
            icons.new_request,
            false,
            { route: '/requests/yeria/new', category: 'farmer' }
        )
        .addAction(
            'my_orders',
            'Mes commandes',
            'Consulter les réservations',
            icons.my_orders,
            false,
            { route: '/orders/yeria/my-orders/list', category: 'orders' }
        )
        .addAction(
            'disputes',
            'Signaler un litige',
            'Déclarer un incident de location',
            icons.disputes,
            false,
            { route: '/disputes/yeria/new', category: 'disputes' }
        )
        .addAction(
            'about_traktivo',
            'À propos de Traktivo',
            'Rôle de la plateforme, fonctionnement et infos utiles',
            icons.about_traktivo,
            false,
            { route: '/yeria/about', category: 'about' }
        );
};

const buildAboutView = () => {
    const aboutText = [
        'Rôle de l\'application : Traktivo est une plateforme numérique de mise en relation pour la location de machines agricoles au Togo (tracteurs, motoculteurs, charrues, herses, etc.). Elle agit comme intermédiaire entre agriculteurs et propriétaires/prestataires, sans posséder elle-même les machines dans le MVP.',
        'Fonctionnalités clés : consultation et recherche d\'équipements par zone, usage et tarif ; création de demandes de location ; réception et gestion de devis ; confirmation et suivi des réservations ; clôture, évaluations et signalement de litiges.',
        'Infos pratiques (Togo) : tarifs en Francs CFA (XOF), localisation par région, préfecture/commune et village/repère, suivi des statuts et déclarations de paiement (y compris hors plateforme), interface conçue pour rester accessible sur connexion mobile limitée, avec assistance humaine et respect de la protection des données personnelles.',
        'Version : MVP v1.0 (Espace mobile sans authentification).'
    ].join('\n\n');

    const card = YeriaUI.createCardView('yeria/about', 'À propos de Traktivo');
    if (typeof card.setSubtitle === 'function') {
        card.setSubtitle('Plateforme de location de machines agricoles — Togo');
    }
    card.setDescription(aboutText);
    return card;
};

const renderView = (view, res, next) => serveYeriaView(view, res, next);
const renderHomeView = (req, res, next) => renderView(createHomeView(), res, next);

const callBuilderIfExists = async (routeModule, candidateNames, args = []) => {
    for (const fnName of candidateNames) {
        if (typeof routeModule?.[fnName] === 'function') {
            return await routeModule[fnName](...args);
        }
    }
    return null;
};

const resolveActionView = async (actionCode) => {
    if (!actionCode) return null;

    if (typeof actionCode === 'string' && actionCode.startsWith('machine:')) {
        if (typeof machineRoutes.resolveMachineCardByCode === 'function') {
            return await machineRoutes.resolveMachineCardByCode(actionCode);
        }
    }

    if (typeof actionCode === 'string' && actionCode.startsWith('order:')) {
        if (typeof orderRoutes.resolveOrderCardByCode === 'function') {
            return await orderRoutes.resolveOrderCardByCode(actionCode);
        }
    }

    switch (actionCode) {
        case 'browse_machines':
        case 'orders_browse_machines':
        case 'catalog_reset_search':
            return callBuilderIfExists(machineRoutes, [
                'buildCatalogView',
                'buildMachineCatalogView',
                'buildMachinesListView',
            ], [{}]);

        case 'search_machine':
            return callBuilderIfExists(machineRoutes, [
                'buildMachineSearchView',
                'buildSearchView',
            ]);

        case 'new_machine':
        case 'catalog_add_machine':
            return callBuilderIfExists(machineRoutes, [
                'buildMachineFormView',
                'buildCreateMachineView',
            ]);

        case 'new_request':
        case 'catalog_new_request':
        case 'orders_new_request':
            return callBuilderIfExists(requestRoutes, [
                'buildRequestFormView',
                'buildCreateRequestView',
            ]);

        case 'my_orders':
            return callBuilderIfExists(orderRoutes, [
                'buildOrdersView',
                'buildOrdersListView',
                'buildMyOrdersView',
            ]);

        case 'disputes':
            return callBuilderIfExists(disputeRoutes, [
                'buildDisputeFormView',
                'buildCreateDisputeView',
            ]);

        case 'about_traktivo':
            return buildAboutView();

        default:
            return null;
    }
};

const extractActionCode = (req) => {
    const body = req.body || {};
    const query = req.query || {};
    const params = req.params || {};

    const raw =
        params.actionCode ??
        body.code ??
        body.actionCode ??
        body.action_code ??
        body.selectedAction ??
        body.selected_action ??
        body.action ??
        query.code ??
        query.actionCode ??
        query.action;

    if (typeof raw === 'string') return raw;
    if (raw && typeof raw === 'object') return raw.code || raw.actionCode || null;
    return null;
};

const dispatchHomeAction = async (req, res, next) => {
    const actionCode = extractActionCode(req);

    if (actionCode === 'no-machines' || actionCode === 'no-orders') {
        return res.status(204).end();
    }

    try {
        const targetView = await resolveActionView(actionCode);
        if (!targetView) {
            return res.status(404).json({
                error: 'Action ou route introuvable.',
                receivedMethod: req.method,
                receivedPath: req.originalUrl,
                actionCode,
            });
        }
        return renderView(targetView, res, next);
    } catch (error) {
        return next(error);
    }
};

router.get('/', renderHomeView);
router.get('/home', renderHomeView);
router.get('/yeria/home', renderHomeView);
router.get('/yeria/about', (req, res, next) => renderView(buildAboutView(), res, next));

router.post('/', dispatchHomeAction);
router.post('/home', dispatchHomeAction);
router.post('/yeria/home', dispatchHomeAction);

router.all('/yeria/home/:actionCode', dispatchHomeAction);
router.all('/home/:actionCode', dispatchHomeAction);
router.all('/:actionCode', (req, res, next) => {
    const code = req.params.actionCode;
    if (
        code?.startsWith('machine:') ||
        code?.startsWith('order:') ||
        [
            'browse_machines',
            'search_machine',
            'new_machine',
            'new_request',
            'my_orders',
            'disputes',
            'about_traktivo',
            'catalog_add_machine',
            'catalog_reset_search',
            'catalog_new_request',
            'orders_browse_machines',
            'orders_new_request',
        ].includes(code)
    ) {
        return dispatchHomeAction(req, res, next);
    }
    return next();
});

router.buildAboutView = buildAboutView;

module.exports = router;