const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin.controller');
const { protect, authorize } = require('../middlewares/auth');

router.use(protect, authorize('ADMIN'));

router.get('/stats', adminController.getDashboardStats);
router.get('/users', adminController.getAllUsers);
router.patch('/users/:id/verify', adminController.verifyUser);
router.patch('/users/:id/status', adminController.updateUserStatus);
router.patch('/machines/:id/status', adminController.updateMachineStatus);
router.get('/machines', adminController.getAllMachines);

module.exports = router;