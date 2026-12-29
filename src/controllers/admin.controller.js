const { User, Machine, Order, Dispute, Request, Payment, Quote } = require('../models');
const toCsv = require('../utils/csv');

const exportTypes = ['stats', 'users', 'machines', 'requests', 'orders', 'payments', 'disputes'];

// Extrait page/limit depuis la requête (limit max 100, défaut 20).
function getPagination(req) {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    return { page, limit, skip: (page - 1) * limit };
}

function sendPaginated(res, { items, total, page, limit }) {
    res.json({
        items,
        total,
        page,
        limit,
        pages: Math.max(1, Math.ceil(total / limit))
    });
}

exports.getDashboardStats = async (req, res, next) => {
    try {
        const [totalUsers, activeMachines, totalOrders, openDisputes] = await Promise.all([
            User.countDocuments(),
            Machine.countDocuments({ status: 'PUBLISHED' }),
            Order.countDocuments(),
            Dispute.countDocuments({ status: 'OPEN' })
        ]);

        res.json({ totalUsers, activeMachines, totalOrders, openDisputes });
    } catch (error) {
        next(error);
    }
};

exports.verifyUser = async (req, res, next) => {
    try {
        const user = await User.findByIdAndUpdate(
            req.params.id,
            { isVerified: true, status: 'ACTIVE' },
            { new: true }
        ).select('-password');
        res.json({ message: 'Utilisateur vérifié', user });
    } catch (error) {
        next(error);
    }
};

const machineStatuses = ['DRAFT', 'PENDING', 'PUBLISHED', 'UNAVAILABLE', 'SUSPENDED', 'ARCHIVED'];

exports.updateMachineStatus = async (req, res, next) => {
    try {
        const { status } = req.body; // 'PUBLISHED' | 'SUSPENDED'
        if (!machineStatuses.includes(status)) {
            return res.status(400).json({ error: 'Statut de machine invalide' });
        }
        const machine = await Machine.findByIdAndUpdate(
            req.params.id,
            { status },
            { new: true, runValidators: true }
        );
        if (!machine) {
            return res.status(404).json({ error: 'Machine introuvable' });
        }
        res.json({ message: 'Statut de la machine mis à jour', machine });
    } catch (error) {
        next(error);
    }
};

exports.getAllUsers = async (req, res, next) => {
    try {
        const { page, limit, skip } = getPagination(req);
        const [users, total] = await Promise.all([
            User.find().select('-password').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
            User.countDocuments()
        ]);
        sendPaginated(res, { items: users, total, page, limit });
    } catch (error) {
        next(error);
    }
};

exports.updateUserStatus = async (req, res, next) => {
    try {
        const { status } = req.body;
        const validStatuses = ['PENDING', 'ACTIVE', 'SUSPENDED', 'CLOSED'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ error: 'Statut utilisateur invalide' });
        }
        const user = await User.findByIdAndUpdate(
            req.params.id,
            { status },
            { new: true, runValidators: true }
        );
        if (!user) {
            return res.status(404).json({ error: 'Utilisateur introuvable' });
        }
        res.json({ message: 'Statut mis à jour', user });
    } catch (error) {
        next(error);
    }
};

exports.getAllMachines = async (req, res, next) => {
    try {
        const { page, limit, skip } = getPagination(req);
        const [machines, total] = await Promise.all([
            Machine.find()
                .populate('ownerId', 'fullName phone')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            Machine.countDocuments()
        ]);
        sendPaginated(res, {
            items: machines.map((machine) => ({
                ...machine,
                owner: machine.ownerId,
                ownerName: machine.ownerId?.fullName || '—',
                type: machine.category,
                location: machine.locality || machine.region
            })),
            total,
            page,
            limit
        });
    } catch (error) {
        next(error);
    }
};

exports.getAllOrders = async (req, res, next) => {
    try {
        const { page, limit, skip } = getPagination(req);
        const [orders, total] = await Promise.all([
            Order.find()
                .populate('machineId', 'name')
                .populate('farmerId', 'fullName phone')
                .populate('ownerId', 'fullName phone')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            Order.countDocuments()
        ]);
        const payments = await Payment.find({ orderId: { $in: orders.map(({ _id }) => _id) } })
            .select('orderId status mode')
            .lean();
        const paymentByOrderId = new Map(payments.map((payment) => [
            payment.orderId.toString(),
            payment
        ]));
        sendPaginated(res, {
            items: orders.map((order) => ({
                ...order,
                machineName: order.machineId?.name || '—',
                farmerName: order.farmerId?.fullName || '—',
                ownerName: order.ownerId?.fullName || '—',
                paymentStatus: paymentByOrderId.get(order._id.toString())?.status,
                paymentMode: paymentByOrderId.get(order._id.toString())?.mode,
                totalAmount: order.snapshot?.totalAmount ?? order.totalAmount
            })),
            total,
            page,
            limit
        });
    } catch (error) {
        next(error);
    }
};

