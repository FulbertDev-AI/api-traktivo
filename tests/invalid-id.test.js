// Identifiant invalide "abc" -> 400 avec message en français sur les routes :id.
// Pas de base en ligne : errorHandler est testé directement, et un contrôleur avec un ID invalide.

const errorHandler = require('../src/middlewares/errorHandler');

describe('errorHandler sur CastError (ID invalide)', () => {
    test('CastError avec ID "abc" renvoie 400 et un message en français', () => {
        const err = new Error('Cast to ObjectId failed for value "abc" at path "_id"');
        err.name = 'CastError';
        err.kind = 'ObjectId';
        err.value = 'abc';
        err.path = '_id';

        const req = { method: 'PATCH', url: '/api/admin/users/abc' };
        const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
        const next = jest.fn();

        errorHandler(err, req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json.mock.calls[0][0].error).toBe('Format d\'identifiant invalide');
        expect(next).not.toHaveBeenCalled();
    });

    test('autres erreurs ne sont pas transformées en 400 CastError', () => {
        const err = new Error('Quelque chose s est passe');
        const req = { method: 'GET', url: '/api/health' };
        const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
        const next = jest.fn();

        errorHandler(err, req, res, next);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json.mock.calls[0][0].error).toBe('Quelque chose s est passe');
    });
});

// Un contrôleur qui appelle next(error) avec un ID invalide doit aboutir à 400 via errorHandler.
// Test via getAllDisputes (qui appelle Dispute.find) n'est pas pertinent ; on teste updateDispute
// avec un ID invalide et un modèle Dispute qui lance CastError.
jest.mock('../src/models', () => ({
    Dispute: {
        findByIdAndUpdate: jest.fn().mockRejectedValue(Object.assign(new Error('Cast to ObjectId failed for value "abc" at path "_id"'), { name: 'CastError', kind: 'ObjectId', value: 'abc', path: '_id' })),
    },
}));

const { updateDispute } = require('../src/controllers/dispute.controller');

describe('updateDispute avec ID invalide "abc"', () => {
    beforeEach(() => jest.clearAllMocks());

    test('renvoie 400 et message en français (pas de 500 brut)', async () => {
        const req = { params: { id: 'abc' }, body: { status: 'RESOLVED' }, user: { _id: 'admin-1' } };
        const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
        const next = jest.fn();

        await updateDispute(req, res, next);

        expect(next).toHaveBeenCalled();
        const err = next.mock.calls[0][0];
        expect(err.name).toBe('CastError');

        // errorHandler doit transformer en 400 français
        const errorHandler = require('../src/middlewares/errorHandler');
        const res2 = { status: jest.fn().mockReturnThis(), json: jest.fn() };
        errorHandler(err, req, res2, jest.fn());
        expect(res2.status).toHaveBeenCalledWith(400);
        expect(res2.json.mock.calls[0][0].error).toBe('Format d\'identifiant invalide');
    });
});
