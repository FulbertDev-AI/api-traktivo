const express = require('express');
const { YeriaUI } = require('@numerum-tech/yeriasdk');
const { Order } = require('../models');
const orderController = require('../controllers/order.controller');
const { protect } = require('../middlewares/auth');
const { serveYeriaView, serveControllerResult } = require('../utils/yeria');

const router = express.Router();

const createOrdersListView = async (userId = null) => {
    if (!userId) {
        return YeriaUI.createCardView('orders/yeria/access-required', 'Connexion requise')
            .setDescription('Connectez-vous pour consulter vos commandes.');
    }

    const filter = { $or: [{ farmerId: userId }, { ownerId: userId }] };

    const orders = await Order.find(filter)
        .populate('machineId', 'name')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();

    if (!orders.length) {
        return YeriaUI.createMessageView(
            'orders/yeria/my-orders/list',
            'Mes commandes'
        )
            .setSeverity('info')
            .setBody('Aucune commande effectuée. Pour démarrer une réservation, créez une demande de location.')
            .addAction('Créer une commande', {
                go: '/requests/yeria/new',
                method: 'GET'
            });
    }

    const view = YeriaUI.createActionListView(
        'orders/yeria/my-orders/list',
        'Mes commandes'
    ).setIntro('Réservations en cours et passées.');

    orders.forEach((order) => {
        const total = Number(order.snapshot?.totalAmount || 0).toLocaleString('fr-FR');
        view.addAction(
            `order:${order._id}`,
            `${order.reference} — ${order.machineId?.name || 'Machine'}`,
            `${order.status} • ${total} XOF`
        );
    });

    return view;
};

const createOrderCardView = (order) => {
    const date = (value) => new Date(value).toLocaleDateString('fr-FR');
    const machineName = order.machineId?.name || 'Machine';
    const total = Number(order.snapshot?.totalAmount || 0).toLocaleString('fr-FR');
    const view = YeriaUI.createCardView('orders/yeria/my-orders/list', order.reference)
        .setDescription(machineName)
        .addStat('Statut', order.status)
        .addStat('Période', `${date(order.startDate)} – ${date(order.endDate)}`)
        .addStat('Montant', `${total} XOF`);

    if (process.env.YERIA_BASE_URL) {
        const baseUrl = process.env.YERIA_BASE_URL.replace(/\/+$/, '');
        view.addAction('Signaler un litige', 'GET', {
            href: `${baseUrl}/disputes/yeria/new?orderId=${order._id}`,
            variant: 'secondary'
        });
        view.addAction('Déclarer un paiement', 'GET', {
            href: `${baseUrl}/orders/yeria/${order._id}/declare-payment`,
            variant: 'secondary'
        });
    }
    return view;
};

const createPaymentFormView = (orderId) => YeriaUI.createFormView(
    `orders/yeria/${orderId}/declare-payment`,
    'Déclarer un paiement'
)
    .setIntro('Cette déclaration ne vaut pas vérification du paiement.')
    .addSelectField('mode', 'Mode de paiement', true, [
        { label: 'Espèces', value: 'CASH' },
        { label: 'Mobile Money', value: 'MOBILE_MONEY' }
    ])
    .addTextField('reference', 'Référence de transaction / reçu', true)
    .addTextField('notes', 'Précisions (facultatif)', false)
    .submitButton('Envoyer la déclaration', 'POST');

const renderOrdersList = async (req, res, next) => {
    try {
        const userId = req.user._id;
        const view = await createOrdersListView(userId);
        return serveYeriaView(view, res, next);
    } catch (error) {
        return next(error);
    }
};

router.get('/orders/yeria/my-orders/list', protect, renderOrdersList);
router.post('/orders/yeria/my-orders/list', protect, async (req, res, next) => {
    try {
        const body = req.body || {};
        const code = body.code || body.actionCode || body.action || '';

        if (code === 'orders_browse_machines') {
            const machineRoutes = require('./machine.routes');
            const catalogView = typeof machineRoutes.buildCatalogView === 'function'
                ? await machineRoutes.buildCatalogView({})
                : null;
            if (catalogView) {
                return serveYeriaView(catalogView, res, next);
            }
        }

        if (code === 'orders_new_request') {
            const requestRoutes = require('./request.routes');
            const requestView = typeof requestRoutes.buildRequestFormView === 'function'
                ? await requestRoutes.buildRequestFormView()
                : null;
            if (requestView) {
                return serveYeriaView(requestView, res, next);
            }
        }

        if (code === 'no-orders') {
            return res.status(204).end();
        }

        const orderId = typeof code === 'string' ? code.replace(/^order:/, '') : '';
        if (!/^[a-f\d]{24}$/i.test(orderId)) {
            return renderOrdersList(req, res, next);
        }

        const query = {
            _id: orderId,
            $or: [{ farmerId: req.user._id }, { ownerId: req.user._id }]
        };

        const order = await Order.findOne(query).populate('machineId', 'name').lean();
        if (!order) {
            return renderOrdersList(req, res, next);
        }
        return serveYeriaView(createOrderCardView(order), res, next);
    } catch (error) {
        return next(error);
    }
});

router.get('/orders/yeria/:id/declare-payment', protect, (req, res, next) =>
    serveYeriaView(createPaymentFormView(req.params.id), res, next)
);
router.post(
    '/orders/yeria/:id/declare-payment',
    protect,
    serveControllerResult(
        orderController.declarePayment,
        'Déclaration enregistrée',
        'Votre déclaration de paiement a été enregistrée. Elle doit être vérifiée séparément.'
    )
);

router.get('/orders/my-orders', protect, orderController.getMyOrders);
router.post('/orders/:id/declare-payment', protect, orderController.declarePayment);

router.buildOrdersListView = createOrdersListView;
router.buildOrderCardView = createOrderCardView;

const resolveOrderCardByCode = async (code, userId = null) => {
    const orderId = typeof code === 'string' ? code.replace(/^order:/, '') : '';
    if (!userId || !/^[a-f\d]{24}$/i.test(orderId)) {
        return createOrdersListView(null);
    }
    const order = await Order.findOne({
        _id: orderId,
        $or: [{ farmerId: userId }, { ownerId: userId }]
    }).populate('machineId', 'name').lean();
    if (!order) {
        return createOrdersListView(userId);
    }
    return createOrderCardView(order);
};

router.resolveOrderCardByCode = resolveOrderCardByCode;

module.exports = router;