exports.getAllDisputes = async (req, res, next) => {
    try {
        const { page, limit, skip } = getPagination(req);
        const [disputes, total] = await Promise.all([
            Dispute.find()
                .populate({
                    path: 'orderId',
                    select: 'reference',
                    populate: [
                        { path: 'farmerId', select: 'fullName' },
                        { path: 'ownerId', select: 'fullName' }
                    ]
                })
                .populate('reportedBy', 'fullName')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            Dispute.countDocuments()
        ]);
        sendPaginated(res, {
            items: disputes.map((dispute) => ({
                ...dispute,
                subject: dispute.category,
                reporterName: dispute.reportedBy?.fullName || '—',
                orderReference: dispute.orderId?.reference || '—',
                farmerName: dispute.orderId?.farmerId?.fullName || '—',
                ownerName: dispute.orderId?.ownerId?.fullName || '—'
            })),
            total,
            page,
            limit
        });
    } catch (error) {
        next(error);
    }
};

exports.updateDisputeStatus = async (req, res, next) => {
    try {
        const { status } = req.body;
        const validStatuses = ['OPEN', 'UNDER_REVIEW', 'WAITING_INFO', 'RESOLVED', 'CLOSED'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ error: 'Statut de litige invalide' });
        }
        const dispute = await Dispute.findByIdAndUpdate(
            req.params.id,
            { status },
            { new: true, runValidators: true }
        );
        if (!dispute) {
            return res.status(404).json({ error: 'Litige introuvable' });
        }
        res.json({ message: 'Statut du litige mis à jour', dispute });
    } catch (error) {
        next(error);
    }
};

exports.getAllRequests = async (req, res, next) => {
    try {
        const { page, limit, skip } = getPagination(req);
        const [requests, total] = await Promise.all([
            Request.find()
                .populate('farmerId', 'fullName phone')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            Request.countDocuments()
        ]);

        // Regrouper les devis de toutes les demandes en une seule requête
        // (évite une requête par demande).
        const requestIds = requests.map((request) => request._id);
        const quotes = await Quote.find({ requestId: { $in: requestIds } });
        const quotesByRequest = new Map();
        for (const quote of quotes) {
            const key = quote.requestId.toString();
            if (!quotesByRequest.has(key)) {
                quotesByRequest.set(key, []);
            }
            quotesByRequest.get(key).push(quote);
        }

        sendPaginated(res, {
            items: requests.map((request) => ({
                ...request,
                farmerName: request.farmerId?.fullName || '—',
                machineType: request.workType,
                location: request.fieldLocation?.locality || request.fieldLocation?.region,
                quotes: quotesByRequest.get(request._id.toString()) || [],
            })),
            total,
            page,
            limit
        });
    } catch (error) {
        next(error);
    }
};

exports.getAllPayments = async (req, res, next) => {
    try {
        const { page, limit, skip } = getPagination(req);
        const [payments, total] = await Promise.all([
            Payment.find()
                .populate('orderId', 'reference')
                .populate('declaredBy', 'fullName phone')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            Payment.countDocuments()
        ]);
        sendPaginated(res, {
            items: payments.map((payment) => ({
                ...payment,
                orderReference: payment.orderId?.reference || '—',
                declaredByName: payment.declaredBy?.fullName || payment.declaredBy?.phone || '—'
            })),
            total,
            page,
            limit
        });
    } catch (error) {
        next(error);
    }
};

exports.updatePaymentStatus = async (req, res, next) => {
    try {
        const { status } = req.body;
        if (!['VERIFIED', 'CONTESTED'].includes(status)) {
            return res.status(400).json({ error: 'Statut de paiement invalide' });
        }

        const payment = await Payment.findOneAndUpdate(
            { _id: req.params.id, status: 'DECLARED' },
            { status },
            { new: true, runValidators: true }
        );
        if (!payment) {
            return res.status(404).json({ error: 'Paiement introuvable ou déjà traité' });
        }
        res.json({ message: 'Statut du paiement mis à jour', payment });
    } catch (error) {
        next(error);
    }
};

