const { z } = require('zod');

const createRequestSchema = z.object({
    fieldLocation: z.object({
        region: z.string().min(2, "La région est requise"),
        locality: z.string().min(2, "La localité est requise"),
        details: z.string().optional()
    }),
    area: z.number().min(0.1, "La superficie doit être supérieure à 0").optional(),
    workType: z.enum(['LABOUR', 'SEMIS', 'PREPARATION_SOL', 'RECOLTE', 'AUTRE']),
    startDate: z.string().refine((val) => !isNaN(Date.parse(val)), "Date de début invalide"),
    endDate: z.string().refine((val) => !isNaN(Date.parse(val)), "Date de fin invalide"),
    notes: z.string().max(500).optional()
}).refine((request) => new Date(request.endDate) >= new Date(request.startDate), {
    message: "La date de fin doit être le même jour ou après la date de début",
    path: ['endDate']
});

module.exports = { createRequestSchema };