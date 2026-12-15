jest.mock('@numerum-tech/yeriasdk', () => {
    const createView = (type, id, title) => ({
        id,
        type,
        content: { title, intro: '', actions: [], description: '' },
        setIntro(value) {
            this.content.intro = value;
            return this;
        },
        setDescription(value) {
            this.content.description = value;
            return this;
        },
        addAction(code, actionTitle, description) {
            this.content.actions.push({ code, title: actionTitle, description });
            return this;
        },
        addStat() { return this; },
        addSection() { return this; },
        setImage() { return this; }
    });

    return {
        YeriaApp: jest.fn().mockImplementation(() => ({ serve: (view) => ({ view }) })),
        YeriaUI: {
            createActionListView: (id, title) => createView('ActionList', id, title),
            createFormView: (id, title) => createView('Form', id, title),
            createCardView: (id, title) => createView('Card', id, title)
        }
    };
});

jest.mock('../src/models', () => ({
    Machine: { find: jest.fn(), create: jest.fn() },
    Request: { create: jest.fn() },
    RequestLine: { create: jest.fn() }
}));

process.env.YERIA_APP_ID = 'test-app';
process.env.YERIA_BASE_URL = 'https://yeria.example.test';
process.env.SERVICE_ED25519_PRIVATE_KEY = require('crypto')
    .generateKeyPairSync('ed25519')
    .privateKey.export({ type: 'pkcs8', format: 'pem' });

const { Machine, Request, RequestLine } = require('../src/models');
const machineRoutes = require('../src/routes/machine.routes');
const machineController = require('../src/controllers/machine.controller');
const requestController = require('../src/controllers/request.controller');
const { authorize } = require('../src/middlewares/auth');
const { serveYeriaFeedback } = require('../src/utils/yeria');

const createFindQuery = (result) => ({
    select: jest.fn().mockReturnThis(),
    sort: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    lean: jest.fn().mockResolvedValue(result)
});

describe('Yeria data and actor handling', () => {
    beforeEach(() => jest.clearAllMocks());

    test('loads persisted machine records into the Yeria catalog view', async () => {
        const machine = {
            _id: '507f1f77bcf86cd799439011',
            name: 'Tracteur de test',
            brand: 'Test',
            model: 'T1',
            category: 'LABOUR',
            dailyRate: 15000,
            region: 'Maritime',
            locality: 'Lomé'
        };
        Machine.find.mockReturnValue(createFindQuery([machine]));

        const view = await machineRoutes.buildCatalogView({});

        expect(Machine.find).toHaveBeenCalledWith({ status: 'PUBLISHED' });
        expect(view.content.actions).toEqual([
            expect.objectContaining({ code: `machine:${machine._id}`, title: 'Tracteur de test — Test — T1' })
        ]);
    });

    test('explains when a filtered machine search has no available match', async () => {
        Machine.find.mockReturnValue(createFindQuery([]));

        const view = await machineRoutes.buildCatalogView({ keyword: 'Introuvable' });

        expect(view.content.intro).toMatch(/Aucune machine disponible/);
        expect(view.content.actions[0].title).toBe('Aucun résultat trouvé');
    });

    test('stores a machine under the authenticated provider', async () => {
        Machine.create.mockResolvedValue({ _id: 'machine-id' });
        const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

        await machineController.createMachine({
            body: { name: 'Tracteur', category: 'LABOUR', dailyRate: 15000 },
            files: [],
            user: { _id: 'provider-id', roles: ['OWNER'] }
        }, res, jest.fn());

        expect(Machine.create).toHaveBeenCalledWith(expect.objectContaining({ ownerId: 'provider-id' }));
        expect(res.status).toHaveBeenCalledWith(201);
    });

    test('stores a request under the authenticated farmer', async () => {
        Request.create.mockResolvedValue({ _id: 'request-id' });
        RequestLine.create.mockResolvedValue({});
        const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

        await requestController.createRequest({
            body: { workType: 'LABOUR', startDate: '2026-12-10', endDate: '2026-12-10' },
            user: { _id: 'farmer-id', roles: ['FARMER'] }
        }, res, jest.fn());

        expect(Request.create).toHaveBeenCalledWith(expect.objectContaining({ farmerId: 'farmer-id' }));
        expect(RequestLine.create).toHaveBeenCalledWith(expect.objectContaining({ requestId: 'request-id' }));
        expect(res.status).toHaveBeenCalledWith(201);
    });

    test('keeps provider and farmer authorization separate', () => {
        const ownerNext = jest.fn();
        const ownerResponse = { status: jest.fn().mockReturnThis(), json: jest.fn() };
        authorize('OWNER')({ user: { roles: ['FARMER'] } }, ownerResponse, ownerNext);
        expect(ownerResponse.status).toHaveBeenCalledWith(403);
        expect(ownerNext).not.toHaveBeenCalled();

        const farmerNext = jest.fn();
        authorize('FARMER')({ user: { roles: ['FARMER'] } }, {
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        }, farmerNext);
        expect(farmerNext).toHaveBeenCalledTimes(1);
    });

    test('returns a visible success card after a successful submission', () => {
        const middleware = serveYeriaFeedback('Machine ajoutée', 'Elle attend sa publication.');
        const res = { statusCode: 201, json: jest.fn((payload) => payload) };
        let response;

        middleware({ body: {} }, res, () => {
            response = res.json({ _id: 'machine-id' });
        });

        expect(response.view).toMatchObject({
            id: 'yeria/result',
            content: { title: 'Machine ajoutée', description: 'Elle attend sa publication.' }
        });
    });

    test('returns a clear message when the user role is not allowed', () => {
        const middleware = serveYeriaFeedback('Machine ajoutée', 'Succès.');
        const res = {
            statusCode: 403,
            status(code) {
                this.statusCode = code;
                return this;
            },
            json: jest.fn((payload) => payload)
        };
        let response;

        middleware({ body: {} }, res, () => {
            response = res.status(403).json({ error: 'Accès refusé.' });
        });

        expect(response.view.content.title).toBe('Action non effectuée');
        expect(response.view.content.description).toMatch(/rôle/i);
    });
});