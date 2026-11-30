const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const app = express();
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

// Sécurité & CORS (autorise le chargement des icônes/images depuis l'app mobile et ngrok)
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
}));
app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(null, false);
    },
    credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting global
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }));

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'OK', service: 'Traktivo API', timestamp: new Date() });
});

// Yeria peut appeler les vues depuis une base avec ou sans suffixe /api.
const mobileRoutes = [
    require('./routes/home.routes'),
    require('./routes/machine.routes'),
    require('./routes/request.routes'),
    require('./routes/quote.routes'),
    require('./routes/order.routes'),
    require('./routes/dispute.routes')
];

mobileRoutes.forEach((router) => app.use('/', router));
mobileRoutes.forEach((router) => app.use('/api', router));

// Routes réservées au panneau Next.js ou aux flux d'authentification.
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/users', require('./routes/user.routes'));
const reviewRoutes = require('./routes/review.routes');
app.use('/reviews', reviewRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/admin', require('./routes/admin.routes'));

app.use('/uploads', express.static('uploads'));

// Icônes et assets statiques (vues Yeria : miniatures des actions du menu).
// Monté aussi bien à la racine que sous /api, comme les vues Yeria.
const iconsPath = path.join(__dirname, '..', 'public', 'icons');
app.use('/icons', express.static(iconsPath));
app.use('/api/icons', express.static(iconsPath));

// Gestionnaire d'erreurs global
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(err.status || 500).json({
        error: err.message || 'Erreur serveur interne'
    });
});

module.exports = app;