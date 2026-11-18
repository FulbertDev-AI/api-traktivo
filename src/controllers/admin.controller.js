const { User, Machine, Order, Dispute } = require('../models');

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
        const machines = await require('../models/Machine').find()
            .populate('ownerId', 'fullName phone')
            .sort({ createdAt: -1 });
        res.json(machines);
    } catch (error) {
        next(error);
    }
};