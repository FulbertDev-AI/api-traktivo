const { User } = require('../models');
const generateToken = require('../utils/generateToken');

exports.register = async (req, res, next) => {
    try {
        const { fullName, phone, email, password, roles, region } = req.body;

        // Vérifier si le téléphone existe déjà
        const existingUser = await User.findOne({ phone });
        if (existingUser) {
            return res.status(409).json({ error: 'Ce numéro de téléphone est déjà utilisé' });
        }

        const user = await User.create({
            fullName,
            phone,
            email: email || undefined,
            password,
            roles: roles || ['FARMER'],
            activeRole: roles?.includes('OWNER') ? 'OWNER' : 'FARMER',
            region,
            status: 'ACTIVE' // ✅ Compte activé automatiquement pour le MVP
        });

        res.status(201).json({
            user: {
                id: user._id,
                fullName: user.fullName,
                phone: user.phone,
                roles: user.roles,
                activeRole: user.activeRole,
                status: user.status
            },
            token: generateToken(user._id)
        });
    } catch (error) {
        next(error);
    }
};

exports.login = async (req, res, next) => {
    try {
        const { phone, password } = req.body;
        const user = await User.findOne({ phone });

        if (!user || !(await user.comparePassword(password))) {
            return res.status(401).json({ error: 'Téléphone ou mot de passe incorrect' });
        }

        if (user.status === 'SUSPENDED' || user.status === 'CLOSED') {
            return res.status(403).json({ error: 'Compte suspendu ou fermé' });
        }

        res.json({
            user: {
                id: user._id,
                fullName: user.fullName,
                phone: user.phone,
                roles: user.roles,
                activeRole: user.activeRole,
                isVerified: user.isVerified,
                status: user.status
            },
            token: generateToken(user._id)
        });
    } catch (error) {
        next(error);
    }
};

exports.getMe = (req, res) => {
    res.json(req.user);
};