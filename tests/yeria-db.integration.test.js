const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const mongoose = require('mongoose');

jest.mock('@numerum-tech/yeriasdk', () => ({
    YeriaApp: jest.fn(),
    YeriaUI: {
        createActionListView(id, title) {
            return {
                id,
                type: 'ActionList',
                content: { title, intro: '', actions: [] },
                setIntro(intro) {
                    this.content.intro = intro;
                    return this;
                },
                addAction(code, actionTitle, description) {
                    this.content.actions.push({ code, title: actionTitle, description });
                    return this;
                }
            };
        },
        createCardView() { return {}; },
        createFormView() { return {}; }
    }
}));

const { Machine } = require('../src/models');
const machineRoutes = require('../src/routes/machine.routes');

const integrationEnabled = process.env.RUN_YERIA_DB_INTEGRATION === 'true';

(integrationEnabled ? test : test.skip)(
    'reads a MongoDB machine and includes it in the Yeria catalog view',
    async () => {
        const uri = process.env.MONGODB_URI;
        if (!uri) throw new Error('MONGODB_URI is required for this integration test.');

        const databaseName = uri.match(/\/([^/?]+)(?:\?|$)/)?.[1] || '';
        if (!/test/i.test(databaseName)) {
            throw new Error('Refusing to write: the configured MongoDB database name must contain "test".');
        }

        const marker = `YERIA_DB_TEST_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const ownerId = new mongoose.Types.ObjectId();

        try {
            await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
            await Machine.create({
                ownerId,
                name: marker,
                category: 'LABOUR',
                dailyRate: 12000,
                region: 'Maritime',
                locality: 'Lomé',
                status: 'PUBLISHED'
            });

            const view = await machineRoutes.buildCatalogView({ keyword: marker });

            expect(view.id).toBe('machines/yeria/catalog');
            expect(view.content.actions).toEqual([
                expect.objectContaining({ code: expect.stringMatching(/^machine:/), title: expect.stringContaining(marker) })
            ]);
        } finally {
            if (mongoose.connection.readyState) {
                const cleanup = await Machine.deleteOne({ ownerId, name: marker });
                expect(cleanup.deletedCount).toBe(1);
                await mongoose.disconnect();
            }
        }
    },
    60000
);