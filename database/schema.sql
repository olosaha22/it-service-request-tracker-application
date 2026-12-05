-- Enable foreign key enforcement for this connection
PRAGMA foreign_keys = ON;

-- SQL Query that creates a User table for user information
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL
        CHECK (length(trim(name)) > 0),
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL
        CHECK (role IN ('Requester', 'Agent'))
);

-- SQL Query to create Request table for ticket information storage
CREATE TABLE IF NOT EXISTS requests (
    id INTEGER PRIMARY KEY,

    request_number TEXT NOT NULL UNIQUE,

    title TEXT NOT NULL
        CHECK (length(trim(title)) BETWEEN 1 AND 200),

    description TEXT NOT NULL
        CHECK (length(trim(description)) BETWEEN 1 AND 5000),

    category TEXT NOT NULL
        CHECK (category IN (
            'Hardware',
            'Software',
            'Account & Access',
            'Network',
            'Other'
        )),

    priority TEXT NOT NULL
        CHECK (priority IN (
            'Low',
            'Medium',
            'High'
        )),

    state TEXT NOT NULL DEFAULT 'New'
        CHECK (state IN (
            'New',
            'In Progress',
            'On Hold',
            'Resolved',
            'Closed'
        )),

    requester_id INTEGER NOT NULL,
    agent_id INTEGER,

    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (requester_id) REFERENCES users(id),
    FOREIGN KEY (agent_id) REFERENCES users(id)
);

-- Records the lifecycle history of each request
CREATE TABLE IF NOT EXISTS request_history (
    id INTEGER PRIMARY KEY,

    request_id INTEGER NOT NULL,
    changed_by INTEGER NOT NULL,

    previous_state TEXT
        CHECK (previous_state IN (
            'New',
            'In Progress',
            'On Hold',
            'Resolved',
            'Closed'
        )),

    new_state TEXT NOT NULL
        CHECK (new_state IN (
            'New',
            'In Progress',
            'On Hold',
            'Resolved',
            'Closed'
        )),

    note TEXT,

    changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (request_id) REFERENCES requests(id),
    FOREIGN KEY (changed_by) REFERENCES users(id)
);

-- Indexes supporting common application queries
CREATE INDEX IF NOT EXISTS idx_requests_requester
ON requests(requester_id);

CREATE INDEX IF NOT EXISTS idx_requests_agent
ON requests(agent_id);

CREATE INDEX IF NOT EXISTS idx_requests_state
ON requests(state);

CREATE INDEX IF NOT EXISTS idx_history_request
ON request_history(request_id);

-- Stores personal pinned requests for IT agents
CREATE TABLE IF NOT EXISTS pinned_requests (

    user_id INTEGER NOT NULL,

    request_id INTEGER NOT NULL,

    pinned_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (user_id, request_id),

    FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    FOREIGN KEY (request_id)
        REFERENCES requests(id)
        ON DELETE CASCADE
);

-- Supports efficient removal of pins when a request is closed
CREATE INDEX IF NOT EXISTS idx_pinned_requests_request
ON pinned_requests(request_id);

-- Internal work notes authored by IT agents
CREATE TABLE IF NOT EXISTS work_notes (

    id INTEGER PRIMARY KEY,

    request_id INTEGER NOT NULL,

    author_id INTEGER NOT NULL,

    note TEXT NOT NULL CHECK (
        length(trim(note)) BETWEEN 1 AND 5000
    ),

    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (request_id)
        REFERENCES requests(id),

    FOREIGN KEY (author_id)
        REFERENCES users(id)
);

-- Supports efficient retrieval of request work notes
CREATE INDEX IF NOT EXISTS idx_work_notes_request
ON work_notes(request_id);