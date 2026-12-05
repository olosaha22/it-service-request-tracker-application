const db = require('../../database/db');

// Retrieve all pins belonging to an agent
function findByUser(userId) {

    return db.prepare(`
        SELECT request_id, pinned_at
        FROM pinned_requests
        WHERE user_id = ?
        ORDER BY pinned_at DESC, request_id DESC
    `).all(userId);
}

// Pin a request
function pinRequest(userId, requestId) {

    return db.prepare(`
        INSERT INTO pinned_requests (
            user_id,
            request_id
        )
        VALUES (?, ?)
        ON CONFLICT(user_id, request_id)
        DO NOTHING
    `).run(userId, requestId);
}

// Remove an individual agent's pin
function unpinRequest(userId, requestId) {

    return db.prepare(`
        DELETE FROM pinned_requests
        WHERE user_id = ?
        AND request_id = ?
    `).run(userId, requestId);
}

// Remove all pins associated with a request
function removeAllByRequest(requestId) {

    return db.prepare(`
        DELETE FROM pinned_requests
        WHERE request_id = ?
    `).run(requestId);
}

module.exports = {
    findByUser,
    pinRequest,
    unpinRequest,
    removeAllByRequest
};