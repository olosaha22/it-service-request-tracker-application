const db = require('../../database/db');

// Base query for retrieving requests and associated users
const baseQuery = `
    SELECT
        r.id,
        r.request_number,
        r.title,
        r.description,
        r.category,
        r.priority,
        r.state,
        r.requester_id,
        requester.name AS requester_name,
        r.agent_id,
        agent.name AS agent_name,
        r.created_at,
        r.updated_at
    FROM requests r
    INNER JOIN users requester
        ON r.requester_id = requester.id
    LEFT JOIN users agent
        ON r.agent_id = agent.id
`;

// Retrieve all requests belonging to a requester
function findByRequester(requesterId) {
    return db.prepare(`
        ${baseQuery}
        WHERE r.requester_id = ?
        ORDER BY r.created_at DESC, r.id DESC
    `).all(requesterId);
}

// Retrieve all requests, optionally filtered by state
function findAll(state) {

    if (state) {
        return db.prepare(`
            ${baseQuery}
            WHERE r.state = ?
            ORDER BY r.created_at DESC, r.id DESC
        `).all(state);
    }

    return db.prepare(`
        ${baseQuery}
        ORDER BY r.created_at DESC, r.id DESC
    `).all();
}

// Retrieve an individual request
function findById(id) {
    return db.prepare(`
        ${baseQuery}
        WHERE r.id = ?
    `).get(id);
}

// Generate the next sequential request number
function generateRequestNumber() {

    const result = db.prepare(`
        SELECT COALESCE(MAX(id), 0) + 1 AS nextId
        FROM requests
    `).get();

    return `REQ-${String(result.nextId).padStart(4, '0')}`;
}

// Insert a request and record its initial history
const create = db.transaction((request) => {

    const requestNumber = generateRequestNumber();

    const result = db.prepare(`
        INSERT INTO requests (
            request_number,
            title,
            description,
            category,
            priority,
            requester_id
        )
        VALUES (?, ?, ?, ?, ?, ?)
    `).run(
        requestNumber,
        request.title,
        request.description,
        request.category,
        request.priority,
        request.requesterId
    );

    const requestId = result.lastInsertRowid;

    // Record initial creation in the history table
    db.prepare(`
        INSERT INTO request_history (
            request_id,
            changed_by,
            previous_state,
            new_state,
            note
        )
        VALUES (?, ?, ?, ?, ?)
    `).run(
        requestId,
        request.requesterId,
        null,
        'New',
        'Request submitted.'
    );

    return findById(requestId);
});

module.exports = {
    findByRequester,
    findAll,
    findById,
    create
};