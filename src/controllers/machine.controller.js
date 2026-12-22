const { Machine } = require('../models');
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Liste explicite des champs modifiables par un propriétaire. Le statut,
// le propriétaire et les photos restent contrôlés par l'API/l'admin.
const pickMachineFields = (body = {}) => {
    const data = {};
    const stringFields = [
        'name', 'category', 'brand', 'model', 'state', 'description',
        'currency', 'region', 'locality', 'serviceZone', 'conditions'
    ];

    for (const field of stringFields) {
        if (body[field] !== undefined) {
            data[field] = body[field];
        }
    }

    for (const field of ['powerCV', 'dailyRate']) {
        if (body[field] !== undefined) {
            data[field] = body[field];
        }
    }

    if (body.inclusions && typeof body.inclusions === 'object' && !Array.isArray(body.inclusions)) {
        data.inclusions = {};
        if (typeof body.inclusions.driver === 'boolean') data.inclusions.driver = body.inclusions.driver;
        if (typeof body.inclusions.fuel === 'boolean') data.inclusions.fuel = body.inclusions.fuel;
    }

    if (body.additionalFees && typeof body.additionalFees === 'object' && !Array.isArray(body.additionalFees)) {
        data.additionalFees = {};
        if (body.additionalFees.transport !== undefined) data.additionalFees.transport = body.additionalFees.transport;
        if (body.additionalFees.operator !== undefined) data.additionalFees.operator = body.additionalFees.operator;
    }

    return data;
};

exports.createMachine = async (req, res, next) => {
    try {
        const machineData = {
            ...pickMachineFields(req.body),
            ownerId: req.user._id,
            status: 'DRAFT'
        };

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

        Object.assign(machine, pickMachineFields(req.body));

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
