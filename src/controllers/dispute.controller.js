const { Dispute, Order } = require('../models');

exports.createDispute = async (req, res, next) => {
    try {
        const { orderId, category, description, evidenceUrls } = req.body;

        const order = await Order.findById(orderId);
        if (!order) return res.status(404).json({ error: 'Commande introuvable' });

        // Seul un participant à la commande peut ouvrir un litige
        if (order.farmerId.toString() !== req.user._id.toString() && order.ownerId.toString() !== req.user._id.toString()) {
            return res.status(403).json({ error: 'Non autorisé' });
        }

        const dispute = await Dispute.create({
            orderId,
            reportedBy: req.user._id,
            category,
            description,
            evidenceUrls: evidenceUrls || [],
            status: 'OPEN'
        });

        // Mettre à jour le statut de la commande
        order.status = 'DISPUTED';
        await order.save();

        res.status(201).json({ message: 'Litige ouvert, l\'administration va examiner le dossier', dispute });
    } catch (error) {
        next(error);
    }
};

exports.updateDispute = async (req, res, next) => {
    try {
        const { status, adminDecision } = req.body;
        const dispute = await Dispute.findByIdAndUpdate(
            req.params.id,
            {
                status,
                adminDecision,
                resolvedAt: status === 'RESOLVED' || status === 'CLOSED' ? new Date() : undefined,
                resolvedBy: req.user._id
            },
            { new: true }
        );
        res.json(dispute);
    } catch (error) {
        next(error);
    }
};