const db = require('../../database/db');

// Shared query for retrieving work notes
const baseQuery = `
    SELECT
        wn.id,
        wn.request_id,
        wn.author_id,
        u.name AS author_name,
        wn.note,
        wn.created_at
    FROM work_notes wn
    INNER JOIN users u
        ON wn.author_id = u.id
`;

// Retrieve all work notes for a request
function findByRequest(requestId) {

    return db.prepare(`
        ${baseQuery}
        WHERE wn.request_id = ?
        ORDER BY wn.created_at DESC, wn.id DESC
    `).all(requestId);
}

// Retrieve an individual work note
function findById(id) {

    return db.prepare(`
        ${baseQuery}
        WHERE wn.id = ?
    `).get(id);
}

// Create a work note and update the request timestamp
const create = db.transaction((workNote) => {

    const result = db.prepare(`
        INSERT INTO work_notes (
            request_id,
            author_id,
            note
        )
        VALUES (?, ?, ?)
    `).run(
        workNote.requestId,
        workNote.authorId,
        workNote.note
    );

    // Record that the ticket has received attention
    db.prepare(`
        UPDATE requests
        SET updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
    `).run(workNote.requestId);

    return findById(result.lastInsertRowid);
});

module.exports = {
    findByRequest,
    create
};