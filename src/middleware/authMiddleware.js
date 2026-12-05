const userRepository = require('../repositories/userRepository');

// Verify that the user is authenticated
function requireAuth(req, res, next) {

    if (!req.session || !req.session.userId) {
        return res.status(401).json({
            error: 'Authentication required.'
        });
    }

    // Retrieve the authenticated user
    const user = userRepository.findById(
        req.session.userId
    );

    if (!user) {
        return res.status(401).json({
            error: 'Invalid session.'
        });
    }

    // Make authenticated user information available
    req.user = user;

    next();
}

// Verify that the user has the required role
function requireRole(...allowedRoles) {

    return function (req, res, next) {

        if (!req.user) {
            return res.status(401).json({
                error: 'Authentication required.'
            });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                error: 'You do not have permission to perform this action.'
            });
        }

        next();
    };
}

module.exports = {
    requireAuth,
    requireRole
};