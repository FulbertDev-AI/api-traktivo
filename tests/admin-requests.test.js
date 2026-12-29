// getAllRequests : les devis doivent être regroupés par demande (une seule requête Quote.find).
// Aucun modèle n'est réellement appelé : Request et Quote sont mocqués (pas de base en ligne).

jest.mock('../src/models', () => {
    const requestData = [
        {
            _id: 'req-1',
            workType: 'LABOUR',
            fieldLocation: { locality: 'Lomé', region: 'Maritime' },
            farmerId: { fullName: 'Kofi Mensah', phone: '+22870000001' },
        },
    ];

    const quotes = [
        { _id: 'q1', requestId: 'req-1', totalAmount: 50000, status: 'SENT' },
        { _id: 'q2', requestId: 'req-1', totalAmount: 45000, status: 'DRAFT' },
    ];

    return {
        Request: {
            find: jest.fn(() => ({
                populate: jest.fn(() => ({
                    sort: jest.fn(() => ({
                        skip: jest.fn(() => ({
                            limit: jest.fn(() => ({
                                lean: jest.fn().mockResolvedValue(requestData),
                            })),
                        })),
                    })),
                })),
            })),
            countDocuments: jest.fn().mockResolvedValue(1),
        },
        Quote: {
            find: jest.fn().mockResolvedValue(quotes),
        },
    };
});

const { getAllRequests } = require('../src/controllers/admin.controller');
const models = require('../src/models');

describe('getAllRequests (admin)', () => {
    test('renvoie les devis regroupés par demande en une seule requête (2 devis sur une même demande)', async () => {
        const req = { query: {} };
        const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
        const next = jest.fn();

        await getAllRequests(req, res, next);

        // Une seule requête pour tous les devis (pas une requête par demande).
        expect(models.Quote.find).toHaveBeenCalledTimes(1);
        expect(models.Quote.find).toHaveBeenCalledWith({ requestId: { $in: ['req-1'] } });

        const payload = res.json.mock.calls[0][0];
        expect(payload.items).toHaveLength(1);

        const item = payload.items[0];
        // Format attendu par l'écran web (requests/page.tsx) : un tableau quotes sur chaque demande.
        expect(Array.isArray(item.quotes)).toBe(true);
        expect(item.quotes).toHaveLength(2);
        expect(item.quotes[0].totalAmount).toBe(50000);
        expect(item.quotes[0].status).toBe('SENT');
        expect(item.quotes[1].totalAmount).toBe(45000);
        expect(item.quotes[1].status).toBe('DRAFT');

        expect(item.farmerName).toBe('Kofi Mensah');
        expect(item.location).toBe('Lomé');
        expect(next).not.toHaveBeenCalled();
    });
});
