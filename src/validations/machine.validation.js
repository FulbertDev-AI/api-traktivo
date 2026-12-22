const { z } = require('zod');

const machineSchema = z.object({
    name: z.string().min(3, 'Le nom de la machine est requis'),
    category: z.enum(['LABOUR', 'SEMIS', 'PREPARATION_SOL', 'RECOLTE', 'TRANSPORT', 'AUTRE']),
    brand: z.string().optional(),
    model: z.string().optional(),
    powerCV: z.coerce.number().min(0).optional(),
    dailyRate: z.coerce.number().int().min(1000, 'Le tarif journalier doit être d\'au moins 1000 FCFA'),
    region: z.string().min(2, 'La région est requise'),
    locality: z.string().min(2, 'La localité est requise'),
    description: z.string().max(1000).optional(),
    inclusions: z.object({
        driver: z.boolean().optional(),
        fuel: z.boolean().optional()
    }).optional(),
    additionalFees: z.object({
        transport: z.coerce.number().min(0).optional(),
        operator: z.coerce.number().min(0).optional()
    }).optional(),
    conditions: z.string().max(500).optional()
});

const machineUpdateSchema = machineSchema.partial();

module.exports = { machineSchema, machineUpdateSchema };