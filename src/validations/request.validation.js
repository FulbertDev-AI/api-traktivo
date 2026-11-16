const { z } = require('zod');

const createRequestSchema = z.object({
    fieldLocation: z.object({
        region: z.string().min(2, "La région est requise"),
        locality: z.string().min(2, "La localité est requise"),
        details: z.string().optional()
    }),
    area: z.number().min(0.1, "La superficie doit être supérieure à 0"),
    workType: z.enum(['LABOUR', 'SEMIS', 'PREPARATION_SOL', 'RECOLTE', 'AUTRE']),
    startDate: z.string().refine((val) => !isNaN(Date.parse(val)), "Date de début invalide"),
    endDate: z.string().refine((val) => !isNaN(Date.parse(val)), "Date de fin invalide"),
    notes: z.string().max(500).optional()
});

module.exports = { createRequestSchema };