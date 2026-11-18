const validate = (schema, source = 'body') => {
    return (req, res, next) => {
        try {
            req[source] = schema.parse(req[source]);
            next();
        } catch (error) {
            if (!error.issues) return next(error);
            const errors = error.issues.map(err => ({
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