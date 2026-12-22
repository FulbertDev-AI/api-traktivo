const path = require('path');

const apiRoot = path.resolve(__dirname, '../..');

const resolveFromApiRoot = (value, fallback) => {
    const target = value || fallback;
    return path.isAbsolute(target) ? target : path.resolve(apiRoot, target);
};

const uploadsRoot = resolveFromApiRoot(process.env.UPLOAD_DIR, 'uploads');
const verificationRoot = resolveFromApiRoot(
    process.env.VERIFICATION_UPLOAD_DIR,
    'uploads/verification'
);

module.exports = { uploadsRoot, verificationRoot };
