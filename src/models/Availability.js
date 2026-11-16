const mongoose = require('mongoose');

const AvailabilitySchema = new mongoose.Schema({
    machineId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Machine',
        required: true
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    type: {
        type: String,
        enum: ['BOOKED', 'MANUAL_BLOCK', 'MAINTENANCE'],
        required: true
    },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
    comment: { type: String }
}, { timestamps: true });

// Empêcher les chevauchements
AvailabilitySchema.index({ machineId: 1, startDate: 1, endDate: 1 });

module.exports = mongoose.model('Availability', AvailabilitySchema);