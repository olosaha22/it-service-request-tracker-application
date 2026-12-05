const authService = require('../services/authService');
const userRepository = require('../repositories/userRepository');

// Authenticate a user and establish a session
async function login(req, res, next) {

    try {
        const { email, password } = req.body || {};

        // Validate required input
        if (
            typeof email !== 'string' ||
            typeof password !== 'string' ||
            !email.trim() ||
            !password.trim()
        ) {
            return res.status(400).json({
                error: 'Email and password are required.'
            });
        }

        // Authenticate the supplied credentials
        const user = await authService.authenticate(
            email.trim(),
            password
        );

        if (!user) {
            return res.status(401).json({
                error: 'Invalid email or password.'
            });
        }

        // Regenerate the session to prevent session fixation
        req.session.regenerate((err) => {

            if (err) {
                return next(err);
            }

            // Store authenticated user information
            req.session.userId = user.id;

            req.session.save((err) => {

                if (err) {
                    return next(err);
                }

                return res.status(200).json({
                    message: 'Login successful.',
                    user: user
                });
            });
        });

    } catch (err) {
        next(err);
    }
}

// Destroy the current session
function logout(req, res, next) {

    req.session.destroy((err) => {

        if (err) {
            return next(err);
        }

        res.clearCookie('campus.sid');

        return res.status(200).json({
            message: 'Logout successful.'
        });
    });
}

// Retrieve the currently authenticated user
function getCurrentUser(req, res) {

    return res.status(200).json({
        user: req.user
    });
}

module.exports = {
    login,
    logout,
    getCurrentUser
};