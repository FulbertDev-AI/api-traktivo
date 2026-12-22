const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { uploadsRoot, verificationRoot } = require('../config/uploads');

// Créer les dossiers d'upload s'ils n'existent pas
for (const directory of [uploadsRoot, verificationRoot]) {
    if (!fs.existsSync(directory)) {
        fs.mkdirSync(directory, { recursive: true });
    }
}

const createStorage = (destination) => multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, destination);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const fileFilter = (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
        return cb(null, true);
    }
    cb(new Error('Seuls les fichiers images (jpg, png, webp) sont autorisés'));
};

const uploadOptions = {
    limits: { fileSize: parseInt(process.env.MAX_UPLOAD_MB || 5) * 1024 * 1024 }, // 5MB max
    fileFilter: fileFilter
};

const upload = multer({
    ...uploadOptions,
    storage: createStorage(uploadsRoot)
});

// Les pièces d'identité sont stockées hors du dossier public des photos.
const verificationUpload = multer({
    ...uploadOptions,
    storage: createStorage(verificationRoot)
});

module.exports = upload;
module.exports.verificationUpload = verificationUpload;
