// Accès interdit : un utilisateur non-ADMIN ne doit pas appeler updateUserStatus,
// updateDisputeStatus ni updateDispute.
// Pas de base en ligne : on teste le middleware authorize directement.

const { protect, requireActiveAccount, authorize } = require('../src/middlewares/auth');

describe('Droits daccès (authorize)', () => {
    test('un utilisateur sans role ADMIN est refuse par authorize(ADMIN)', () => {
        const req = { user: { _id: 'u1', roles: ['FARMER'] } };
        const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
        const next = jest.fn();

        authorize('ADMIN')(req, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json.mock.calls[0][0].error).toContain('ADMIN');
        expect(next).not.toHaveBeenCalled();
    });

    test('un utilisateur avec role ADMIN est autorise par authorize(ADMIN)', () => {
        const req = { user: { _id: 'a1', roles: ['ADMIN'] } };
        const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
        const next = jest.fn();

        authorize('ADMIN')(req, res, next);

        expect(next).toHaveBeenCalled();
        expect(res.status).not.toHaveBeenCalled();
    });

    test('un utilisateur sans aucun role est refuse', () => {
        const req = { user: { _id: 'u2', roles: [] } };
        const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
        const next = jest.fn();

        authorize('ADMIN')(req, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(next).not.toHaveBeenCalled();
    });

    test('un utilisateur FARMER ne peut pas modifier un litige qui ne lui appartient pas (pas de bypass)', () => {
        // Les routes PATCH /disputes/:id et /admin/disputes/:id/status sont protegées
        // par authorize('ADMIN') uniquement (admin.routes.js:6, dispute.routes.js:48).
        // Un FARMER na donc aucun droit dappel sur ces controleurs.
        const farmer = { user: { _id: 'u3', roles: ['FARMER'] } };
        const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
        const next = jest.fn();

        authorize('ADMIN')(farmer, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
    });
});
