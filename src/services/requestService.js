const requestRepository = require('../repositories/requestRepository');
const AppError = require('../utils/AppError');
const lifecycleService = require('./lifecycleService');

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

// Allow an agent to assign a request to themselves
function assignRequest(user, id) {

    if (user.role !== 'Agent') {
        throw new AppError(
            'Only agents can assign requests.',
            403
        );
    }

    const request = getRequest(user, id);

    if (request.state === 'Closed') {
        throw new AppError(
            'Closed requests cannot be modified.',
            400
        );
    }

    // Prevent agents from taking another agent's request
    if (
        request.agent_id !== null &&
        request.agent_id !== user.id
    ) {
        throw new AppError(
            'This request is already assigned to another agent.',
            403
        );
    }

    // Already assigned to the current agent
    if (request.agent_id === user.id) {
        return request;
    }

    return requestRepository.assignAgent(
        request.id,
        user.id
    );
}

// Validate and perform a request state transition
function changeState(user, id, data) {

    // Retrieve request and enforce ownership
    const request = getRequest(user, id);

    // Validate the proposed lifecycle transition
    const transition = lifecycleService.validateTransition(
        request,
        user,
        data
    );

    let agentId = request.agent_id;

    // Automatically assign a New request when work begins
    if (
        request.state === 'New' &&
        transition.newState === 'In Progress' &&
        agentId === null
    ) {
        agentId = user.id;
    }

    // Perform the state update and record its history
    return requestRepository.updateState({
        requestId: request.id,
        changedBy: user.id,
        previousState: request.state,
        newState: transition.newState,
        agentId: agentId,
        note: transition.note
    });
}

// Retrieve history after verifying request access
function getHistory(user, id) {

    const request = getRequest(user, id);

    return requestRepository.findHistory(request.id);
}

module.exports = {
    listRequests,
    getRequest,
    createRequest,
    assignRequest,
    changeState,
    getHistory
};