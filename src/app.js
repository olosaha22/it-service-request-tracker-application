const express = require('express');
const session = require('express-session');
const authRoutes = require('./routes/authRoutes');
const requestRoutes = require('./routes/requestRoutes');
const AppError = require('./utils/AppError');
const path = require('node:path');

const app = express();

const isProduction =
    process.env.NODE_ENV === 'production';

app.disable('x-powered-by');

if (isProduction) {
    app.set('trust proxy', 'loopback');
}

// Parse incoming JSON request bodies
app.use(express.json());

// Verify that the session secret is configured
if (!process.env.SESSION_SECRET) {
    throw new Error('SESSION_SECRET is not configured.');
}

// Configure session management
app.use(session({
    name: 'campus.sid',
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: isProduction,
        sameSite: 'lax',
        maxAge: 60 * 60 * 1000
    }
}));

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        message: 'Campus IT Service Request Tracker API is running.'
    });
});

// Prevent cross-origin API write operations
if (isProduction) {

    const publicOrigin = process.env.PUBLIC_ORIGIN;

    if (!publicOrigin) {

        throw new Error(
            'PUBLIC_ORIGIN is not configured.'
        );
    }

    app.use('/api', (req, res, next) => {

        const safeMethods = [
            'GET',
            'HEAD',
            'OPTIONS'
        ];

        if (safeMethods.includes(req.method)) {
            return next();
        }

        const origin = req.get('Origin');

        if (origin !== publicOrigin) {

            return res.status(403).json({

                error: 'Request origin is not permitted.'
            });
        }

        next();
    });

    // Prevent caching of API responses
    app.use('/api', (req, res, next) => {

        res.set('Cache-Control', 'no-store');

        next();
    });
}

// Register authentication API routes
app.use('/api/auth', authRoutes);
app.use('/api/requests', requestRoutes);

// Serve static front-end files
app.use(express.static(
    path.join(__dirname, '../public')
));

// Handle unknown API endpoints
app.use('/api', (req, res) => {
    res.status(404).json({
        error: 'API endpoint not found.'
    });
});

// Centralized error handling
// Centralized error handling
app.use((err, req, res, next) => {

    if (res.headersSent) {
        return next(err);
    }

    // Handle expected application errors
    if (err instanceof AppError) {
        return res.status(err.statusCode).json({
            error: err.message
        });
    }

    // Handle malformed JSON
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({
            error: 'Invalid JSON request body.'
        });
    }

    // Handle oversized request bodies
    if (err.type === 'entity.too.large') {
        return res.status(413).json({
            error: 'Request body is too large.'
        });
    }

    // Log unexpected errors on the server
    console.error(err);

    return res.status(500).json({
        error: 'An unexpected server error occurred.'
    });
});

module.exports = app;