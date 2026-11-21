const { User, Machine, Order, Dispute, Request, Payment } = require('../models');
const toCsv = require('../utils/csv');

const exportTypes = ['stats', 'users', 'machines', 'requests', 'orders', 'payments', 'disputes'];

exports.getDashboardStats = async (req, res, next) => {
    try {
        const totalUsers = await User.countDocuments();
        const activeMachines = await Machine.countDocuments({ status: 'PUBLISHED' });
        const totalOrders = await Order.countDocuments();
        const openDisputes = await Dispute.countDocuments({ status: 'OPEN' });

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

exports.updateMachineStatus = async (req, res, next) => {
    try {
        const { status } = req.body; // 'PUBLISHED' | 'SUSPENDED'
        const machine = await Machine.findByIdAndUpdate(
            req.params.id,
            { status },
            { new: true }
        );
        res.json({ message: 'Statut de la machine mis à jour', machine });
    } catch (error) {
        next(error);
    }
};

exports.getAllUsers = async (req, res, next) => {
    try {
        const users = await User.find()
            .select('-password')
            .sort({ createdAt: -1 });
        res.json(users);
    } catch (error) {
        next(error);
    }
};

exports.updateUserStatus = async (req, res, next) => {
    try {
        const { status } = req.body;
        const user = await User.findByIdAndUpdate(
            req.params.id,
            { status },
            { new: true }
        ).select('-password');
        res.json({ message: 'Statut mis à jour', user });
    } catch (error) {
        next(error);
    }
};

exports.getAllMachines = async (req, res, next) => {
    try {
        const machines = await Machine.find()
            .populate('ownerId', 'fullName phone')
            .sort({ createdAt: -1 })
            .lean();
        res.json(machines.map((machine) => ({
            ...machine,
            owner: machine.ownerId,
            ownerName: machine.ownerId?.fullName || '—',
            type: machine.category,
            location: machine.locality || machine.region
        })));
    } catch (error) {
        next(error);
    }
};

exports.getAllOrders = async (req, res, next) => {
    try {
        const orders = await Order.find()
            .populate('machineId', 'name')
            .populate('farmerId', 'fullName phone')
            .populate('ownerId', 'fullName phone')
            .sort({ createdAt: -1 })
            .lean();
        const payments = await Payment.find({ orderId: { $in: orders.map(({ _id }) => _id) } })
            .select('orderId status mode')
            .lean();
        const paymentByOrderId = new Map(payments.map((payment) => [
            payment.orderId.toString(),
            payment
        ]));
        res.json(orders.map((order) => ({
            ...order,
            machineName: order.machineId?.name || '—',
            farmerName: order.farmerId?.fullName || '—',
            ownerName: order.ownerId?.fullName || '—',
            paymentStatus: paymentByOrderId.get(order._id.toString())?.status,
            paymentMode: paymentByOrderId.get(order._id.toString())?.mode,
            totalAmount: order.snapshot?.totalAmount ?? order.totalAmount
        })));
    } catch (error) {
        next(error);
    }
};

exports.getAllDisputes = async (req, res, next) => {
    try {
        const disputes = await Dispute.find()
            .populate('orderId', 'reference')
            .populate('reportedBy', 'fullName')
            .sort({ createdAt: -1 })
            .lean();
        res.json(disputes.map((dispute) => ({
            ...dispute,
            subject: dispute.category,
            reporterName: dispute.reportedBy?.fullName || '—',
            orderReference: dispute.orderId?.reference || '—'
        })));
    } catch (error) {
        next(error);
    }
};

exports.updateDisputeStatus = async (req, res, next) => {
    try {
        const dispute = await Dispute.findByIdAndUpdate(
            req.params.id,
            { status: req.body.status },
            { new: true }
        );
        res.json({ message: 'Statut du litige mis à jour', dispute });
    } catch (error) {
        next(error);
    }
};

exports.getAllRequests = async (req, res, next) => {
    try {
        const requests = await Request.find()
            .populate('farmerId', 'fullName phone')
            .sort({ createdAt: -1 })
            .lean();
        res.json(requests.map((request) => ({
            ...request,
            farmerName: request.farmerId?.fullName || '—',
            machineType: request.workType,
            location: request.fieldLocation?.locality || request.fieldLocation?.region
        })));
    } catch (error) {
        next(error);
    }
};

exports.getAllPayments = async (req, res, next) => {
    try {
        const payments = await Payment.find()
            .populate('orderId', 'reference')
            .populate('declaredBy', 'fullName phone')
            .sort({ createdAt: -1 })
            .lean();
        res.json(payments.map((payment) => ({
            ...payment,
            orderReference: payment.orderId?.reference || '—',
            declaredByName: payment.declaredBy?.fullName || payment.declaredBy?.phone || '—'
        })));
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