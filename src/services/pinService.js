const pinRepository = require('../repositories/pinRepository');
const requestRepository = require('../repositories/requestRepository');
const AppError = require('../utils/AppError');

// Verify agent permissions
function requireAgent(user) {

    if (user.role !== 'Agent') {
        throw new AppError(
            'Only agents can manage pinned requests.',
            403
        );
    }
}

// Validate and retrieve a request
function getRequest(id) {

    if (!Number.isSafeInteger(id) || id <= 0) {

        throw new AppError(
            'Invalid request ID.',
            400
        );
    }

    const request = requestRepository.findById(id);

    if (!request) {

        throw new AppError(
            'Request not found.',
            404
        );
    }

    return request;
}

// Retrieve the authenticated agent's pins
function getPins(user) {

    requireAgent(user);

    return pinRepository.findByUser(user.id);
}

// Pin a request for the authenticated agent
function pinRequest(user, id) {

    requireAgent(user);

    const request = getRequest(id);

    if (request.state === 'Closed') {

        throw new AppError(
            'Closed requests cannot be pinned.',
            400
        );
    }

    pinRepository.pinRequest(
        user.id,
        request.id
    );

    return {
        request_id: request.id,
        pinned: true
    };
}

// Remove a personal pin
function unpinRequest(user, id) {

    requireAgent(user);

    const request = getRequest(id);

    pinRepository.unpinRequest(
        user.id,
        request.id
    );

    return {
        request_id: request.id,
        pinned: false
    };
}

module.exports = {
    getPins,
    pinRequest,
    unpinRequest
};