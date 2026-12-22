const express = require('express');
const request = require('supertest');
const fs = require('fs');
const path = require('path');

jest.mock('../src/models', () => ({
    User: { findOne: jest.fn() },
    Machine: { exists: jest.fn() }
}));

const { User, Machine } = require('../src/models');
const { verificationRoot, uploadsRoot } = require('../src/config/uploads');
const { getVerificationDoc } = require('../src/controllers/user.controller');
const uploadRoutes = require('../src/routes/upload.routes');

const createRes = () => {
    const res = { headers: {} };
    res.status = jest.fn((code) => {
        res.statusCode = code;
        return res;
    });
    res.json = jest.fn((body) => {
        res.body = body;
        return res;
    });
    res.setHeader = jest.fn((name, value) => {
        res.headers[name] = value;
        return res;
    });
    res.sendFile = jest.fn((filePath) => {
        res.sentFile = filePath;
        return res;
    });
    return res;
};

describe('accès aux justificatifs', () => {
    const filename = 'docs-123.png';
    const owner = { _id: 'owner-1', roles: ['FARMER'] };

    beforeEach(() => {
        jest.clearAllMocks();
        User.findOne.mockReturnValue({
            select: jest.fn().mockResolvedValue(owner)
        });
        jest.spyOn(fs, 'existsSync').mockImplementation((target) =>
            String(target) === path.join(verificationRoot, filename)
        );
    });

    afterEach(() => jest.restoreAllMocks());

    const createReq = (user) => ({
        params: { filename },
        user
    });

    test('le propriétaire du document peut le consulter', async () => {
        const res = createRes();
        const next = jest.fn();

        await getVerificationDoc(createReq(owner), res, next);

        expect(next).not.toHaveBeenCalled();
        expect(res.sendFile).toHaveBeenCalledWith(path.join(verificationRoot, filename));
        expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
    });

    test('un autre utilisateur sans rôle ADMIN reçoit 403', async () => {
        const res = createRes();
        const next = jest.fn();

        await getVerificationDoc(createReq({ _id: 'other-1', roles: ['OWNER'] }), res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.sendFile).not.toHaveBeenCalled();
    });

    test('un administrateur peut consulter le document', async () => {
        const res = createRes();
        const next = jest.fn();

        await getVerificationDoc(createReq({ _id: 'admin-1', roles: ['ADMIN'] }), res, next);

        expect(res.sendFile).toHaveBeenCalled();
    });

    test('un nom de fichier avec traversée de dossier est refusé', async () => {
        const res = createRes();
        const next = jest.fn();

        await getVerificationDoc({
            params: { filename: '../secret.png' },
            user: owner
        }, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(User.findOne).not.toHaveBeenCalled();
    });
});

describe('route /uploads — photos machines uniquement', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    const app = express();
    app.use('/uploads', uploadRoutes);

    test('refuse un fichier non référencé par une machine', async () => {
        Machine.exists.mockReturnValue(Promise.resolve(null));

        const response = await request(app).get('/uploads/docs-123.png');

        expect(response.status).toBe(404);
    });

    test('sert une photo référencée par une machine', async () => {
        Machine.exists.mockReturnValue(Promise.resolve({ _id: 'machine-1' }));
        fs.mkdirSync(uploadsRoot, { recursive: true });
        const photoName = `test-machine-photo-${Date.now()}.png`;
        const photoPath = path.join(uploadsRoot, photoName);
        fs.writeFileSync(photoPath, Buffer.from([0x89, 0x50, 0x4E, 0x47]));

        try {
            const response = await request(app).get(`/uploads/${photoName}`);
            expect(response.status).toBe(200);
        } finally {
            fs.rmSync(photoPath, { force: true });
        }
    });
});
