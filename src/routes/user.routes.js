const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const { protect } = require('../middlewares/auth');
const upload = require('../middlewares/upload');

router.patch('/profile', protect, userController.updateProfile);
router.post('/verification-docs', protect, upload.array('docs', 3), userController.uploadVerificationDocs);

module.exports = router;
