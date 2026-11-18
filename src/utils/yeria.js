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

    const apiRoot = path.resolve(__dirname, '../..');
    const privateKeyPath = path.resolve(
        apiRoot,
        process.env.YERIA_PRIVATE_KEY_PATH || 'service_private.pem'
    );
    if (!fs.existsSync(privateKeyPath)) {
        throw new Error(`Clé privée Yeria introuvable : ${privateKeyPath}`);
    }

    const privateKey = fs.readFileSync(privateKeyPath, 'utf8');
    if (!privateKey.trim()) {
        throw new Error(`La clé privée Yeria est vide : ${privateKeyPath}`);
    }

    yeriaApp = new YeriaApp({
        appId: YERIA_APP_ID,
        baseUrl: baseUrl.toString().replace(/\/+$/, ''),
        privateKey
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

        const view = YeriaUI.createCardView('yeria/result', title)
            .setDescription(description);
        try {
            return originalJson(getYeriaApp().serve(view));
        } catch (error) {
            return next(error);
        }
    };

    return controller(req, res, next);
};

module.exports = { getYeriaApp, serveYeriaView, serveControllerResult };
