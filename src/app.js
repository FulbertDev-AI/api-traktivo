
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
 * RATE LIMITING
 * =========================================================
 *
 * Les fichiers statiques ne passent pas par ce middleware.
 */
app.use(
    rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 100
    })
);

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

app.use((err, req, res, next) => {
    console.error('[API ERROR]', err.stack || err);

    res.status(err.status || 500).json({
        error: err.message || 'Erreur serveur interne'
    });
});

/**
 * Export de l'application Express.
 */
module.exports = app;
