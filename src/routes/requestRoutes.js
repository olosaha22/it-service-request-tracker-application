const express = require('express');
const requestController = require('../controllers/requestController');

const {
    requireAuth,
    requireRole
} = require('../middleware/authMiddleware');

const router = express.Router();

// All request endpoints require authentication
router.use(requireAuth);

// List requests
router.get(
    '/',
    requestController.listRequests
);

// Retrieve an individual request
router.get(
    '/:id',
    requestController.getRequest
);

// Create a new request - Requesters only
router.post(
    '/',
    requireRole('Requester'),
    requestController.createRequest
);

module.exports = router;