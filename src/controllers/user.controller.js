const path = require('path');
const fs = require('fs');
const { User } = require('../models');
const { uploadsRoot, verificationRoot } = require('../config/uploads');

const verificationUrlPrefix = '/api/users/verification-docs/';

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

        const urls = req.files.map(file => `${verificationUrlPrefix}${file.filename}`);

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

exports.getVerificationDoc = async (req, res, next) => {
    try {
        const filename = req.params.filename;
        if (!filename || path.basename(filename) !== filename) {
            return res.status(400).json({ error: 'Nom de fichier invalide' });
        }

        const references = [
            `${verificationUrlPrefix}${filename}`,
            `/uploads/${filename}`,
            filename
        ];

        const owner = await User.findOne({ verificationDocs: { $in: references } })
            .select('_id roles');
        if (!owner) {
            return res.status(404).json({ error: 'Document introuvable' });
        }

        const isAdmin = Array.isArray(req.user.roles) && req.user.roles.includes('ADMIN');
        if (!isAdmin && owner._id.toString() !== req.user._id.toString()) {
            return res.status(403).json({ error: 'Accès refusé à ce document' });
        }

        // Les nouveaux fichiers sont dans uploads/verification ; les anciens
        // peuvent encore se trouver dans uploads/.
        const candidatePaths = [
            path.join(verificationRoot, filename),
            path.join(uploadsRoot, filename)
        ];
        const filePath = candidatePaths.find((candidate) => fs.existsSync(candidate));
        if (!filePath) {
            return res.status(404).json({ error: 'Document introuvable' });
        }

        res.setHeader('Cache-Control', 'private, no-store');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        return res.sendFile(filePath);
    } catch (error) {
        return next(error);
    }
};