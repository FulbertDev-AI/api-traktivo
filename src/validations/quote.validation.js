const { z } = require('zod');

const createQuoteSchema = z.object({
    requestId: z.string().min(1, "L'ID de la demande est requis"),
    machineId: z.string().min(1, "L'ID de la machine est requis"),
    days: z.coerce.number().int().min(1, "La durée doit être d'au moins 1 jour"),
    basePricePerDay: z.coerce.number().int().min(0, "Le prix journalier doit être positif"),
    transportFee: z.coerce.number().int().min(0).default(0),
    operatorFee: z.coerce.number().int().min(0).default(0),
    fuelFee: z.coerce.number().int().min(0).default(0),
    inclusions: z.object({
        driver: z.boolean().default(false),
        fuel: z.boolean().default(false)
    }).optional(),
    conditions: z.string().max(500).optional()
});

module.exports = { createQuoteSchema };