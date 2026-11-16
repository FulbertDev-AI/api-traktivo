const express = require('express');
const router = express.Router();
const requestController = require('../controllers/request.controller');
const { protect, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { createRequestSchema } = require('../validations/request.validation');

router.post('/', protect, authorize('FARMER'), validate(createRequestSchema), requestController.createRequest);
router.get('/my-requests', protect, authorize('FARMER'), requestController.getMyRequests);
router.get('/available-for-owner', protect, authorize('OWNER'), requestController.getRequestsForOwner);

module.exports = router;