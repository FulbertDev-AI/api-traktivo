const mongoose = require('mongoose');

const PaymentSchema = new mongoose.Schema({
    orderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Order',
        required: true,
        unique: true
    },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'XOF' },
    mode: {
        type: String,
        enum: ['CASH', 'MOBILE_MONEY', 'BANK_TRANSFER', 'OTHER'],
        required: true
    },
    declaredBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    declaredAt: { type: Date, default: Date.now },
    status: {
        type: String,
        enum: ['DECLARED', 'VERIFIED', 'CONTESTED', 'REFUNDED'],
        default: 'DECLARED'
    },
    reference: { type: String }, // Référence externe (mobile money, etc.)
    proofUrl: { type: String }, // Justificatif uploadé
    notes: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('Payment', PaymentSchema);