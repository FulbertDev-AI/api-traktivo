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
router.get('/orders', adminController.getAllOrders);
router.get('/disputes', adminController.getAllDisputes);
router.patch('/disputes/:id/status', adminController.updateDisputeStatus);
router.get('/requests', adminController.getAllRequests);
router.get('/payments', adminController.getAllPayments);
router.patch('/payments/:id/status', adminController.updatePaymentStatus);
router.get('/export', adminController.exportData);

module.exports = router;