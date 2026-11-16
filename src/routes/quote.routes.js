const express = require('express');
const router = express.Router();
const quoteController = require('../controllers/quote.controller');
const { protect, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { createQuoteSchema } = require('../validations/quote.validation');

router.post('/', protect, authorize('OWNER'), validate(createQuoteSchema), quoteController.createQuote);
router.patch('/:id/accept', protect, authorize('FARMER'), quoteController.acceptQuote);
router.patch('/:id/reject', protect, authorize('FARMER'), quoteController.rejectQuote);

module.exports = router;