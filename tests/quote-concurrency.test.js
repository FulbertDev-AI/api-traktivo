const mongoose = require('mongoose');

jest.mock('../src/models', () => ({
    Quote: {
        findById: jest.fn(),
        findOneAndUpdate: jest.fn(),
        updateOne: jest.fn()
    },
    Order: {
        findOne: jest.fn(),
        create: jest.fn()
    },
    Request: {},
    RequestLine: {},
    Machine: {
        findById: jest.fn()
    },
    Availability: {
        findOne: jest.fn(),
        create: jest.fn(),
        deleteOne: jest.fn()
    }
}));

const { Quote, Order, Machine, Availability } = require('../src/models');
const { acceptQuote } = require('../src/controllers/quote.controller');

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

const quoteId = new mongoose.Types.ObjectId();
const farmerId = new mongoose.Types.ObjectId();
const ownerId = new mongoose.Types.ObjectId();
const machineId = new mongoose.Types.ObjectId();
const requestId = new mongoose.Types.ObjectId();

const makeQuote = () => ({
    _id: quoteId,
    farmerId,
    ownerId,
    machineId,
    requestId: {
        _id: requestId,
        startDate: new Date('2026-01-10T08:00:00.000Z'),
        endDate: new Date('2026-01-12T18:00:00.000Z')
    },
    status: 'SENT',
    basePricePerDay: 25000,
    days: 3,
    totalAmount: 75000,
    inclusions: { driver: false, fuel: false }
});

const createReq = () => ({
    params: { id: quoteId.toString() },
    user: { _id: farmerId }
});

describe('acceptQuote — réservation atomique et conflits', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        const quote = makeQuote();
        Quote.findById.mockReturnValue({
            populate: jest.fn().mockResolvedValue(quote)
        });
        Quote.findOneAndUpdate.mockReturnValue({
            populate: jest.fn().mockResolvedValue(quote)
        });
        Quote.updateOne.mockReturnValue(Promise.resolve({}));
        Machine.findById.mockResolvedValue({ _id: machineId, name: 'Tracteur' });
        Availability.findOne.mockReturnValue(Promise.resolve(null));
        Availability.create.mockResolvedValue({ _id: new mongoose.Types.ObjectId() });
        Availability.deleteOne.mockReturnValue(Promise.resolve({}));
        Order.findOne.mockReturnValue(Promise.resolve(null));
        Order.create.mockResolvedValue({
            _id: new mongoose.Types.ObjectId(),
            status: 'CONFIRMED'
        });
    });

    test('réserve les jours et crée la commande', async () => {
        const res = createRes();
        const next = jest.fn();

        await acceptQuote(createReq(), res, next);

        expect(next).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(200);
        expect(Availability.create).toHaveBeenCalledWith(expect.objectContaining({
            machineId,
            bookedDays: ['2026-01-10', '2026-01-11', '2026-01-12'],
            type: 'BOOKED'
        }));
        expect(Order.create).toHaveBeenCalledWith(expect.objectContaining({
            quoteId,
            machineId,
            status: 'CONFIRMED'
        }));
    });

    test('renvoie 409 si une réservation existe déjà sur la période', async () => {
        Availability.findOne.mockReturnValue(Promise.resolve({ _id: 'existing-availability' }));
        const res = createRes();
        const next = jest.fn();

        await acceptQuote(createReq(), res, next);

        expect(next).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.body.code).toBe('RESERVATION_CONFLICT');
        expect(Availability.create).not.toHaveBeenCalled();
        expect(Order.create).not.toHaveBeenCalled();
        expect(Quote.updateOne).toHaveBeenCalledWith(
            { _id: quoteId, status: 'ACCEPTED' },
            { $set: { status: 'SENT' } }
        );
    });

    test('renvoie 409 si l’index unique rejette une acceptation concurrente', async () => {
        Availability.create.mockRejectedValue({ code: 11000 });
        const res = createRes();
        const next = jest.fn();

        await acceptQuote(createReq(), res, next);

        expect(next).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.body.code).toBe('RESERVATION_CONFLICT');
        expect(Order.create).not.toHaveBeenCalled();
        expect(Quote.updateOne).toHaveBeenCalled();
    });

    test('renvoie 409 si le devis a déjà été réclamé par une requête concurrente', async () => {
        Quote.findOneAndUpdate.mockReturnValue({
            populate: jest.fn().mockResolvedValue(null)
        });
        const res = createRes();
        const next = jest.fn();

        await acceptQuote(createReq(), res, next);

        expect(next).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.body.code).toBe('QUOTE_ALREADY_PROCESSED');
        expect(Availability.create).not.toHaveBeenCalled();
        expect(Order.create).not.toHaveBeenCalled();
    });

    test('libère la disponibilité et le devis si la création de commande échoue', async () => {
        const availabilityId = new mongoose.Types.ObjectId();
        Availability.create.mockResolvedValue({ _id: availabilityId });
        Order.create.mockRejectedValue(new Error('DB failure'));
        const res = createRes();
        const next = jest.fn();

        await acceptQuote(createReq(), res, next);

        expect(next).toHaveBeenCalled();
        expect(Availability.deleteOne).toHaveBeenCalledWith({ _id: availabilityId });
        expect(Quote.updateOne).toHaveBeenCalled();
    });
});
