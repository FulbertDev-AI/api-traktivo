const mongoose = require('mongoose');

const RequestSchema = new mongoose.Schema({
    reference: { type: String, unique: true },
    farmerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    fieldLocation: {
        region: { type: String, required: true },
        locality: { type: String, required: true },
        details: { type: String }
    },
    area: { type: Number, min: 0 }, // hectares
    workType: {
        type: String,
        enum: ['LABOUR', 'SEMIS', 'PREPARATION_SOL', 'RECOLTE', 'AUTRE'],
        required: true
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    notes: { type: String, maxlength: 500 },
    status: {
        type: String,
        enum: ['DRAFT', 'SUBMITTED', 'SEARCHING', 'OFFERS_RECEIVED', 'PARTIALLY_ASSIGNED', 'CONFIRMED', 'CLOSED', 'CANCELLED'],
        default: 'DRAFT'
    }
}, { timestamps: true });

RequestSchema.index({ farmerId: 1, status: 1 });

module.exports = mongoose.model('Request', RequestSchema);