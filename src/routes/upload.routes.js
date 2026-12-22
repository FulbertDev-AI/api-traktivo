const express = require('express');
const path = require('path');
const fs = require('fs');
const { Machine } = require('../models');
const { uploadsRoot } = require('../config/uploads');

const router = express.Router();

// Les photos de machines restent publiques (catalogue Yeria), mais aucun
// fichier arbitraire du dossier uploads n'est exposé statiquement.
router.get('/:filename', async (req, res, next) => {
    try {
        const filename = req.params.filename;
        if (!filename || path.basename(filename) !== filename) {
            return res.status(400).json({ error: 'Nom de fichier invalide' });
        }

        const photoUrl = `/uploads/${filename}`;
        const isMachinePhoto = await Machine.exists({ photos: photoUrl });
        if (!isMachinePhoto) {
            return res.status(404).json({ error: 'Fichier introuvable' });
        }

        const filePath = path.join(uploadsRoot, filename);
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ error: 'Fichier introuvable' });
        }

        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.sendFile(filePath);
    } catch (error) {
        return next(error);
    }
});

module.exports = router;
