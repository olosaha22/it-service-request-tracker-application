const db = require('../../database/db');

// Retrieve a user by email for authentication
function findByEmail(email) {
    return db.prepare(`
        SELECT
            id,
            name,
            email,
            password_hash,
            role
        FROM users
        WHERE email = ?
    `).get(email);
}

// Retrieve user information without the password hash
function findById(id) {
    return db.prepare(`
        SELECT
            id,
            name,
            email,
            role
        FROM users
        WHERE id = ?
    `).get(id);
}

module.exports = {
    findByEmail,
    findById
};