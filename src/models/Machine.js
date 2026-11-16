const mongoose = require('mongoose');

const MachineSchema = new mongoose.Schema({
    ownerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    name: { type: String, required: true, trim: true },
    category: {
        type: String,
        enum: ['LABOUR', 'SEMIS', 'PREPARATION_SOL', 'RECOLTE', 'TRANSPORT', 'AUTRE'],
        required: true
    },
    brand: { type: String },
    model: { type: String },
    powerCV: { type: Number, min: 0 },
    state: {
        type: String,
        enum: ['TRES_BON', 'BON', 'ACCEPTABLE'],
        default: 'BON'
    },
    description: { type: String, maxlength: 1000 },
    photos: [{ type: String }],
    dailyRate: {
        type: Number,
        required: true,
        min: [0, 'Le prix doit être positif']
    },
    currency: { type: String, default: 'XOF' },
    inclusions: {
        driver: { type: Boolean, default: false },
        fuel: { type: Boolean, default: false }
    },
    additionalFees: {
        transport: { type: Number, default: 0 },
        operator: { type: Number, default: 0 }
    },
    region: { type: String, required: true },
    locality: { type: String, required: true },
    serviceZone: { type: String },
    status: {
        type: String,
        enum: ['DRAFT', 'PENDING', 'PUBLISHED', 'UNAVAILABLE', 'SUSPENDED', 'ARCHIVED'],
        default: 'DRAFT'
    },
    conditions: { type: String, maxlength: 500 }
}, { timestamps: true });

// Index pour recherche rapide
MachineSchema.index({ category: 1, region: 1, status: 1 });
MachineSchema.index({ ownerId: 1 });

module.exports = mongoose.model('Machine', MachineSchema);