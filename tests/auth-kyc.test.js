jest.mock('../src/models', () => ({
    User: { findById: jest.fn() }
}));

const jwt = require('jsonwebtoken');
const { User } = require('../src/models');
const { protect, requireActiveAccount } = require('../src/middlewares/auth');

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

describe('séparation authentification / validation KYC', () => {
    const originalSecret = process.env.JWT_SECRET;

    beforeAll(() => {
        process.env.JWT_SECRET = 'test-secret';
    });

    afterAll(() => {
        process.env.JWT_SECRET = originalSecret;
    });

    beforeEach(() => jest.clearAllMocks());

    const mockUser = (status) => {
        const user = { _id: 'user-1', roles: ['FARMER'], status };
        User.findById.mockReturnValue({
            select: jest.fn().mockResolvedValue(user)
        });
        return user;
    };

    const token = jwt.sign({ id: 'user-1' }, 'test-secret');

    test('protect laisse passer un compte PENDING et le rend disponible dans req.user', async () => {
        const user = mockUser('PENDING');
        const req = { headers: { authorization: `Bearer ${token}` } };
        const res = createRes();
        const next = jest.fn();

        await protect(req, res, next);

        expect(next).toHaveBeenCalled();
        expect(req.user).toBe(user);
        expect(res.status).not.toHaveBeenCalled();
    });

    test('protect refuse toujours un compte SUSPENDED avec ACCOUNT_BLOCKED', async () => {
        mockUser('SUSPENDED');
        const req = { headers: { authorization: `Bearer ${token}` } };
        const res = createRes();
        const next = jest.fn();

        await protect(req, res, next);

        expect(next).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.body.code).toBe('ACCOUNT_BLOCKED');
    });

    test('requireActiveAccount refuse PENDING avec KYC_PENDING', () => {
        const req = { user: { status: 'PENDING' } };
        const res = createRes();
        const next = jest.fn();

        requireActiveAccount(req, res, next);

        expect(next).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.body.code).toBe('KYC_PENDING');
    });

    test('requireActiveAccount autorise ACTIVE', () => {
        const req = { user: { status: 'ACTIVE' } };
        const res = createRes();
        const next = jest.fn();

        requireActiveAccount(req, res, next);

        expect(next).toHaveBeenCalled();
        expect(res.status).not.toHaveBeenCalled();
    });
});
