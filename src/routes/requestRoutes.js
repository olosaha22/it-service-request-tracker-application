const express = require('express');

const requestController = require('../controllers/requestController');
const pinController = require('../controllers/pinController');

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

// Retrieve personal pins - Agents only
router.get(
    '/pins',
    requireRole('Agent'),
    pinController.getPins
);

// Retrieve an individual request
router.get(
    '/:id',
    requestController.getRequest
);

// Create a request - Requesters only
router.post(
    '/',
    requireRole('Requester'),
    requestController.createRequest
);

// Agent self-assignment
router.patch(
    '/:id/assign',
    requireRole('Agent'),
    requestController.assignRequest
);

// Change request state
router.patch(
    '/:id/state',
    requestController.changeState
);

// Retrieve request history
router.get(
    '/:id/history',
    requestController.getHistory
);

// Pin a request - Agents only
router.put(
    '/:id/pin',
    requireRole('Agent'),
    pinController.pinRequest
);

// Unpin a request - Agents only
router.delete(
    '/:id/pin',
    requireRole('Agent'),
    pinController.unpinRequest
);

module.exports = router;