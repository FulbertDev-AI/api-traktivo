const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const UserSchema = new mongoose.Schema({
    fullName: { type: String, required: [true, 'Le nom complet est requis'], trim: true },
    phone: {
        type: String,
        required: [true, 'Le téléphone est requis'],
        unique: true,
        match: [/^\+228[0-9]{8}$/, 'Format togolais requis (+228XXXXXXXX)']
    },
    email: { type: String, sparse: true, lowercase: true },
    password: { type: String, required: true, minlength: 6 },
    roles: {
        type: [String],
        enum: ['FARMER', 'OWNER', 'ADMIN'],
        default: ['FARMER']
    },
    activeRole: { type: String, enum: ['FARMER', 'OWNER'], default: 'FARMER' },
    region: { type: String },
    locality: { type: String },
    isVerified: { type: Boolean, default: false },
    verificationDocs: [{ type: String }], // URLs des documents
    status: {
        type: String,
        enum: ['PENDING', 'ACTIVE', 'SUSPENDED', 'CLOSED'],
        default: 'PENDING'
    }
}, { timestamps: true });

// Hash password avant sauvegarde
UserSchema.pre('save', async function (next) {
    if (!this.isModified('password')) return next();
    this.password = await bcrypt.hash(this.password, 10);
    next();
});

// Méthode de comparaison
UserSchema.methods.comparePassword = async function (candidatePassword) {
    return bcrypt.compare(candidatePassword, this.password);
};

// Exclure password par défaut
UserSchema.set('toJSON', {
    transform: (doc, ret) => { delete ret.password; return ret; }
});

module.exports = mongoose.model('User', UserSchema);