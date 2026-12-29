
const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const app = express();

/**
 * Configuration des origines autorisées.
 */
const allowedOrigins = (
    process.env.CLIENT_URL || 'http://localhost:3000'
)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

/**
 * Sécurité HTTP.
 */
app.use(
    helmet({
        crossOriginResourcePolicy: {
            policy: 'cross-origin'
        }
    })
);

/**
 * Configuration CORS.
 */
app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin || allowedOrigins.includes(origin)) {
                return callback(null, true);
            }

            return callback(null, false);
        },
        credentials: true
    })
);

/**
 * =========================================================
 * FICHIERS STATIQUES
 * =========================================================
 *
 * Les fichiers statiques sont déclarés avant les routeurs
 * et le rate limiter.
 *
 * Les chemins sont calculés à partir du dossier contenant
 * ce fichier app.js.
 */

// Répertoire des icônes Yeria.
const iconsPath = path.resolve(
    __dirname,
    '..',
    'public',
    'icons'
);

// Icônes accessibles sans préfixe API.
app.use(
    '/icons',
    express.static(iconsPath, {
        fallthrough: true,
        index: false,
        maxAge: '1d'
    })
);

// Compatibilité avec les chemins préfixés par /api.
app.use(
    '/api/icons',
    express.static(iconsPath, {
        fallthrough: true,
        index: false,
        maxAge: '1d'
    })
);

/**
 * =========================================================
 * TRAITEMENT DES REQUÊTES
 * =========================================================
 */

app.use(
    express.json({
        limit: '10mb'
    })
);

app.use(
    express.urlencoded({
        extended: true
    })
);

/**
 * =========================================================
 * FICHIERS TÉLÉVERSÉS
 * =========================================================
 *
 * Plus aucun dossier n'est exposé via express.static.
 * Seules les photos référencées par une machine sont servies
 * publiquement ; les pièces d'identité passent par une route
 * authentifiée (/api/users/verification-docs/:filename).
 */

const uploadRoutes = require('./routes/upload.routes');

app.use('/uploads', uploadRoutes);
app.use('/api/uploads', uploadRoutes);

/**
 * =========================================================
 * CONFIGURATION DU PROXY (adresse IP réelle du client)
 * =========================================================
 *
 * Nombre de proxys de confiance, défini par variable d'environnement.
 * Ne jamais utiliser true (tous les proxys) : on configure un nombre exact.
 * X-Forwarded-For n'est pris en compte que dans la limite de ce nombre.
 */
app.set('trust proxy', parseInt(process.env.API_TRUST_PROXY || '0', 10));

/**
 * =========================================================
 * RATE LIMITING
 * =========================================================
 *
 * Les fichiers statiques ne passent pas par ce middleware.
 *
 * - Limite globale : 1000 requêtes / 15 min (toutes routes).
 * - Limite stricte sur la connexion : 5 requêtes / 15 min sur /api/auth/login.
 * - Réponse 429 en JSON ({ error }) pour être lisible par le front.
 */
const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 1000,
    handler: (req, res) => {
        res.status(429).json({ error: 'Trop de demandes, attendez quelques minutes' });
    },
    standardHeaders: true,
    legacyHeaders: false,
});

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    handler: (req, res) => {
        res.status(429).json({ error: 'Trop de demandes, attendez quelques minutes' });
    },
    standardHeaders: true,
    legacyHeaders: false,
});

app.use(globalLimiter);
app.use('/api/auth/login', authLimiter);

/**
 * =========================================================
 * HEALTH CHECK
 * =========================================================
 */

app.get('/api/health', (req, res) => {
    res.json({
        status: 'OK',
        service: 'Traktivo API',
        timestamp: new Date()
    });
});

/**
 * =========================================================
 * ROUTES MOBILES YERIA
 * =========================================================
 */

const mobileRoutes = [
    require('./routes/home.routes'),
    require('./routes/machine.routes'),
    require('./routes/request.routes'),
    require('./routes/quote.routes'),
    require('./routes/order.routes'),
    require('./routes/dispute.routes')
];

// Routes accessibles à la racine.
mobileRoutes.forEach((router) => {
    app.use('/', router);
});

// Routes également accessibles sous /api.
mobileRoutes.forEach((router) => {
    app.use('/api', router);
});

/**
 * =========================================================
 * ROUTES DU PANNEAU NEXT.JS ET AUTHENTIFICATION
 * =========================================================
 */

app.use(
    '/api/auth',
    require('./routes/auth.routes')
);

app.use(
    '/api/users',
    require('./routes/user.routes')
);

/**
 * =========================================================
 * ROUTES DES AVIS
 * =========================================================
 */

const reviewRoutes = require('./routes/review.routes');

app.use('/reviews', reviewRoutes);
app.use('/api/reviews', reviewRoutes);

/**
 * =========================================================
 * ADMINISTRATION
 * =========================================================
 */

app.use(
    '/api/admin',
    require('./routes/admin.routes')
);

/**
 * =========================================================
 * GESTIONNAIRE D'ERREURS GLOBAL
 * =========================================================
 */
app.use(require('./middlewares/errorHandler'));

/**
 * Export de l'application Express.
 */
module.exports = app;
