const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const { protect } = require('../middlewares/auth');
const upload = require('../middlewares/upload');
const { verificationUpload } = upload;

router.patch('/profile', protect, userController.updateProfile);
router.get('/verification-docs/:filename', protect, userController.getVerificationDoc);
router.post('/verification-docs', protect, verificationUpload.array('docs', 3), userController.uploadVerificationDocs);

module.exports = router;
