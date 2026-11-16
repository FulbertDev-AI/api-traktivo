const validate = (schema, source = 'body') => {
    return (req, res, next) => {
        try {
            const dataToValidate = req[source];
            schema.parse(dataToValidate);
            next();
        } catch (error) {
            // Zod renvoie des erreurs formatées, on les nettoie pour l'API
            const errors = error.errors.map(err => ({
                field: err.path.join('.'),
                message: err.message
            }));
            res.status(400).json({
                error: 'Erreur de validation des données',
                details: errors
            });
        }
    };
};

module.exports = validate;