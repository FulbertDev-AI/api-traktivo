const { Types } = require('mongoose');
const { Quote, Order, Request, RequestLine, Machine, Availability } = require('../models');
const { v4: uuidv4 } = require('uuid');

const ACTIVE_ORDER_STATUSES = ['PENDING_CONFIRMATION', 'CONFIRMED', 'IN_PROGRESS', 'DISPUTED'];

const toUtcDay = (value) => {
    const date = new Date(value);
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
};

const buildBookedDays = (startValue, endValue) => {
    const start = new Date(startValue);
    const end = new Date(endValue);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        throw Object.assign(new Error('Dates de réservation invalides'), { status: 400 });
    }

    const startDay = toUtcDay(start);
    const endDay = toUtcDay(end);
    if (endDay < startDay) {
        throw Object.assign(new Error('La date de fin doit être postérieure ou égale à la date de début'), { status: 400 });
    }

    const days = [];
    for (let cursor = startDay; cursor <= endDay; cursor += 24 * 60 * 60 * 1000) {
        days.push(new Date(cursor).toISOString().slice(0, 10));
    }
    return days;
};

const releaseAvailability = async (availability) => {
    if (!availability?._id) return;
    await Availability.deleteOne({ _id: availability._id }).catch(() => {});
};

const releaseQuoteClaim = async (quote) => {
    if (!quote?._id) return;
    await Quote.updateOne(
        { _id: quote._id, status: 'ACCEPTED' },
        { $set: { status: 'SENT' } }
    ).catch(() => {});
};

const reservationConflictResponse = (res) => res.status(409).json({
    error: 'Cette machine est déjà réservée sur cette période.',
    code: 'RESERVATION_CONFLICT'
});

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
    let claimedQuote = null;
    let availability = null;

    try {
        const existingQuote = await Quote.findById(req.params.id).populate('requestId');
        if (!existingQuote) return res.status(404).json({ error: 'Devis introuvable' });
        if (existingQuote.farmerId.toString() !== req.user._id.toString()) {
            return res.status(403).json({ error: 'Non autorisé à accepter ce devis' });
        }
        if (existingQuote.status !== 'SENT') {
            return res.status(400).json({ error: 'Ce devis ne peut plus être accepté' });
        }

        // 1. Réclamer le devis de façon atomique : un seul accept concurrent gagne.
        claimedQuote = await Quote.findOneAndUpdate(
            { _id: existingQuote._id, farmerId: req.user._id, status: 'SENT' },
            { $set: { status: 'ACCEPTED' } },
            { new: true }
        ).populate('requestId');
        if (!claimedQuote) {
            return res.status(409).json({
                error: 'Ce devis a déjà été traité.',
                code: 'QUOTE_ALREADY_PROCESSED'
            });
        }

        const request = claimedQuote.requestId;
        if (!request || !request.startDate || !request.endDate) {
            await releaseQuoteClaim(claimedQuote);
            return res.status(400).json({ error: 'Période de réservation introuvable sur la demande.' });
        }

        let bookedDays;
        try {
            bookedDays = buildBookedDays(request.startDate, request.endDate);
        } catch (error) {
            await releaseQuoteClaim(claimedQuote);
            return res.status(error.status || 400).json({ error: error.message });
        }

        const startDate = new Date(request.startDate);
        const endDate = new Date(request.endDate);

        const machine = await Machine.findById(claimedQuote.machineId);
        if (!machine) {
            await releaseQuoteClaim(claimedQuote);
            return res.status(404).json({ error: 'Machine introuvable' });
        }

        // 2. Vérifier les réservations existantes (y compris anciens documents
        // sans bookedDays et commandes actives historiques).
        const [availabilityConflict, orderConflict] = await Promise.all([
            Availability.findOne({
                machineId: claimedQuote.machineId,
                $or: [
                    { bookedDays: { $in: bookedDays } },
                    { startDate: { $lte: endDate }, endDate: { $gte: startDate } }
                ]
            }),
            Order.findOne({
                machineId: claimedQuote.machineId,
                status: { $in: ACTIVE_ORDER_STATUSES },
                startDate: { $lte: endDate },
                endDate: { $gte: startDate }
            })
        ]);

        if (availabilityConflict || orderConflict) {
            await releaseQuoteClaim(claimedQuote);
            return reservationConflictResponse(res);
        }

        // 3. Réserver la période. L'index unique (machineId, bookedDays) rend
        // l'opération atomique face à deux acceptations simultanées.
        const orderId = new Types.ObjectId();
        try {
            availability = await Availability.create({
                machineId: claimedQuote.machineId,
                startDate,
                endDate,
                bookedDays,
                type: 'BOOKED',
                orderId
            });
        } catch (error) {
            if (error.code === 11000) {
                await releaseQuoteClaim(claimedQuote);
                return reservationConflictResponse(res);
            }
            throw error;
        }

        // 4. Créer la Commande (Order) avec snapshot figé (RG-12) et paiement déclaratif (RG-09)
        let newOrder;
        try {
            newOrder = await Order.create({
                _id: orderId,
                reference: `CMD-${Date.now()}`,
                quoteId: claimedQuote._id,
                farmerId: claimedQuote.farmerId,
                ownerId: claimedQuote.ownerId,
                machineId: claimedQuote.machineId,
                snapshot: {
                    machineName: machine.name,
                    dailyRate: claimedQuote.basePricePerDay,
                    days: claimedQuote.days,
                    totalAmount: claimedQuote.totalAmount,
                    inclusions: claimedQuote.inclusions
                },
                startDate,
                endDate,
                status: 'CONFIRMED',
                declarativePaymentStatus: 'UNPAID' // Règle métier stricte
            });
        } catch (error) {
            await releaseAvailability(availability);
            availability = null;
            await releaseQuoteClaim(claimedQuote);
            if (error.code === 11000) {
                return res.status(409).json({
                    error: 'Cette commande a déjà été créée pour ce devis.',
                    code: 'ORDER_ALREADY_EXISTS'
                });
            }
            throw error;
        }

        res.status(200).json({ message: 'Devis accepté. La réservation est confirmée.', order: newOrder });
    } catch (error) {
        await releaseAvailability(availability);
        await releaseQuoteClaim(claimedQuote);
        if (error.code === 11000) {
            return reservationConflictResponse(res);
        }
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
