const db = require('../../database/db');
const pinRepository = require('./pinRepository');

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

// Assign a request to an agent
function assignAgent(requestId, agentId) {

    db.prepare(`
        UPDATE requests
        SET agent_id = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
    `).run(agentId, requestId);

    return findById(requestId);
}

// Update request state and record its history atomically
const updateState = db.transaction((change) => {

    db.prepare(`
        UPDATE requests
        SET state = ?,
            agent_id = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
    `).run(
        change.newState,
        change.agentId,
        change.requestId
    );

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
        change.requestId,
        change.changedBy,
        change.previousState,
        change.newState,
        change.note
    );

    // Remove all personal pins when a request is closed
    if (change.newState === 'Closed') {

        pinRepository.removeAllByRequest(
            change.requestId
        );
    }

    return findById(change.requestId);
});

// Retrieve the complete history of a request
function findHistory(requestId) {

    return db.prepare(`
        SELECT
            h.id,
            h.request_id,
            h.changed_by,
            u.name AS changed_by_name,
            u.role AS changed_by_role,
            h.previous_state,
            h.new_state,
            h.note,
            h.changed_at
        FROM request_history h
        INNER JOIN users u
            ON h.changed_by = u.id
        WHERE h.request_id = ?
        ORDER BY h.changed_at ASC, h.id ASC
    `).all(requestId);
}

module.exports = {
    findByRequester,
    findAll,
    findById,
    create,
    assignAgent,
    updateState,
    findHistory
};