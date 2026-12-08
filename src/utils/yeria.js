const fs = require('fs');
const path = require('path');
const { YeriaApp, YeriaUI } = require('@numerum-tech/yeriasdk');

let yeriaApp;

const getYeriaApp = () => {
    if (yeriaApp) return yeriaApp;

    const { YERIA_APP_ID, YERIA_BASE_URL } = process.env;
    if (!YERIA_APP_ID || !YERIA_BASE_URL) {
        throw new Error('YERIA_APP_ID et YERIA_BASE_URL doivent être configurés');
    }

    let baseUrl;
    try {
        baseUrl = new URL(YERIA_BASE_URL);
    } catch {
        throw new Error('YERIA_BASE_URL doit être une URL absolue valide');
    }
    if (!['http:', 'https:'].includes(baseUrl.protocol)) {
        throw new Error('YERIA_BASE_URL doit utiliser HTTP ou HTTPS');
    }

    // Récupération de la clé privée : priorité à la variable d'environnement
    // SERVICE_ED25519_PRIVATE_KEY contenant directement la valeur (utile sur
    // Render où le fichier .pem n'est pas toujours déployé), sinon fallback
    // sur le fichier service_private.pem.
    let privateKey = process.env.SERVICE_ED25519_PRIVATE_KEY;

    if (!privateKey) {
        const apiRoot = path.resolve(__dirname, '../..');
        const privateKeyPath = path.resolve(
            apiRoot,
            process.env.YERIA_PRIVATE_KEY_PATH || 'service_private.pem'
        );
        if (!fs.existsSync(privateKeyPath)) {
            throw new Error(`Clé privée Yeria introuvable : ${privateKeyPath}`);
        }
        privateKey = fs.readFileSync(privateKeyPath, 'utf8');
    } else {
        // Sur certaines plateformes (Render, Heroku), les sauts de ligne
        // peuvent être passés sous forme littérale \\n dans les variables d'env.
        privateKey = privateKey.replace(/\\n/g, '\n');
    }

    if (!privateKey.trim()) {
        throw new Error('La clé privée Yeria est vide');
    }

    yeriaApp = new YeriaApp({
        appId: YERIA_APP_ID,
        baseUrl: baseUrl.toString().replace(/\/+$/, ''),
        privateKey,
        branding: {
            primary: '#183B22',
            secondary: '#F4C427'
        }
    });

    return yeriaApp;
};

const serveYeriaView = (view, res, next) => {
    try {
        return res.json(getYeriaApp().serve(view));
    } catch (error) {
        return next(error);
    }
};

const serveControllerResult = (controller, title, description) => (req, res, next) => {
    const originalJson = res.json.bind(res);
    res.json = (result) => {
        res.json = originalJson;
        if (res.statusCode >= 400 || result?.error) return originalJson(result);

        const view = YeriaUI.createMessageView('yeria/result', title)
            .setSeverity('success')
            .setBody(description)
            .addAction("Retour à l'accueil", { go: '/' });
        try {
            return originalJson(getYeriaApp().serve(view));
        } catch (error) {
            return next(error);
        }
    };

    return controller(req, res, next);
};

module.exports = { getYeriaApp, serveYeriaView, serveControllerResult };
