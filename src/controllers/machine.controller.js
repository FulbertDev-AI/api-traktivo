const { Machine } = require('../models');
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

exports.createMachine = async (req, res, next) => {
    try {
        const machineData = { ...req.body, ownerId: req.user._id };

        // Ajouter les photos si uploadées
        if (req.files && req.files.length > 0) {
            machineData.photos = req.files.map(file => `/uploads/${file.filename}`);
        }

        const machine = await Machine.create(machineData);
        res.status(201).json(machine);
    } catch (error) {
        next(error);
    }
};

exports.getPublicMachines = async (req, res, next) => {
    try {
        const { category, region, search } = req.query;
        const filter = { status: 'PUBLISHED' };

        if (category) filter.category = category;
        if (region) filter.region = region;
        if (search) {
            const keyword = escapeRegex(search);
            filter.$or = [
                { name: { $regex: keyword, $options: 'i' } },
                { brand: { $regex: keyword, $options: 'i' } }
            ];
        }

        const machines = await Machine.find(filter)
            .select('name brand model category dailyRate currency region locality photos description conditions')
            .sort({ createdAt: -1 });
        res.json(machines);
    } catch (error) {
        next(error);
    }
};

exports.getMyMachines = async (req, res, next) => {
    try {
        const machines = await Machine.find({ ownerId: req.user._id });
        res.json(machines);
    } catch (error) {
        next(error);
    }
};

exports.updateMachine = async (req, res, next) => {
    try {
        const machine = await Machine.findOne({ _id: req.params.id, ownerId: req.user._id });
        if (!machine) return res.status(404).json({ error: 'Machine non trouvée ou accès refusé' });

        Object.assign(machine, req.body);

        if (req.files && req.files.length > 0) {
            machine.photos = req.files.map(file => `/uploads/${file.filename}`);
        }

        await machine.save();
        res.json(machine);
    } catch (error) {
        next(error);
    }
};

exports.deleteMachine = async (req, res, next) => {
    try {
        const machine = await Machine.findOneAndDelete({ _id: req.params.id, ownerId: req.user._id });
        if (!machine) return res.status(404).json({ error: 'Machine non trouvée ou accès refusé' });

        res.json({ message: 'Machine supprimée' });
    } catch (error) {
        next(error);
    }
};
