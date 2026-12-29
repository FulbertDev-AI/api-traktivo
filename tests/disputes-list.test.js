// getAllDisputes : doit renvoyer farmerName et ownerName via la commande (orderId).
// Pas de base en ligne : Dispute est mocqué.

jest.mock('../src/models', () => ({
    Dispute: {
        find: jest.fn().mockReturnThis(),
        populate: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue([
            {
                _id: 'disp-1',
                category: 'DAMAGE',
                reportedBy: { fullName: 'Signaleur' },
                orderId: {
                    reference: 'CMD-12345678',
                    farmerId: { fullName: 'Kofi Mensah' },
                    ownerId: { fullName: 'Ama Mensah' },
                },
            },
        ]),
        countDocuments: jest.fn().mockResolvedValue(1),
    },
}));

const models = require('../src/models');
const { getAllDisputes } = require('../src/controllers/admin.controller');

beforeEach(() => jest.clearAllMocks());

describe('getAllDisputes (admin)', () => {
    test('renvoie farmerName et ownerName depuis orderId', async () => {
        const req = { query: { page: '1', limit: '20' } };
        const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
        const next = jest.fn();

        await getAllDisputes(req, res, next);

        expect(next).not.toHaveBeenCalled();
        const payload = res.json.mock.calls[0][0];
        expect(payload.items).toHaveLength(1);

        const item = payload.items[0];
        expect(item.farmerName).toBe('Kofi Mensah');
        expect(item.ownerName).toBe('Ama Mensah');
        expect(item.reporterName).toBe('Signaleur');
        expect(item.orderReference).toBe('CMD-12345678');
    });
});
