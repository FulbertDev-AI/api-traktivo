const { User } = require('../models');

exports.updateProfile = async (req, res, next) => {
    try {
        const { fullName, email, region, locality, activeRole } = req.body;

        // Empêcher la modification du rôle actif si invalide
        if (activeRole && !req.user.roles.includes(activeRole)) {
            return res.status(400).json({ error: 'Rôle actif non autorisé pour cet utilisateur' });
        }

        const updatedUser = await User.findByIdAndUpdate(
            req.user._id,
            { fullName, email, region, locality, activeRole },
            { new: true, runValidators: true }
        ).select('-password');

        res.json(updatedUser);
    } catch (error) {
        next(error);
    }
};

exports.uploadVerificationDocs = async (req, res, next) => {
    try {
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({ error: 'Aucun fichier fourni' });
        }

        const urls = req.files.map(file => `/uploads/${file.filename}`);

        const user = await User.findByIdAndUpdate(
            req.user._id,
            {
                $push: { verificationDocs: { $each: urls } },
                status: 'PENDING' // Passe en attente de validation admin
            },
            { new: true }
        ).select('-password');

        res.json({ message: 'Documents envoyés pour vérification', user });
    } catch (error) {
        next(error);
    }
};