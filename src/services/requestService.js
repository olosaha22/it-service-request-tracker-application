const requestRepository = require('../repositories/requestRepository');
const AppError = require('../utils/AppError');

// Supported application values
const CATEGORIES = [
    'Hardware',
    'Software',
    'Account & Access',
    'Network',
    'Other'
];

const PRIORITIES = [
    'Low',
    'Medium',
    'High'
];

const STATES = [
    'New',
    'In Progress',
    'On Hold',
    'Resolved',
    'Closed'
];

// Retrieve requests based on the authenticated user's role
function listRequests(user, state) {

    if (user.role === 'Requester') {

        if (state !== undefined) {
            throw new AppError(
                'State filtering is only available to agents.',
                403
            );
        }

        return requestRepository.findByRequester(user.id);
    }

    if (user.role === 'Agent') {

        if (state !== undefined && !STATES.includes(state)) {
            throw new AppError('Invalid request state.', 400);
        }

        return requestRepository.findAll(state);
    }

    throw new AppError('Access denied.', 403);
}

// Retrieve and authorize access to an individual request
function getRequest(user, id) {

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new AppError('Invalid request ID.', 400);
    }

    const request = requestRepository.findById(id);

    if (!request) {
        throw new AppError('Request not found.', 404);
    }

    // Agents can view all requests
    if (user.role === 'Agent') {
        return request;
    }

    // Requesters can only view their own requests
    if (
        user.role === 'Requester' &&
        request.requester_id === user.id
    ) {
        return request;
    }

    throw new AppError(
        'You do not have permission to view this request.',
        403
    );
}

// Validate and create a new request
function createRequest(user, data) {

    if (user.role !== 'Requester') {
        throw new AppError(
            'Only requesters can create service requests.',
            403
        );
    }

    const {
        title,
        description,
        category,
        priority
    } = data || {};

    // Validate title
    if (
        typeof title !== 'string' ||
        !title.trim() ||
        title.trim().length > 200
    ) {
        throw new AppError(
            'Title is required and must not exceed 200 characters.',
            400
        );
    }

    // Validate description
    if (
        typeof description !== 'string' ||
        !description.trim() ||
        description.trim().length > 5000
    ) {
        throw new AppError(
            'Description is required and must not exceed 5000 characters.',
            400
        );
    }

    // Validate category
    if (!CATEGORIES.includes(category)) {
        throw new AppError('Invalid request category.', 400);
    }

    // Validate priority
    if (!PRIORITIES.includes(priority)) {
        throw new AppError('Invalid request priority.', 400);
    }

    return requestRepository.create({
        title: title.trim(),
        description: description.trim(),
        category: category,
        priority: priority,
        requesterId: user.id
    });
}

module.exports = {
    listRequests,
    getRequest,
    createRequest
};