// updateUserStatus, updateDisputeStatus, updateDispute : refus des statuts inventés.
// Pas de base en ligne : les modèles sont mocqués.

jest.mock('../src/models', () => ({
    User: { findByIdAndUpdate: jest.fn() },
    Dispute: { findByIdAndUpdate: jest.fn() },
}));

const models = require('../src/models');
const { updateUserStatus, updateDisputeStatus } = require('../src/controllers/admin.controller');
const { updateDispute } = require('../src/controllers/dispute.controller');

const makeRes = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn() });

beforeEach(() => jest.clearAllMocks());

describe('Statuts refusés (hors liste)', () => {
    test('updateUserStatus refuse un statut inventé (400)', async () => {
        const req = { params: { id: 'u1' }, body: { status: 'STATUT_INVENTE' } };
        const res = makeRes();
        const next = jest.fn();

        await updateUserStatus(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json.mock.calls[0][0].error).toBe('Statut utilisateur invalide');
        expect(models.User.findByIdAndUpdate).not.toHaveBeenCalled();
        expect(next).not.toHaveBeenCalled();
    });

    test('updateUserStatus accepte un statut valide', async () => {
        models.User.findByIdAndUpdate.mockResolvedValue({ _id: 'u1', status: 'SUSPENDED' });
        const req = { params: { id: 'u1' }, body: { status: 'SUSPENDED' } };
        const res = makeRes();
        const next = jest.fn();

        await updateUserStatus(req, res, next);

        expect(models.User.findByIdAndUpdate).toHaveBeenCalledWith(
            'u1',
            { status: 'SUSPENDED' },
            { new: true, runValidators: true }
        );
        expect(res.json).toHaveBeenCalled();
        expect(next).not.toHaveBeenCalled();
    });

    test('updateDisputeStatus refuse un statut inventé (400)', async () => {
        const req = { params: { id: 'd1' }, body: { status: 'STATUT_INVENTE' } };
        const res = makeRes();
        const next = jest.fn();

        await updateDisputeStatus(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json.mock.calls[0][0].error).toBe('Statut de litige invalide');
        expect(models.Dispute.findByIdAndUpdate).not.toHaveBeenCalled();
        expect(next).not.toHaveBeenCalled();
    });

    test('updateDisputeStatus accepte un statut valide', async () => {
        models.Dispute.findByIdAndUpdate.mockResolvedValue({ _id: 'd1', status: 'RESOLVED' });
        const req = { params: { id: 'd1' }, body: { status: 'CLOSED' } };
        const res = makeRes();
        const next = jest.fn();

        await updateDisputeStatus(req, res, next);

        expect(models.Dispute.findByIdAndUpdate).toHaveBeenCalledWith(
            'd1',
            { status: 'CLOSED' },
            { new: true, runValidators: true }
        );
        expect(res.json).toHaveBeenCalled();
        expect(next).not.toHaveBeenCalled();
    });

    test('updateDispute refuse un statut inventé (400)', async () => {
        const req = { params: { id: 'd1' }, body: { status: 'STATUT_INVENTE' }, user: { _id: 'admin-1' } };
        const res = makeRes();
        const next = jest.fn();

        await updateDispute(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json.mock.calls[0][0].error).toBe('Statut de litige invalide');
        expect(models.Dispute.findByIdAndUpdate).not.toHaveBeenCalled();
        expect(next).not.toHaveBeenCalled();
    });

    test('updateDispute accepte un statut valide avec runValidators', async () => {
        models.Dispute.findByIdAndUpdate.mockResolvedValue({ _id: 'd1', status: 'RESOLVED' });
        const req = {
            params: { id: 'd1' },
            body: { status: 'RESOLVED', adminDecision: 'Remboursement' },
            user: { _id: 'admin-1' },
        };
        const res = makeRes();
        const next = jest.fn();

        await updateDispute(req, res, next);

        expect(models.Dispute.findByIdAndUpdate).toHaveBeenCalledWith(
            'd1',
            expect.objectContaining({ status: 'RESOLVED' }),
            { new: true, runValidators: true }
        );
        expect(res.json).toHaveBeenCalled();
        expect(next).not.toHaveBeenCalled();
    });
});
