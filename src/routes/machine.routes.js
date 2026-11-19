const express = require('express');
const { YeriaUI } = require('@numerum-tech/yeriasdk');
const { Machine } = require('../models');
const { protect, authorize } = require('../middlewares/auth');
const machineController = require('../controllers/machine.controller');
const validate = require('../middlewares/validate');
const { machineSchema } = require('../validations/machine.validation');
const upload = require('../middlewares/upload');
const { serveYeriaView, serveControllerResult } = require('../utils/yeria');

const router = express.Router();

const machineCategories = [
    { label: 'Labour', value: 'LABOUR' },
    { label: 'Semis', value: 'SEMIS' },
    { label: 'Préparation du sol', value: 'PREPARATION_SOL' },
    { label: 'Récolte', value: 'RECOLTE' },
    { label: 'Transport', value: 'TRANSPORT' },
    { label: 'Autre', value: 'AUTRE' }
];

const formatXof = (amount) => `${Number(amount || 0).toLocaleString('fr-FR')} XOF / jour`;
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const publicImageUrl = (photo) => {
    if (!photo || !process.env.YERIA_BASE_URL) return undefined;
    const baseUrl = process.env.YERIA_BASE_URL.replace(/\/+$/, '');
    return new URL(photo, `${baseUrl}/`).toString();
};

const createMachineFormView = () => YeriaUI.createFormView(
    'machines/yeria/new',
    'Ajouter une machine'
)
    .setIntro('Renseignez les informations de votre équipement agricole pour le publier.')
    .addTextField('name', 'Nom de la machine', true)
    .addTextField('brand', 'Marque', true)
    .addTextField('model', 'Modèle', true)
    .addSelectField('category', 'Catégorie / usage', true, machineCategories)
    .addNumberField('dailyRate', 'Prix journalier (XOF)', true)
    .addTextField('conditions', 'Conditions de location', false)
    .addTextField('region', 'Région', true)
    .addTextField('locality', 'Localité', true)
    .addTextField('description', 'Description', false)
    .addPhotoField('photos', 'Photos de la machine', true, ['jpeg', 'jpg', 'png', 'webp'], false, {
        multiple: true,
        maxCount: 5
    })
    .submitButton('Enregistrer la machine', 'POST');

const createMachineSearchView = () => YeriaUI.createFormView(
    'machines/yeria/search',
    'Rechercher une machine'
)
    .setIntro('Filtrez les équipements par usage, zone et tarif journalier maximum.')
    .addTextField('keyword', 'Mot-clé', false)
    .addSelectField('category', 'Catégorie', false, machineCategories)
    .addTextField('region', 'Zone géographique', false)
    .addNumberField('maxRate', 'Tarif journalier maximum (XOF)', false)
    .submitButton('Rechercher', 'GET');

const findMachines = async (filters = {}) => {
    const query = { status: 'PUBLISHED' };
    if (filters.category) query.category = filters.category;
    if (filters.region) {
        const region = escapeRegex(filters.region);
        query.$or = [
            { region: { $regex: region, $options: 'i' } },
            { locality: { $regex: region, $options: 'i' } }
        ];
    }
    if (filters.keyword) {
        const keyword = escapeRegex(filters.keyword);
        query.$and = (query.$and || []).concat({
            $or: [
                { name: { $regex: keyword, $options: 'i' } },
                { brand: { $regex: keyword, $options: 'i' } },
                { model: { $regex: keyword, $options: 'i' } },
                { category: { $regex: keyword, $options: 'i' } }
            ]
        });
    }
    if (filters.maxRate && Number.isFinite(Number(filters.maxRate))) {
        query.dailyRate = { $lte: Number(filters.maxRate) };
    }

    return Machine.find(query)
        .select('name brand model category dailyRate currency region locality photos description conditions')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();
};

const createCatalogView = async (filters = {}) => {
    const hasFilters = Boolean(filters.keyword || filters.category || filters.region || filters.maxRate);
    const machines = await findMachines(filters);
    const view = YeriaUI.createActionListView(
        'machines/yeria/catalog',
        hasFilters ? 'Résultats de recherche' : 'Catalogue des machines'
    ).setIntro(
        machines.length
            ? 'Choisissez une machine pour consulter sa fiche et demander une location.'
            : hasFilters
                ? 'Aucune machine ne correspond à vos critères actuels.'
                : 'Aucune machine publiée pour le moment.'
    );

    if (machines.length === 0) {
        view.addAction(
            'no-machines',
            hasFilters ? 'Aucun résultat trouvé' : 'Aucune machine publiée',
            hasFilters
                ? 'Essayez d’élargir votre recherche ou ajoutez un équipement.'
                : 'Ajoutez une machine ou créez une demande de location.',
            undefined,
            true
        );
        view.addAction(
            'catalog_add_machine',
            'Ajouter une machine',
            'Publier un tracteur, motoculteur ou outil agricole'
        );
        if (hasFilters) {
            view.addAction(
                'catalog_reset_search',
                'Réinitialiser les filtres',
                'Afficher toutes les machines disponibles'
            );
        }
        view.addAction(
            'catalog_new_request',
            'Créer une demande de location',
            'Exprimer un besoin pour vos travaux agricoles'
        );
        return view;
    }

    machines.forEach((machine) => {
        const title = [machine.name, machine.brand, machine.model].filter(Boolean).join(' — ');
        const description = [
            machineCategories.find((category) => category.value === machine.category)?.label || machine.category,
            formatXof(machine.dailyRate),
            [machine.locality, machine.region].filter(Boolean).join(', ')
        ].join(' • ');
        view.addAction(
            `machine:${machine._id}`,
            title,
            description,
            publicImageUrl(machine.photos?.[0])
        );
    });

    return view;
};

