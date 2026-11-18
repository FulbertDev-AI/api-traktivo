const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const app = express();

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

// Toutes les routes mobiles et API partagent le même préfixe public.
app.use('/api', require('./routes/home.routes'));
app.use('/api', require('./routes/machine.routes'));
app.use('/api', require('./routes/request.routes'));
app.use('/api', require('./routes/quote.routes'));
app.use('/api', require('./routes/order.routes'));
app.use('/api', require('./routes/dispute.routes'));

// Routes réservées au panneau Next.js ou aux flux d'authentification.
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/users', require('./routes/user.routes'));
app.use('/api/reviews', require('./routes/review.routes'));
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