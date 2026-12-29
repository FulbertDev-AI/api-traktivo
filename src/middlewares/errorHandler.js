const multer = require('multer');
const errorHandler = (err, req, res, next) => {
    console.error(`[ERREUR] ${req.method} ${req.url} :`, err.message);

    // Erreur de validation Mongoose
    if (err.name === 'ValidationError') {
        const errors = Object.values(err.errors).map(e => e.message);
        return res.status(400).json({ error: 'Erreur de validation', details: errors });
    }

    // Clé dupliquée (ex: téléphone déjà utilisé)
    if (err.code === 11000) {
        const field = Object.keys(err.keyValue)[0];
        return res.status(409).json({ error: `La valeur pour '${field}' existe déjà` });
    }

    // Erreur Cast (ID MongoDB invalide)
    if (err.name === 'CastError') {
        return res.status(400).json({ error: 'Format d\'identifiant invalide' });
    }

    // Erreur Multer (fichier trop volumineux ou type invalide)
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ error: 'Fichier trop volumineux (max 5MB)' });
        }
        return res.status(400).json({ error: err.message });
    }

    // Erreur par défaut
    res.status(err.status || 500).json({
        error: process.env.NODE_ENV === 'production'
            ? 'Une erreur interne est survenue'
            : err.message || 'Erreur serveur interne'
    });
};

module.exports = errorHandler;