const pinService = require('../services/pinService');

// Retrieve personal pins
function getPins(req, res, next) {

    try {

        const pins = pinService.getPins(
            req.user
        );

        return res.status(200).json({
            pins: pins
        });

    } catch (err) {

        next(err);
    }
}

// Pin a request
function pinRequest(req, res, next) {

    try {

        const result = pinService.pinRequest(
            req.user,
            Number(req.params.id)
        );

        return res.status(200).json({
            message: 'Request pinned successfully.',
            ...result
        });

    } catch (err) {

        next(err);
    }
}

// Unpin a request
function unpinRequest(req, res, next) {

    try {

        const result = pinService.unpinRequest(
            req.user,
            Number(req.params.id)
        );

        return res.status(200).json({
            message: 'Request unpinned successfully.',
            ...result
        });

    } catch (err) {

        next(err);
    }
}

module.exports = {
    getPins,
    pinRequest,
    unpinRequest
};