const createMachineCard = (machine) => {
    const category = machineCategories.find((item) => item.value === machine.category)?.label || machine.category;
    const location = [machine.locality, machine.region].filter(Boolean).join(', ');
    const view = YeriaUI.createCardView(
        'machines/yeria/catalog',
        [machine.name, machine.brand, machine.model].filter(Boolean).join(' — ')
    )
        .setDescription(machine.description || 'Machine agricole disponible à la location.')
        .addStat('Catégorie', category)
        .addStat('Prix journalier', formatXof(machine.dailyRate))
        .addStat('Localisation', location);

    if (machine.photos?.[0]) {
        view.setImage(publicImageUrl(machine.photos[0]), `Photo de ${machine.name}`);
    }
    if (machine.conditions) view.addSection('Conditions de location', machine.conditions);
    if (process.env.YERIA_BASE_URL) {
        view.addAction('Créer une demande de location', 'GET', {
            href: `${process.env.YERIA_BASE_URL.replace(/\/+$/, '')}/requests/yeria/new?machineId=${machine._id}`,
            variant: 'primary'
        });
    }
    return view;
};

const renderCatalog = async (req, res, next) => {
    try {
        const view = await createCatalogView(req.query);
        return serveYeriaView(view, res, next);
    } catch (error) {
        return next(error);
    }
};

const renderCatalogAction = async (req, res, next) => {
    try {
        const body = req.body || {};
        const code = body.code || body.actionCode || body.action || '';

        if (code === 'catalog_add_machine') {
            return serveYeriaView(createMachineFormView(), res, next);
        }
        if (code === 'catalog_reset_search') {
            return serveYeriaView(await createCatalogView({}), res, next);
        }
        if (code === 'catalog_new_request') {
            const requestRoutes = require('./request.routes');
            const requestView = typeof requestRoutes.buildRequestFormView === 'function'
                ? await requestRoutes.buildRequestFormView()
                : null;
            if (requestView) {
                return serveYeriaView(requestView, res, next);
            }
        }
        if (code === 'no-machines') {
            return res.status(204).end();
        }

        const machineId = typeof code === 'string' ? code.replace(/^machine:/, '') : '';
        if (!/^[a-f\d]{24}$/i.test(machineId)) {
            return renderCatalog(req, res, next);
        }

        const machine = await Machine.findOne({ _id: machineId, status: 'PUBLISHED' })
            .select('name brand model category dailyRate currency region locality photos description conditions')
            .lean();
        if (!machine) {
            return serveYeriaView(await createCatalogView(req.query), res, next);
        }

        return serveYeriaView(createMachineCard(machine), res, next);
    } catch (error) {
        return next(error);
    }
};

router.get('/machines/yeria/catalog', renderCatalog);
router.get('/yeria/catalog', renderCatalog);
router.post('/machines/yeria/catalog', renderCatalogAction);
router.post('/yeria/catalog', renderCatalogAction);
router.get('/machines/yeria/search', (req, res, next) => {
    if (Object.keys(req.query).length) return renderCatalog(req, res, next);
    return serveYeriaView(createMachineSearchView(), res, next);
});
router.get('/yeria/search', (req, res, next) => {
    if (Object.keys(req.query).length) return renderCatalog(req, res, next);
    return serveYeriaView(createMachineSearchView(), res, next);
});
router.get(['/machines/yeria/new', '/yeria/new'], (req, res, next) =>
    serveYeriaView(createMachineFormView(), res, next)
);
router.post(
    ['/machines/yeria/new', '/yeria/new'],
    upload.array('photos', 5),
    (req, res, next) => {
        if (!req.files?.length) {
            return res.status(400).json({ error: 'Ajoutez au moins une photo de la machine.' });
        }
        return next();
    },
    validate(machineSchema),
    serveControllerResult(
        machineController.createMachine,
        'Machine enregistrée',
        'La machine est enregistrée en brouillon. Elle apparaîtra au catalogue après publication.'
    )
);

router.get('/machines', machineController.getPublicMachines);
router.post('/machines', protect, authorize('OWNER'), upload.array('photos', 5), validate(machineSchema), machineController.createMachine);
router.get('/machines/my-machines', protect, authorize('OWNER'), machineController.getMyMachines);
router.patch('/machines/:id', protect, authorize('OWNER'), upload.array('photos', 5), machineController.updateMachine);
router.delete('/machines/:id', protect, authorize('OWNER'), machineController.deleteMachine);

router.buildMachineFormView = createMachineFormView;
router.buildMachineSearchView = createMachineSearchView;
router.buildCatalogView = createCatalogView;

const resolveMachineCardByCode = async (code) => {
    const machineId = typeof code === 'string' ? code.replace(/^machine:/, '') : '';
    if (!/^[a-f\d]{24}$/i.test(machineId)) {
        return createCatalogView({});
    }
    const machine = await Machine.findOne({ _id: machineId, status: 'PUBLISHED' })
        .select('name brand model category dailyRate currency region locality photos description conditions')
        .lean();
    if (!machine) {
        return createCatalogView({});
    }
    return createMachineCard(machine);
};

router.resolveMachineCardByCode = resolveMachineCardByCode;

module.exports = router;