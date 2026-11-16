const mongoose = require('mongoose');

const QuoteSchema = new mongoose.Schema({
    reference: { type: String, unique: true },
    requestId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Request',
        required: true
    },
    requestLineId: { type: mongoose.Schema.Types.ObjectId, ref: 'RequestLine' },
    machineId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Machine',
        required: true
    },
    ownerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    farmerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    days: { type: Number, required: true, min: 1 },
    basePricePerDay: { type: Number, required: true },
    baseTotal: { type: Number, required: true },
    transportFee: { type: Number, default: 0 },
    operatorFee: { type: Number, default: 0 },
    fuelFee: { type: Number, default: 0 },
    otherFees: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    inclusions: {
        driver: { type: Boolean, default: false },
        fuel: { type: Boolean, default: false }
    },
    validityDays: { type: Number, default: 7 },
    validityUntil: { type: Date },
    conditions: { type: String },
    status: {
        type: String,
        enum: ['DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'REPLACED', 'ADJUSTMENT_REQUESTED'],
        default: 'DRAFT'
    },
    rejectionReason: { type: String },
    adjustmentMessage: { type: String },
    version: { type: Number, default: 1 }
}, { timestamps: true });

QuoteSchema.index({ ownerId: 1, status: 1 });
QuoteSchema.index({ farmerId: 1, status: 1 });

module.exports = mongoose.model('Quote', QuoteSchema);