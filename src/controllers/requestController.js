const requestService = require('../services/requestService');

// Retrieve a list of requests
function listRequests(req, res, next) {

    try {
        const requests = requestService.listRequests(
            req.user,
            req.query.state
        );

        return res.status(200).json({
            requests: requests
        });

    } catch (err) {
        next(err);
    }
}

// Retrieve an individual request
function getRequest(req, res, next) {

    try {
        const request = requestService.getRequest(
            req.user,
            Number(req.params.id)
        );

        return res.status(200).json({
            request: request
        });

    } catch (err) {
        next(err);
    }
}

// Create a new service request
function createRequest(req, res, next) {

    try {
        const request = requestService.createRequest(
            req.user,
            req.body
        );

        return res
            .status(201)
            .location(`/api/requests/${request.id}`)
            .json({
                message: 'Service request created successfully.',
                request: request
            });

    } catch (err) {
        next(err);
    }
}

// Assign a request to the authenticated agent
function assignRequest(req, res, next) {

    try {
        const request = requestService.assignRequest(
            req.user,
            Number(req.params.id)
        );

        return res.status(200).json({
            message: 'Request assigned successfully.',
            request: request
        });

    } catch (err) {
        next(err);
    }
}

// Change the state of a request
function changeState(req, res, next) {

    try {
        const request = requestService.changeState(
            req.user,
            Number(req.params.id),
            req.body
        );

        return res.status(200).json({
            message: 'Request state updated successfully.',
            request: request
        });

    } catch (err) {
        next(err);
    }
}

// Retrieve request history
function getHistory(req, res, next) {

    try {
        const history = requestService.getHistory(
            req.user,
            Number(req.params.id)
        );

        return res.status(200).json({
            history: history
        });

    } catch (err) {
        next(err);
    }
}

module.exports = {
    listRequests,
    getRequest,
    createRequest,
    assignRequest,
    changeState,
    getHistory
};