const express = require('express');
const session = require('express-session');
const authRoutes = require('./routes/authRoutes');

const app = express();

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
        secure: false,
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

// Register authentication API routes
app.use('/api/auth', authRoutes);

// Handle unknown API endpoints
app.use('/api', (req, res) => {
    res.status(404).json({
        error: 'API endpoint not found.'
    });
});

// Centralized error handling
app.use((err, req, res, next) => {

    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({
            error: 'Invalid JSON request body.'
        });
    }

    console.error(err);

    return res.status(500).json({
        error: 'An unexpected server error occurred.'
    });
});

module.exports = app;