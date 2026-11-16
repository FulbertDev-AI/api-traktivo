require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');
const models = require('./models'); // <-- Import des modèles pour le test

const PORT = process.env.PORT || 4000;

const start = async () => {
    try {
        await connectDB();

        // Test de chargement des modèles
        console.log('Modèles chargés :', Object.keys(models).join(', '));

        app.listen(PORT, () => {
            console.log(`Traktivo API démarrée sur http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error('Échec du démarrage du serveur :', error.message);
        process.exit(1);
    }
};

start();