jest.mock('../src/models', () => ({
    Machine: {
        create: jest.fn(),
        findOne: jest.fn(),
        findOneAndDelete: jest.fn()
    }
}));

const { Machine } = require('../src/models');
const machineController = require('../src/controllers/machine.controller');

const createRes = () => {
    const res = { statusCode: 200 };
    res.status = jest.fn((code) => {
        res.statusCode = code;
        return res;
    });
    res.json = jest.fn((body) => {
        res.body = body;
        return res;
    });
    return res;
};

describe('allowlist des champs machine', () => {
    beforeEach(() => jest.clearAllMocks());

    test('createMachine ignore status, ownerId et photos injectés', async () => {
        Machine.create.mockImplementation(async (data) => ({ _id: 'machine-1', ...data }));
        const res = createRes();
        const next = jest.fn();

        await machineController.createMachine({
            user: { _id: 'owner-1' },
            body: {
                name: 'Tracteur',
                category: 'LABOUR',
                dailyRate: 25000,
                region: 'Maritime',
                locality: 'Lomé',
                status: 'PUBLISHED',
                ownerId: 'attacker-1',
                photos: ['https://evil.example/photo.png'],
                createdAt: '2020-01-01'
            }
        }, res, next);

        expect(next).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(201);
        const data = Machine.create.mock.calls[0][0];
        expect(data).toEqual(expect.objectContaining({
            name: 'Tracteur',
            category: 'LABOUR',
            dailyRate: 25000,
            ownerId: 'owner-1',
            status: 'DRAFT'
        }));
        expect(data).not.toHaveProperty('photos');
        expect(data).not.toHaveProperty('createdAt');
    });

    test('updateMachine ne permet pas de modifier status, ownerId ni photos via le corps', async () => {
        const machine = {
            _id: 'machine-1',
            ownerId: 'owner-1',
            name: 'Ancienne machine',
            status: 'DRAFT',
            photos: ['/uploads/existing.png'],
            save: jest.fn().mockResolvedValue(true)
        };
        Machine.findOne.mockResolvedValue(machine);
        const res = createRes();
        const next = jest.fn();

        await machineController.updateMachine({
            user: { _id: 'owner-1' },
            params: { id: 'machine-1' },
            body: {
                name: 'Nouvelle machine',
                status: 'PUBLISHED',
                ownerId: 'attacker-1',
                photos: ['https://evil.example/photo.png']
            }
        }, res, next);

        expect(next).not.toHaveBeenCalled();
        expect(machine.name).toBe('Nouvelle machine');
        expect(machine.status).toBe('DRAFT');
        expect(machine.ownerId).toBe('owner-1');
        expect(machine.photos).toEqual(['/uploads/existing.png']);
        expect(machine.save).toHaveBeenCalled();
    });
});
