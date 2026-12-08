jest.mock('@numerum-tech/yeriasdk', () => {
    const createView = (type, id, title) => {
        const view = {
            id,
            type,
            content: { title, actions: [], stats: [] }
        };
        const builder = {
            build: () => view,
            setIntro(intro) {
                view.content.intro = intro;
                return builder;
            },
            setSeverity(severity) {
                view.content.severity = severity;
                return builder;
            },
            setBody(body) {
                view.content.body = body;
                return builder;
            },
            setDescription(description) {
                view.content.description = description;
                return builder;
            },
            addStat(label, value) {
                view.content.stats.push({ label, value });
                return builder;
            },
            addAction(...args) {
                view.content.actions.push(type === 'Message'
                    ? { label: args[0], ...args[1] }
                    : { code: args[0], title: args[1], desc: args[2] });
                return builder;
            }
        };
        return builder;
    };

    return {
        YeriaUI: {
            createMessageView: (id, title) => createView('Message', id, title),
            createActionListView: (id, title) => createView('ActionList', id, title),
            createCardView: (id, title) => createView('Card', id, title),
            createFormView: (id, title) => createView('Form', id, title)
        },
        YeriaApp: jest.fn(function () {
            this.serve = (view) => ({
                payload: JSON.stringify({ view: view.build() }),
                signature: 'test'
            });
        })
    };
});

jest.mock('../src/middlewares/auth', () => ({
    protect: (req, _res, next) => {
        req.user = { _id: '64b000000000000000000001', roles: [] };
        return next();
    },
    authorize: () => (_req, _res, next) => next()
}));

const express = require('express');
const request = require('supertest');
const { Order } = require('../src/models');
const orderRoutes = require('../src/routes/order.routes');
const homeRoutes = require('../src/routes/home.routes');
const { serveControllerResult } = require('../src/utils/yeria');

const userId = '64b000000000000000000001';
const originalEnv = { ...process.env };

const createOrdersQuery = (orders) => {
    const query = {
        populate: jest.fn(() => query),
        sort: jest.fn(() => query),
        limit: jest.fn(() => query),
        lean: jest.fn().mockResolvedValue(orders)
    };
    return query;
};

const createOrderQuery = (order) => {
    const query = {
        populate: jest.fn(() => query),
        lean: jest.fn().mockResolvedValue(order)
    };
    return query;
};

afterEach(() => {
    process.env = { ...originalEnv };
    jest.restoreAllMocks();
});

test('shows an informational message and create-request action when the user has no orders', async () => {
    const find = jest.spyOn(Order, 'find').mockReturnValue(createOrdersQuery([]));

    const view = (await orderRoutes.buildOrdersListView(userId)).build();

    expect(find).toHaveBeenCalledWith({
        $or: [{ farmerId: userId }, { ownerId: userId }]
    });
    expect(view.type).toBe('Message');
    expect(view.content.body).toContain('Aucune commande effectuée');
    expect(view.content.actions).toContainEqual({
        label: 'Créer une commande',
        go: '/requests/yeria/new',
        method: 'GET'
    });
});

test('lists the user’s orders as actions that open individual order cards', async () => {
    const order = {
        _id: '64b000000000000000000002',
        reference: 'TRK-2026-001',
        status: 'CONFIRMED',
        snapshot: { totalAmount: 12500 },
        machineId: { name: 'Tracteur' }
    };
    const find = jest.spyOn(Order, 'find').mockReturnValue(createOrdersQuery([order]));

    const view = (await orderRoutes.buildOrdersListView(userId)).build();

    expect(find).toHaveBeenCalledWith({
        $or: [{ farmerId: userId }, { ownerId: userId }]
    });
    expect(view.type).toBe('ActionList');
    expect(view.content.actions).toContainEqual(expect.objectContaining({
        code: `order:${order._id}`,
        title: 'TRK-2026-001 — Tracteur'
    }));

    const findOne = jest.spyOn(Order, 'findOne').mockReturnValue(createOrderQuery(order));
    const card = (await orderRoutes.resolveOrderCardByCode(`order:${order._id}`, userId)).build();

    expect(findOne).toHaveBeenCalledWith({
        _id: order._id,
        $or: [{ farmerId: userId }, { ownerId: userId }]
    });
    expect(card.type).toBe('Card');
    expect(card.content.title).toBe(order.reference);
});

test('dispatches the home “Mes commandes” action with the authenticated user', async () => {
    process.env.YERIA_APP_ID = 'traktivo-test';
    process.env.YERIA_BASE_URL = 'https://yeria.example/api';
    process.env.SERVICE_ED25519_PRIVATE_KEY = 'test-private-key';
    jest.spyOn(Order, 'find').mockReturnValue(createOrdersQuery([]));

    const app = express();
    app.use(express.json());
    app.use('/api', homeRoutes);

    const response = await request(app)
        .post('/api/yeria/home')
        .send({ code: 'my_orders' });

    const { view } = JSON.parse(response.body.payload);
    expect(response.status).toBe(200);
    expect(view.type).toBe('Message');
    expect(Order.find).toHaveBeenCalledWith({
        $or: [
            { farmerId: userId },
            { ownerId: userId }
        ]
    });
});

test('returns successful form submissions as success MessageViews', () => {
    process.env.YERIA_APP_ID = 'traktivo-test';
    process.env.YERIA_BASE_URL = 'https://yeria.example/api';
    process.env.SERVICE_ED25519_PRIVATE_KEY = 'test-private-key';

    const response = {
        statusCode: 201,
        status(status) {
            this.statusCode = status;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        }
    };
    const controller = (_req, res) => res.status(201).json({ message: 'saved' });

    serveControllerResult(controller, 'Demande envoyée', 'Votre demande est enregistrée.')(
        {},
        response,
        jest.fn()
    );

    const { view } = JSON.parse(response.body.payload);
    expect(view.type).toBe('Message');
    expect(view.content.severity).toBe('success');
    expect(view.content.body).toBe('Votre demande est enregistrée.');
    expect(view.content.actions).toContainEqual(expect.objectContaining({
        label: "Retour à l'accueil",
        go: '/'
    }));
});
