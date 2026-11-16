const express = require('express');
const router = express.Router();
const machineController = require('../controllers/machine.controller');
const { protect, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { machineSchema } = require('../validations/machine.validation');
const upload = require('../middlewares/upload');

// Routes publiques
router.get('/', machineController.getPublicMachines);

// Routes propriétaires
router.post('/', protect, authorize('OWNER'), upload.array('photos', 5), validate(machineSchema), machineController.createMachine);
router.get('/my-machines', protect, authorize('OWNER'), machineController.getMyMachines);
router.patch('/:id', protect, authorize('OWNER'), upload.array('photos', 5), machineController.updateMachine);
router.delete('/:id', protect, authorize('OWNER'), machineController.deleteMachine);

module.exports = router;