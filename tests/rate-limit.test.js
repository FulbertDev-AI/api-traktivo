// Rate limiting : IP vue par l'API, limite stricte sur la connexion, X-Forwarded-For ignoré.
// Il n'y a pas de connexion à MongoDB ici : on teste le middleware express sur l'app exportée.
process.env.API_TRUST_PROXY = '0';

// @numerum-tech/yeriasdk contient du TypeScript/ESM que Jest ne transforme pas.
jest.mock('@numerum-tech/yeriasdk', () => {
    const chainable = {
        setIntro() { return this; },
        addAction() { return this; },
        setDescription() { return this; },
        addStat() { return this; },
        addSection() { return this; },
        setImage() { return this; },
        addSelectField() { return this; },
        addTextField() { return this; },
        addHiddenField() { return this; },
        addDateField() { return this; },
        addNumberField() { return this; },
        submitButton() { return this; },
        addIcon() { return this; },
    };
    return {
        YeriaUI: {
            createActionListView: () => ({ ...chainable }),
            createFormView: () => ({ ...chainable }),
            createCardView: () => ({ ...chainable, setSubtitle() { return this; } }),
        },
        YeriaApp: jest.fn(),
    };
});

// Éviter toute connexion à MongoDB dans ce test (règle : pas de base en ligne).
jest.mock('../src/models', () => ({
    User: { findOne: jest.fn().mockResolvedValue(null) },
    Machine: {}, Availability: {}, Request: {}, RequestLine: {},
    Quote: {}, Order: {}, Payment: {}, Review: {}, Dispute: {}, AuditLog: {},
}));

const request = require('supertest');
const app = require('../src/app');

describe('Rate limiting', () => {
    test('IP directe vue par l\'API, X-Forwarded-For ignoré (trust proxy = 0)', async () => {
        // Le limiteur global (1000/15 min) ne doit pas bloquer quelques requêtes de santé.
        for (let i = 0; i < 5; i += 1) {
            const health = await request(app).get('/api/health');
            expect(health.status).toBe(200);
        }

        // Limite stricte sur la connexion : 5 requêtes / 15 min sur /api/auth/login.
        // On envoie des X-Forwarded-For différents à chaque requête pour vérifier
        // qu'ils sont ignorés (trust proxy = 0 => l'IP de connexion 127.0.0.1 est utilisée).
        const authMax = 5;
        for (let i = 0; i < authMax; i += 1) {
            const res = await request(app)
                .post('/api/auth/login')
                .set('X-Forwarded-For', `10.0.0.${i}`)
                .send({ phone: '+22870000000', password: 'wrong' });
            expect(res.status).not.toBe(429);
        }

        // La (max+1)-ème requête doit être bloquée malgré un X-Forwarded-For différent :
        // preuve que l'IP réelle est partagée et que X-Forwarded-For ne contourne pas la limite.
        const blocked = await request(app)
            .post('/api/auth/login')
            .set('X-Forwarded-For', '10.0.0.99')
            .send({ phone: '+22870000000', password: 'wrong' });

        expect(blocked.status).toBe(429);
        expect(blocked.body.error).toBe('Trop de demandes, attendez quelques minutes');
    });
});
