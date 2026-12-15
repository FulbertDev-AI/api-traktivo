const request = require('supertest');
process.env.CLIENT_URL = 'http://localhost:3000';

jest.mock('@numerum-tech/yeriasdk', () => {
    const createView = (type, id, title) => {
        const view = {
            id,
            type,
            content: { title, intro: '', actions: [], fields: [] }
        };
        let proxy;
        proxy = new Proxy(view, {
            get(target, property) {
                if (property === 'then') return undefined;
                if (property in target) return target[property];
                return (...args) => {
                    if (property === 'setIntro') target.content.intro = args[0];
                    if (property === 'addAction') {
                        target.content.actions.push({ code: args[0], title: args[1] });
                    }
                    if (String(property).endsWith('Field')) {
                        target.content.fields.push({ fieldId: args[0] });
                    }
                    return proxy;
                };
            }
        });
        return proxy;
    };

    return {
        YeriaApp: jest.fn(),
        YeriaUI: {
            createActionListView: (id, title) => createView('ActionList', id, title),
            createFormView: (id, title) => createView('Form', id, title),
            createCardView: (id, title) => createView('Card', id, title)
        }
    };
});

jest.mock('../src/utils/yeria', () => ({
    serveYeriaView: (view, res) => res.json({ view }),
    serveYeriaFeedback: (title, description) => (req, res, next) => {
        const originalJson = res.json.bind(res);
        res.json = (result) => originalJson({ result, title, description });
        next();
    },
    serveControllerResult: (controller) => controller
}));

const app = require('../src/app');
const machineRoutes = require('../src/routes/machine.routes');

describe('Yeria mobile routes', () => {
    test('serves the home menu with the six expected actions', async () => {
        const response = await request(app).get('/api/yeria/home');

        expect(response.status).toBe(200);
        expect(response.body.view.id).toBe('yeria-home');
        expect(response.body.view.type).toBe('ActionList');
        expect(response.body.view.content.actions.map(({ code }) => code)).toEqual([
            'browse_machines',
            'search_machine',
            'new_machine',
            'new_request',
            'my_orders',
            'disputes',
            'about_traktivo'
        ]);
    });

    test('serves the home menu from the configured service base URL', async () => {
        const response = await request(app).get('/api');

        expect(response.status).toBe(200);
        expect(response.body.view.id).toBe('yeria-home');
    });

    test('dispatches public home actions to the corresponding Yeria views', async () => {
        const response = await request(app)
            .post('/api/yeria/home')
            .send({ code: 'new_request' });

        expect(response.status).toBe(200);
        expect(response.body.view.id).toBe('requests/yeria/new');
        expect(response.body.view.type).toBe('Form');
    });

    test('dispatches the Parcourir action to the machine catalog endpoint', async () => {
        const catalogView = {
            id: 'machines/yeria/catalog',
            type: 'Message',
            content: { title: 'Catalogue des machines' }
        };
        const originalBuilder = machineRoutes.buildCatalogView;
        const buildCatalogView = jest.fn().mockResolvedValue(catalogView);
        machineRoutes.buildCatalogView = buildCatalogView;

        let response;
        try {
            response = await request(app)
                .post('/api/yeria/home')
                .send({ code: 'browse_machines' });
        } finally {
            machineRoutes.buildCatalogView = originalBuilder;
        }

        expect(response.status).toBe(200);
        expect(response.body.view).toEqual(catalogView);
        expect(buildCatalogView).toHaveBeenCalledWith({});
    });

    test('dispatches menu actions when Yeria base URL has no /api suffix', async () => {
        const response = await request(app)
            .post('/yeria/home')
            .send({ code: 'new_request' });

        expect(response.status).toBe(200);
        expect(response.body.view.id).toBe('requests/yeria/new');
        expect(response.body.view.type).toBe('Form');
    });

    test('serves Yeria destination forms from a root service URL', async () => {
        const response = await request(app).get('/requests/yeria/new');

        expect(response.status).toBe(200);
        expect(response.body.view.id).toBe('requests/yeria/new');
        expect(response.body.view.type).toBe('Form');
    });

    test.each([
        ['new_machine', 'machines/yeria/new', 'Form'],
        ['search_machine', 'machines/yeria/search', 'Form'],
        ['new_request', 'requests/yeria/new', 'Form'],
        ['my_orders', 'orders/yeria/access-required', 'Card'],
        ['disputes', 'disputes/yeria/new', 'Form']
    ])('navigates the %s action to its screen', async (code, viewId, type) => {
        const response = await request(app)
            .post('/api')
            .send({ action: { code } });

        expect(response.status).toBe(200);
        expect(response.body.view.id).toBe(viewId);
        expect(response.body.view.type).toBe(type);
    });

    test('requires a bearer identity for private Yeria data and submissions', async () => {
        const responses = await Promise.all([
            request(app).get('/api/orders/yeria/my-orders/list'),
            request(app).post('/api/machines/yeria/new').send({}),
            request(app).post('/api/disputes/yeria/new').send({})
        ]);

        expect(responses.map(({ status }) => status)).toEqual([401, 401, 401]);
    });

    test('restricts admin routes to authenticated users', async () => {
        const responses = await Promise.all([
            request(app).get('/api/admin/payments'),
            request(app).get('/api/admin/export?type=payments')
        ]);

        expect(responses.map(({ status }) => status)).toEqual([401, 401]);
    });

    test('allows the configured web origin and credentials in CORS', async () => {
        const response = await request(app)
            .options('/api/admin/payments')
            .set('Origin', 'http://localhost:3000')
            .set('Access-Control-Request-Method', 'GET');

        expect(response.headers['access-control-allow-origin']).toBe('http://localhost:3000');
        expect(response.headers['access-control-allow-credentials']).toBe('true');

        const rejectedOrigin = await request(app)
            .options('/api/admin/payments')
            .set('Origin', 'https://untrusted.example')
            .set('Access-Control-Request-Method', 'GET');
        expect(rejectedOrigin.headers['access-control-allow-origin']).toBeUndefined();
    });
});
