const mongoose = require('mongoose');

const ReviewSchema = new mongoose.Schema({
    orderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Order',
        required: true
    },
    authorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    targetId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, maxlength: 500 },
    moderationStatus: {
        type: String,
        enum: ['PENDING', 'APPROVED', 'REJECTED'],
        default: 'APPROVED'
    },
    isEdited: { type: Boolean, default: false }
}, { timestamps: true });

// Une seule évaluation par commande et par auteur (RG-10)
ReviewSchema.index({ orderId: 1, authorId: 1 }, { unique: true });

module.exports = mongoose.model('Review', ReviewSchema);