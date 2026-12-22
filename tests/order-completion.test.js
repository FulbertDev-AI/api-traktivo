jest.mock('../src/models', () => ({
    Order: {
        findById: jest.fn(),
        findOneAndUpdate: jest.fn()
    },
    Payment: {},
    Review: {
        create: jest.fn()
    }
}));

const { Order, Review } = require('../src/models');
const { completeOrder } = require('../src/controllers/order.controller');
const { createReview } = require('../src/controllers/review.controller');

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

const farmerId = 'farmer-1';
const ownerId = 'owner-1';

const makeOrder = (overrides = {}) => ({
    _id: 'order-1',
    farmerId,
    ownerId,
    status: 'CONFIRMED',
    ...overrides
});

describe('completeOrder', () => {
    beforeEach(() => jest.clearAllMocks());

    test('un participant peut clôturer une location confirmée', async () => {
        Order.findById.mockResolvedValue(makeOrder());
        Order.findOneAndUpdate.mockResolvedValue(makeOrder({ status: 'COMPLETED' }));
        const res = createRes();
        const next = jest.fn();

        await completeOrder({
            params: { id: 'order-1' },
            user: { _id: farmerId, roles: ['FARMER'] },
            body: { completionNotes: 'Machine rendue' }
        }, res, next);

        expect(next).not.toHaveBeenCalled();
        expect(res.statusCode).toBe(200);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
            order: expect.objectContaining({ status: 'COMPLETED' })
        }));
        expect(Order.findOneAndUpdate).toHaveBeenCalledWith(
            { _id: 'order-1', status: { $in: ['CONFIRMED', 'IN_PROGRESS'] } },
            {
                $set: expect.objectContaining({
                    status: 'COMPLETED',
                    completionNotes: 'Machine rendue'
                })
            },
            { new: true, runValidators: true }
        );
    });

    test('un administrateur peut clôturer la commande', async () => {
        Order.findById.mockResolvedValue(makeOrder({ status: 'IN_PROGRESS' }));
        Order.findOneAndUpdate.mockResolvedValue(makeOrder({ status: 'COMPLETED' }));
        const res = createRes();
        const next = jest.fn();

        await completeOrder({
            params: { id: 'order-1' },
            user: { _id: 'admin-1', roles: ['ADMIN'] },
            body: {}
        }, res, next);

        expect(res.statusCode).toBe(200);
        expect(res.json).toHaveBeenCalled();
    });

    test('un tiers reçoit 403', async () => {
        Order.findById.mockResolvedValue(makeOrder());
        const res = createRes();
        const next = jest.fn();

        await completeOrder({
            params: { id: 'order-1' },
            user: { _id: 'intrus-1', roles: ['FARMER'] },
            body: {}
        }, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(Order.findOneAndUpdate).not.toHaveBeenCalled();
    });

    test('une commande déjà terminée ou non confirmée renvoie 409', async () => {
        for (const status of ['COMPLETED', 'PENDING_CONFIRMATION', 'CANCELLED', 'DISPUTED']) {
            Order.findById.mockResolvedValue(makeOrder({ status }));
            const res = createRes();
            const next = jest.fn();

            await completeOrder({
                params: { id: 'order-1' },
                user: { _id: ownerId, roles: ['OWNER'] },
                body: {}
            }, res, next);

            expect(res.status).toHaveBeenCalledWith(409);
        }
        expect(Order.findOneAndUpdate).not.toHaveBeenCalled();
    });
});

describe('createReview — dépôt uniquement après clôture', () => {
    beforeEach(() => jest.clearAllMocks());

    test('refuse un avis tant que la location n’est pas terminée', async () => {
        Order.findById.mockResolvedValue(makeOrder({ status: 'CONFIRMED' }));
        const res = createRes();
        const next = jest.fn();

        await createReview({
            user: { _id: farmerId },
            body: { orderId: 'order-1', rating: 5, comment: 'Très bien' }
        }, res, next);

        expect(res.status).toHaveBeenCalledWith(409);
        expect(Review.create).not.toHaveBeenCalled();
    });

    test('accepte un avis après clôture de la location', async () => {
        Order.findById.mockResolvedValue(makeOrder({ status: 'COMPLETED' }));
        Review.create.mockResolvedValue({ _id: 'review-1' });
        const res = createRes();
        const next = jest.fn();

        await createReview({
            user: { _id: farmerId },
            body: { orderId: 'order-1', rating: 5, comment: 'Très bien' }
        }, res, next);

        expect(next).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(201);
        expect(Review.create).toHaveBeenCalledWith(expect.objectContaining({
            orderId: 'order-1',
            authorId: farmerId,
            targetId: ownerId,
            rating: 5
        }));
    });
});
