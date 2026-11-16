const mongoose = require('mongoose');

const RequestLineSchema = new mongoose.Schema({
    requestId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Request',
        required: true
    },
    machineType: { type: String, required: true },
    quantity: { type: Number, default: 1, min: 1 },
    assignedMachineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Machine' },
    assignedOwnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    period: {
        startDate: Date,
        endDate: Date
    },
    allowSubstitution: { type: Boolean, default: false },
    status: {
        type: String,
        enum: ['PENDING', 'ASSIGNED', 'QUOTED', 'ACCEPTED', 'REJECTED'],
        default: 'PENDING'
    }
}, { timestamps: true });

module.exports = mongoose.model('RequestLine', RequestLineSchema);