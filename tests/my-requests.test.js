// getMyRequests : ne doit plus planter sur populate('requestLines').
// Les lignes sont chargées par une requête séparée RequestLine.find (pas de base en ligne).

jest.mock('../src/models', () => {
    const requests = [
        { _id: 'req-1', farmerId: 'user-1', workType: 'LABOUR' },
        { _id: 'req-2', farmerId: 'user-1', workType: 'SEMIS' },
    ];
    const lines = [
        { _id: 'line-1', requestId: 'req-1', machineType: 'Tracteur', status: 'PENDING' },
        { _id: 'line-2', requestId: 'req-1', machineType: 'Motoculteur', status: 'ASSIGNED' },
    ];

    return {
        Request: {
            find: jest.fn(() => ({
                sort: jest.fn(() => ({
                    lean: jest.fn().mockResolvedValue(requests),
                })),
            })),
        },
        RequestLine: {
            find: jest.fn(() => ({
                lean: jest.fn().mockResolvedValue(lines),
            })),
        },
    };
});

const models = require('../src/models');
const { getMyRequests } = require('../src/controllers/request.controller');

beforeEach(() => jest.clearAllMocks());

describe('getMyRequests (my-requests)', () => {
    test('ne plante pas sur requestLines et charge les lignes par requête séparée', async () => {
        const req = { user: { _id: 'user-1' } };
        const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
        const next = jest.fn();

        await getMyRequests(req, res, next);

        expect(next).not.toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledTimes(1);

        const payload = res.json.mock.calls[0][0];
        expect(payload).toHaveLength(2);

        const first = payload.find((r) => r._id === 'req-1');
        expect(Array.isArray(first.requestLines)).toBe(true);
        expect(first.requestLines).toHaveLength(2);
        expect(first.requestLines[0].machineType).toBe('Tracteur');

        const second = payload.find((r) => r._id === 'req-2');
        expect(second.requestLines).toEqual([]);

        // Une seule requête pour toutes les lignes (pas une par demande).
        expect(models.RequestLine.find).toHaveBeenCalledTimes(1);
        expect(models.RequestLine.find).toHaveBeenCalledWith({
            requestId: { $in: ['req-1', 'req-2'] },
        });
    });

    test('gère une liste vide sans appeler RequestLine.find', async () => {
        models.Request.find.mockReturnValue({
            sort: jest.fn().mockReturnValue({
                lean: jest.fn().mockResolvedValue([]),
            }),
        });

        const req = { user: { _id: 'user-1' } };
        const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
        const next = jest.fn();

        await getMyRequests(req, res, next);

        expect(models.RequestLine.find).not.toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith([]);
    });
});
