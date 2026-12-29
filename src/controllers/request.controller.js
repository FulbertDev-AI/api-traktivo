const { Request, RequestLine } = require('../models');
const { v4: uuidv4 } = require('uuid');

exports.createRequest = async (req, res, next) => {
    try {
        const reference = `REQ-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

        const newRequest = await Request.create({
            reference,
            farmerId: req.user._id,
            ...req.body,
            status: 'SUBMITTED'
        });

        // Pour le MVP, on crée une ligne de demande unique associée
        await RequestLine.create({
            requestId: newRequest._id,
            machineType: req.body.workType,
            quantity: 1,
            period: { startDate: req.body.startDate, endDate: req.body.endDate },
            status: 'PENDING'
        });

        res.status(201).json({ message: 'Demande soumise avec succès', request: newRequest });
    } catch (error) {
        next(error);
    }
};

exports.getMyRequests = async (req, res, next) => {
    try {
        const requests = await Request.find({ farmerId: req.user._id })
            .sort({ createdAt: -1 })
            .lean();

        // RequestLine référence Request via requestId (le schéma Request n'a pas de champ requestLines).
        // On charge les lignes par une requête séparée, uniquement si des demandes existent.
        const requestIds = requests.map((request) => request._id);
        let linesByRequest = new Map();
        if (requestIds.length > 0) {
            const lines = await RequestLine.find({ requestId: { $in: requestIds } }).lean();
            for (const line of lines) {
                const key = line.requestId.toString();
                if (!linesByRequest.has(key)) linesByRequest.set(key, []);
                linesByRequest.get(key).push(line);
            }
        }

        res.json(requests.map((request) => ({
            ...request,
            requestLines: linesByRequest.get(request._id.toString()) || [],
        })));
    } catch (error) {
        next(error);
    }
};

exports.getRequestsForOwner = async (req, res, next) => {
    try {
        // Récupère les demandes correspondant au type de travail et à la région du propriétaire
        const requests = await Request.find({
            status: { $in: ['SUBMITTED', 'SEARCHING', 'OFFERS_RECEIVED'] },
            workType: req.query.workType, // ex: 'LABOUR'
            'fieldLocation.region': req.query.region
        }).populate('farmerId', 'fullName phone locality');

        res.json(requests);
    } catch (error) {
        next(error);
    }
};