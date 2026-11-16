const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin.controller');
const { protect, authorize } = require('../middlewares/auth');

// Toutes les routes admin nécessitent le rôle ADMIN
router.use(protect, authorize('ADMIN'));

router.get('/stats', adminController.getDashboardStats);
router.patch('/users/:id/verify', adminController.verifyUser);
router.patch('/machines/:id/status', adminController.updateMachineStatus);

module.exports = router;