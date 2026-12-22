const mongoose = require('mongoose');

const AvailabilitySchema = new mongoose.Schema({
    machineId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Machine',
        required: true
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    // Jours occupés normalisés (YYYY-MM-DD, UTC) pour garantir l'unicité
    // d'une journée par machine via l'index unique multikey ci-dessous.
    bookedDays: [{ type: String }],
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
// Contrainte atomique : une machine ne peut avoir deux réservations sur un
// même jour. Le filtre partiel épargne les anciens documents sans bookedDays.
AvailabilitySchema.index(
    { machineId: 1, bookedDays: 1 },
    {
        unique: true,
        partialFilterExpression: { bookedDays: { $exists: true } },
        name: 'unique_machine_booked_days'
    }
);

module.exports = mongoose.model('Availability', AvailabilitySchema);
