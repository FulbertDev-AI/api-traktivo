const { z } = require('zod');

const registerSchema = z.object({
    fullName: z.string().min(3, 'Le nom doit contenir au moins 3 caractères'),
    phone: z.string().regex(/^\+228[0-9]{8}$/, 'Format téléphone togolais requis (+228XXXXXXXX)'),
    email: z.string().email().optional().or(z.literal('')),
    password: z.string().min(6, 'Le mot de passe doit contenir au moins 6 caractères'),
    roles: z.array(z.enum(['FARMER', 'OWNER'])).min(1, 'Au moins un rôle est requis').optional(),
    region: z.string().optional()
});

const loginSchema = z.object({
    phone: z.string().regex(/^\+228[0-9]{8}$/, 'Format téléphone requis'),
    password: z.string().min(1, 'Le mot de passe est requis')
});

module.exports = { registerSchema, loginSchema };