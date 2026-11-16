const { Review, Order } = require('../models');

exports.createReview = async (req, res, next) => {
    try {
        const { orderId, rating, comment } = req.body;

        // Vérifier que la commande est terminée et que l'utilisateur y participe
        const order = await Order.findById(orderId);
        if (!order || order.status !== 'COMPLETED') {
            return res.status(400).json({ error: 'Évaluation impossible : commande non terminée' });
        }
        if (order.farmerId.toString() !== req.user._id.toString() && order.ownerId.toString() !== req.user._id.toString()) {
            return res.status(403).json({ error: 'Non autorisé à évaluer cette commande' });
        }

        // Déterminer la cible de l'évaluation (l'autre partie)
        const targetId = order.farmerId.toString() === req.user._id.toString() ? order.ownerId : order.farmerId;

        const review = await Review.create({
            orderId,
            authorId: req.user._id,
            targetId,
            rating,
            comment,
            moderationStatus: 'APPROVED' // Auto-approuvé pour le MVP
        });

        res.status(201).json({ message: 'Évaluation enregistrée', review });
    } catch (error) {
        next(error);
    }
};