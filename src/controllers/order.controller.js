const { Order, Payment } = require('../models');

exports.getMyOrders = async (req, res, next) => {
    try {
        // L'utilisateur peut être agriculteur ou propriétaire
        const orders = await Order.find({
            $or: [{ farmerId: req.user._id }, { ownerId: req.user._id }]
        })
            .populate('machineId', 'name photos')
            .populate('farmerId', 'fullName phone')
            .populate('ownerId', 'fullName phone')
            .sort({ createdAt: -1 });

        res.json(orders);
    } catch (error) {
        next(error);
    }
};

exports.declarePayment = async (req, res, next) => {
    try {
        const { mode, reference, notes } = req.body; // mode: 'CASH' | 'MOBILE_MONEY'
        if (!['CASH', 'MOBILE_MONEY'].includes(mode)) {
            return res.status(400).json({ error: 'Mode de paiement invalide' });
        }
        const order = await Order.findById(req.params.id);

        if (!order) return res.status(404).json({ error: 'Commande introuvable' });

        // Seul le propriétaire ou l'agriculteur de la commande peut déclarer (ou un ADMIN)
        const isParticipant = order.farmerId.toString() === req.user._id.toString()
            || order.ownerId.toString() === req.user._id.toString();
        if (!isParticipant && !req.user.roles.includes('ADMIN')) {
            return res.status(403).json({ error: 'Non autorisé' });
        }

        const existingPayment = await Payment.findOne({ orderId: order._id });
        if (existingPayment) {
            return res.status(409).json({ error: 'Un paiement a déjà été déclaré pour cette commande' });
        }

        // Création de l'enregistrement de paiement déclaratif
        await Payment.create({
            orderId: order._id,
            amount: order.snapshot.totalAmount,
            mode,
            declaredBy: req.user._id,
            reference,
            notes,
            status: 'DECLARED'
        });

        res.json({ message: 'Paiement déclaré avec succès', order });
    } catch (error) {
        next(error);
    }
};