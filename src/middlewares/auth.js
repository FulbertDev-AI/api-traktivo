const jwt = require('jsonwebtoken');
const { User } = require('../models');

const protect = async (req, res, next) => {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        try {
            token = req.headers.authorization.split(' ')[1];
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            // On récupère l'utilisateur sans le mot de passe
            req.user = await User.findById(decoded.id).select('-password');

            if (!req.user) {
                return res.status(401).json({ error: 'Utilisateur non trouvé' });
            }
            if (req.user.status === 'SUSPENDED' || req.user.status === 'CLOSED') {
                return res.status(403).json({
                    error: 'Compte suspendu ou fermé',
                    code: 'ACCOUNT_BLOCKED'
                });
            }

            next();
        } catch (error) {
            return res.status(401).json({ error: 'Token invalide ou expiré' });
        }
    }

    if (!token) {
        return res.status(401).json({ error: 'Non autorisé, aucun token fourni' });
    }
};

// Middleware pour exiger un compte validé (KYC) sur les actions sensibles.
// L'authentification seule (profil, dépôt de pièces) reste ouverte aux comptes
// PENDING afin de ne pas bloquer un utilisateur après l'envoi de ses documents.
const requireActiveAccount = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ error: 'Non autorisé' });
    }
    if (req.user.status !== 'ACTIVE') {
        return res.status(403).json({
            error: 'Compte en attente de validation : cette action est disponible après vérification de votre identité.',
            code: 'KYC_PENDING'
        });
    }
    return next();
};

// Middleware pour vérifier les rôles
const authorize = (...roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ error: 'Non autorisé' });
        }
        // req.user.roles est un tableau selon notre modèle User
        const hasRole = roles.some(role => req.user.roles.includes(role));
        if (!hasRole) {
            return res.status(403).json({
                error: `Accès refusé. Rôles requis : ${roles.join(', ')}`
            });
        }
        next();
    };
};

module.exports = { protect, requireActiveAccount, authorize };