const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { Machine } = require('../src/models');
const machineRoutes = require('../src/routes/machine.routes');
const { getYeriaApp } = require('../src/utils/yeria');

const run = async () => {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error('MONGODB_URI is not configured.');

    const databaseName = uri.match(/\/([^/?]+)(?:\?|$)/)?.[1] || '';
    if (!/test/i.test(databaseName)) {
        throw new Error('Refusing to write: the MongoDB database name must contain "test".');
    }

    const marker = `YERIA_DB_TEST_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const ownerId = new mongoose.Types.ObjectId();
    const yeriaApp = getYeriaApp();
    let connected = false;
    let inserted = false;

    try {
        await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
        connected = true;

        await Machine.create({
            ownerId,
            name: marker,
            category: 'LABOUR',
            dailyRate: 12000,
            region: 'Maritime',
            locality: 'Lomé',
            status: 'PUBLISHED'
        });
        inserted = true;

        const view = await machineRoutes.buildCatalogView({ keyword: marker });
        const payload = yeriaApp.serve(view);
        assert.match(JSON.stringify(payload), new RegExp(marker));
        assert.match(JSON.stringify(payload), /machine:/);
        assert.equal(yeriaApp.verifyIntegrity(payload), true);

        console.log('MongoDB -> catalogue Yéria -> signature vérifiée : OK');
    } finally {
        if (connected) {
            const cleanup = await Machine.deleteOne({ ownerId, name: marker });
            if (inserted) assert.equal(cleanup.deletedCount, 1);
            await mongoose.disconnect();
        }
    }
};

run().catch((error) => {
    const message = String(error.message || 'Erreur inconnue')
        .replace(/mongodb(?:\+srv)?:\/\/[^\s"']+/gi, 'mongodb://[redacted]');
    console.error(`Échec du test MongoDB/Yéria (${error.name || 'Error'}): ${message}`);
    process.exitCode = 1;
});