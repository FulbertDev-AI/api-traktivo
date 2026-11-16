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
            .populate('requestLines'); // Nécessite un petit ajustement du modèle Request si on veut peupler, ou on fait une requête séparée
        res.json(requests);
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