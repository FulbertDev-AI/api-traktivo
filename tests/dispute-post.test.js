// createDispute : formulaire vide → erreur 400 claire ; envoi valide → enregistré.
// Pas de base en ligne : Order et Dispute sont mocqués.

jest.mock('../src/models', () => ({
    Order: { findById: jest.fn() },
    Dispute: { create: jest.fn() },
}));

const models = require('../src/models');
const { createDispute } = require('../src/controllers/dispute.controller');

beforeEach(() => jest.clearAllMocks());

describe('createDispute (POST /disputes)', () => {
    test('formulaire vide renvoie une erreur 400 claire, jamais "réussi"', async () => {
        const req = { body: {} };
        const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
        const next = jest.fn();

        await createDispute(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json.mock.calls[0][0].error).toContain('obligatoires');
        expect(next).not.toHaveBeenCalled();
        expect(models.Dispute.create).not.toHaveBeenCalled();
        expect(models.Order.findById).not.toHaveBeenCalled();
    });

    test('champs partiels renvoient une erreur 400', async () => {
        const req = { body: { orderId: 'order-1' } };
        const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
        const next = jest.fn();

        await createDispute(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(models.Dispute.create).not.toHaveBeenCalled();
    });

    test('envoi valide est enregistré et renvoie succès', async () => {
        const order = { _id: 'order-1', farmerId: 'farmer-1', ownerId: 'owner-1', save: jest.fn().mockResolvedValue() };
        models.Order.findById.mockResolvedValue(order);
        const created = { _id: 'dispute-1', orderId: 'order-1', status: 'OPEN' };
        models.Dispute.create.mockResolvedValue(created);

        const req = {
            body: { orderId: 'order-1', category: 'DAMAGE', description: 'Dommage constaté', evidenceUrls: [] },
            user: { _id: 'farmer-1' },
        };
        const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
        const next = jest.fn();

        await createDispute(req, res, next);

        expect(models.Order.findById).toHaveBeenCalledWith('order-1');
        expect(models.Dispute.create).toHaveBeenCalledWith({
            orderId: 'order-1',
            reportedBy: 'farmer-1',
            category: 'DAMAGE',
            description: 'Dommage constaté',
            evidenceUrls: [],
            status: 'OPEN',
        });
        expect(res.status).toHaveBeenCalledWith(201);
        expect(res.json.mock.calls[0][0].message).toContain('ouvert');
        expect(next).not.toHaveBeenCalled();
    });

    test('commande introuvable renvoie 404', async () => {
        models.Order.findById.mockResolvedValue(null);

        const req = { body: { orderId: 'order-inconnu', category: 'DAMAGE', description: 'Desc' }, user: { _id: 'u' } };
        const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
        const next = jest.fn();

        await createDispute(req, res, next);

        expect(models.Order.findById).toHaveBeenCalledWith('order-inconnu');
        expect(res.status).toHaveBeenCalledWith(404);
        expect(models.Dispute.create).not.toHaveBeenCalled();
    });
});
