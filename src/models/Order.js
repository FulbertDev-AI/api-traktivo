const mongoose = require('mongoose');

const OrderSchema = new mongoose.Schema({
    reference: { type: String, unique: true },
    quoteId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Quote',
        required: true,
        unique: true
    },
    farmerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    ownerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    machineId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Machine',
        required: true
    },
    // Copie figée des conditions au moment de la confirmation (RG-12)
    snapshot: {
        machineName: String,
        dailyRate: Number,
        days: Number,
        totalAmount: Number,
        inclusions: Object
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: {
        type: String,
        enum: ['PENDING_CONFIRMATION', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'DISPUTED'],
        default: 'PENDING_CONFIRMATION'
    },
    cancellationReason: { type: String },
    completionNotes: { type: String },
    completedAt: { type: Date }
}, { timestamps: true });

OrderSchema.index({ farmerId: 1, status: 1 });
OrderSchema.index({ ownerId: 1, status: 1 });

module.exports = mongoose.model('Order', OrderSchema);