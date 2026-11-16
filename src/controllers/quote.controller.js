const { Quote, Order, Request, RequestLine, Machine, Availability } = require('../models');
const { v4: uuidv4 } = require('uuid');

exports.createQuote = async (req, res, next) => {
    try {
        const { requestId, machineId, days, basePricePerDay, transportFee, operatorFee, fuelFee, inclusions, conditions } = req.body;

        // Vérifier que la machine appartient au propriétaire connecté
        const machine = await Machine.findOne({ _id: machineId, ownerId: req.user._id });
        if (!machine) return res.status(404).json({ error: 'Machine non trouvée ou accès refusé' });

        const request = await Request.findById(requestId);
        if (!request) return res.status(404).json({ error: 'Demande introuvable' });

        const baseTotal = days * basePricePerDay;
        const totalAmount = baseTotal + (transportFee || 0) + (operatorFee || 0) + (fuelFee || 0);
        const validityUntil = new Date();
        validityUntil.setDate(validityUntil.getDate() + 7); // Valide 7 jours

        const quote = await Quote.create({
            reference: `DEV-${Date.now()}`,
            requestId,
            machineId,
            ownerId: req.user._id,
            farmerId: request.farmerId,
            days,
            basePricePerDay,
            baseTotal,
            transportFee: transportFee || 0,
            operatorFee: operatorFee || 0,
            fuelFee: fuelFee || 0,
            totalAmount,
            inclusions: inclusions || { driver: false, fuel: false },
            validityUntil,
            conditions,
            status: 'SENT'
        });

        // Mettre à jour le statut de la demande
        request.status = 'OFFERS_RECEIVED';
        await request.save();

        res.status(201).json({ message: 'Devis envoyé avec succès', quote });
    } catch (error) {
        next(error);
    }
};

exports.acceptQuote = async (req, res, next) => {
    try {
        const quote = await Quote.findById(req.params.id).populate('requestId');
        if (!quote) return res.status(404).json({ error: 'Devis introuvable' });
        if (quote.farmerId.toString() !== req.user._id.toString()) {
            return res.status(403).json({ error: 'Non autorisé à accepter ce devis' });
        }
        if (quote.status !== 'SENT') {
            return res.status(400).json({ error: 'Ce devis ne peut plus être accepté' });
        }

        // 1. Mettre à jour le devis
        quote.status = 'ACCEPTED';
        await quote.save();

        // 2. Créer la Commande (Order) avec snapshot figé (RG-12) et paiement déclaratif (RG-09)
        const machine = await Machine.findById(quote.machineId);

        const newOrder = await Order.create({
            reference: `CMD-${Date.now()}`,
            quoteId: quote._id,
            farmerId: quote.farmerId,
            ownerId: quote.ownerId,
            machineId: quote.machineId,
            snapshot: {
                machineName: machine.name,
                dailyRate: quote.basePricePerDay,
                days: quote.days,
                totalAmount: quote.totalAmount,
                inclusions: quote.inclusions
            },
            startDate: quote.requestId.startDate,
            endDate: quote.requestId.endDate,
            status: 'CONFIRMED',
            declarativePaymentStatus: 'UNPAID' // Règle métier stricte
        });

        // 3. Bloquer la disponibilité de la machine
        await Availability.create({
            machineId: quote.machineId,
            startDate: quote.requestId.startDate,
            endDate: quote.requestId.endDate,
            type: 'BOOKED',
            orderId: newOrder._id
        });

        res.status(200).json({ message: 'Devis accepté. La réservation est confirmée.', order: newOrder });
    } catch (error) {
        next(error);
    }
};

exports.rejectQuote = async (req, res, next) => {
    try {
        const { reason } = req.body;
        const quote = await Quote.findById(req.params.id);

        if (!quote || quote.farmerId.toString() !== req.user._id.toString()) {
            return res.status(403).json({ error: 'Non autorisé' });
        }

        quote.status = 'REJECTED';
        quote.rejectionReason = reason;
        await quote.save();

        res.json({ message: 'Devis refusé', quote });
    } catch (error) {
        next(error);
    }
};