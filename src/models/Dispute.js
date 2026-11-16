const mongoose = require('mongoose');

const DisputeSchema = new mongoose.Schema({
    orderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Order',
        required: true
    },
    reportedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    category: {
        type: String,
        enum: ['NON_PERFORMANCE', 'DAMAGE', 'OVERCHARGING', 'BEHAVIOR', 'OTHER'],
        required: true
    },
    description: { type: String, required: true, maxlength: 1000 },
    evidenceUrls: [{ type: String }],
    status: {
        type: String,
        enum: ['OPEN', 'UNDER_REVIEW', 'WAITING_INFO', 'RESOLVED', 'CLOSED'],
        default: 'OPEN'
    },
    adminDecision: { type: String },
    resolvedAt: { type: Date },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

module.exports = mongoose.model('Dispute', DisputeSchema);