const express = require('express');
const router = express.Router();
const disputeController = require('../controllers/dispute.controller');
const { protect, authorize } = require('../middlewares/auth');

router.post('/', protect, disputeController.createDispute);
router.patch('/:id', protect, authorize('ADMIN'), disputeController.updateDispute);

module.exports = router;