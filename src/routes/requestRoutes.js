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

// Assign a request to the authenticated agent
router.patch(
    '/:id/assign',
    requireRole('Agent'),
    requestController.assignRequest
);

// Change request lifecycle state
router.patch(
    '/:id/state',
    requestController.changeState
);

// Retrieve request history
router.get(
    '/:id/history',
    requestController.getHistory
);

module.exports = router;