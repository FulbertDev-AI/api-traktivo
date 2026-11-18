const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const app = express();

// Importation des routes de Home
const homeRoutes = require('./routes/home.routes');
app.use('/api', homeRoutes);

// Sécurité & CORS
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || '*', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting global
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }));

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'OK', service: 'Traktivo API', timestamp: new Date() });
});


// Routes (seront ajoutées à l'étape 1.4)
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/users', require('./routes/user.routes'));
app.use('/api/machines', require('./routes/machine.routes'));
app.use('/api/requests', require('./routes/request.routes'));
app.use('/api/quotes', require('./routes/quote.routes'));
app.use('/api/orders', require('./routes/order.routes'));
app.use('/api/reviews', require('./routes/review.routes'));
app.use('/api/disputes', require('./routes/dispute.routes'));
app.use('/api/admin', require('./routes/admin.routes'));

app.use('/uploads', express.static('uploads'));

// Gestionnaire d'erreurs global
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(err.status || 500).json({
        error: err.message || 'Erreur serveur interne'
    });
});


module.exports = app;