exports.exportData = async (req, res, next) => {
    const { type } = req.query;
    if (!exportTypes.includes(type)) {
        return res.status(400).json({ error: `Type d'export invalide. Valeurs autorisées : ${exportTypes.join(', ')}` });
    }

    try {
        let headers;
        let rows;

        if (type === 'stats') {
            headers = ['Indicateur', 'Valeur'];
            const [totalUsers, activeMachines, totalOrders, openDisputes] = await Promise.all([
                User.countDocuments(),
                Machine.countDocuments({ status: 'PUBLISHED' }),
                Order.countDocuments(),
                Dispute.countDocuments({ status: 'OPEN' })
            ]);
            rows = [
                ['Utilisateurs', totalUsers],
                ['Machines actives', activeMachines],
                ['Commandes', totalOrders],
                ['Litiges ouverts', openDisputes]
            ];
        } else if (type === 'users') {
            headers = ['Nom', 'Téléphone', 'E-mail', 'Rôles', 'Statut', 'Vérifié', 'Inscrit le'];
            const users = await User.find().select('fullName phone email roles status isVerified createdAt').sort({ createdAt: -1 }).lean();
            rows = users.map((user) => [user.fullName, user.phone, user.email, user.roles, user.status, user.isVerified, user.createdAt]);
        } else if (type === 'machines') {
            headers = ['Machine', 'Catégorie', 'Région', 'Localité', 'Tarif journalier', 'Statut', 'Propriétaire', 'Ajoutée le'];
            const machines = await Machine.find().populate('ownerId', 'fullName').sort({ createdAt: -1 }).lean();
            rows = machines.map((machine) => [machine.name, machine.category, machine.region, machine.locality, machine.dailyRate, machine.status, machine.ownerId?.fullName, machine.createdAt]);
        } else if (type === 'requests') {
            headers = ['Type de demande', 'Région', 'Localité', 'Statut', 'Demandeur', 'Créée le'];
            const requests = await Request.find().populate('farmerId', 'fullName').sort({ createdAt: -1 }).lean();
            rows = requests.map((request) => [request.workType, request.fieldLocation?.region, request.fieldLocation?.locality, request.status, request.farmerId?.fullName, request.createdAt]);
        } else if (type === 'orders') {
            headers = ['Référence', 'Statut', 'Montant XOF', 'Statut paiement', 'Mode paiement', 'Agriculteur', 'Propriétaire', 'Machine', 'Début', 'Fin'];
            const orders = await Order.find()
                .populate('farmerId', 'fullName')
                .populate('ownerId', 'fullName')
                .populate('machineId', 'name')
                .sort({ createdAt: -1 })
                .lean();
            const payments = await Payment.find({ orderId: { $in: orders.map(({ _id }) => _id) } })
                .select('orderId status mode')
                .lean();
            const paymentByOrderId = new Map(payments.map((payment) => [payment.orderId.toString(), payment]));
            rows = orders.map((order) => {
                const payment = paymentByOrderId.get(order._id.toString());
                return [
                    order.reference, order.status, order.snapshot?.totalAmount,
                    payment?.status, payment?.mode, order.farmerId?.fullName,
                    order.ownerId?.fullName, order.machineId?.name, order.startDate, order.endDate
                ];
            });
        } else if (type === 'payments') {
            headers = ['Commande', 'Montant', 'Devise', 'Mode', 'Statut', 'Référence', 'Déclaré par', 'Déclaré le'];
            const payments = await Payment.find()
                .populate('orderId', 'reference')
                .populate('declaredBy', 'fullName phone')
                .sort({ createdAt: -1 })
                .lean();
            rows = payments.map((payment) => [
                payment.orderId?.reference, payment.amount, payment.currency, payment.mode,
                payment.status, payment.reference, payment.declaredBy?.fullName || payment.declaredBy?.phone,
                payment.declaredAt
            ]);
        } else {
            headers = ['Commande', 'Catégorie', 'Description', 'Statut', 'Signalé par', 'Créé le'];
            const disputes = await Dispute.find()
                .populate('orderId', 'reference')
                .populate('reportedBy', 'fullName')
                .sort({ createdAt: -1 })
                .lean();
            rows = disputes.map((dispute) => [
                dispute.orderId?.reference, dispute.category, dispute.description,
                dispute.status, dispute.reportedBy?.fullName, dispute.createdAt
            ]);
        }

        const date = new Date().toISOString().slice(0, 10);
        res.type('text/csv; charset=utf-8')
            .attachment(`traktivo-${type}-${date}.csv`)
            .send(`\uFEFF${toCsv(headers, rows)}`);
    } catch (error) {
        next(error);
    }
};