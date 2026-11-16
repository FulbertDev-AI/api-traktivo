const express = require('express');
const router = express.Router();
const orderController = require('../controllers/order.controller');
const { protect } = require('../middlewares/auth');

router.get('/my-orders', protect, orderController.getMyOrders);
router.post('/:id/declare-payment', protect, orderController.declarePayment);

module.exports = router;