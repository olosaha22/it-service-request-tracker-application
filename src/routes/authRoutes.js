const express = require('express');
const authController = require('../controllers/authController');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

// Public endpoint
router.post('/login', authController.login);

// Protected endpoints
router.post('/logout', requireAuth, authController.logout);

router.get('/me', requireAuth, authController.getCurrentUser);

module.exports = router;