const db = require('./db');
const bcrypt = require('bcryptjs');

// Fictional accounts for demonstration purposes only
const demoUsers = [
    {
        name: 'Demo Requester One',
        email: 'requester1@example.com',
        password: 'Test123!',
        role: 'Requester'
    },
    {
        name: 'Demo Requester Two',
        email: 'requester2@example.com',
        password: 'Test123!',
        role: 'Requester'
    },
    {
        name: 'Demo Agent',
        email: 'agent1@example.com',
        password: 'Test123!',
        role: 'Agent'
    }
];

// Prepare a parameterized SQL statement
const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, role)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(email) DO NOTHING
`);

// Populate the users table
for (const user of demoUsers) {
    const passwordHash = bcrypt.hashSync(user.password, 10);

    const result = insertUser.run(
        user.name,
        user.email,
        passwordHash,
        user.role
    );

    if (result.changes > 0) {
        console.log(`Created user: ${user.email}`);
    } else {
        console.log(`User already exists: ${user.email}`);
    }
}

console.log('Demo user seeding complete.');

// Fictional service requests for demonstration
const demoRequests = [
    {
        number: 'REQ-0001',
        title: 'Laptop cannot connect to Wi-Fi',
        description: 'My laptop cannot connect to the campus wireless network.',
        category: 'Network',
        priority: 'High',
        state: 'New',
        requester: 1,
        agent: null
    },
    {
        number: 'REQ-0002',
        title: 'Access to shared drive',
        description: 'I require access to a departmental shared drive.',
        category: 'Account & Access',
        priority: 'Medium',
        state: 'New',
        requester: 2,
        agent: null
    },
    {
        number: 'REQ-0003',
        title: 'Install required software',
        description: 'I need spreadsheet software installed on my computer.',
        category: 'Software',
        priority: 'Low',
        state: 'In Progress',
        requester: 1,
        agent: 3
    },
    {
        number: 'REQ-0004',
        title: 'Replace damaged monitor',
        description: 'My monitor displays intermittent horizontal lines.',
        category: 'Hardware',
        priority: 'Medium',
        state: 'On Hold',
        requester: 2,
        agent: 3
    },
    {
        number: 'REQ-0005',
        title: 'VPN connection issue',
        description: 'Unable to establish a remote VPN connection.',
        category: 'Network',
        priority: 'High',
        state: 'Resolved',
        requester: 1,
        agent: 3
    },
    {
        number: 'REQ-0006',
        title: 'Password reset assistance',
        description: 'Unable to sign in to my fictional campus account.',
        category: 'Account & Access',
        priority: 'Low',
        state: 'Closed',
        requester: 2,
        agent: 3
    }
];

const insertRequest = db.prepare(`
    INSERT INTO requests (
        request_number,
        title,
        description,
        category,
        priority,
        state,
        requester_id,
        agent_id
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(request_number) DO NOTHING
`);

const insertHistory = db.prepare(`
    INSERT INTO request_history (
        request_id,
        changed_by,
        previous_state,
        new_state,
        note
    )
    VALUES (?, ?, ?, ?, ?)
`);

// Seed requests and their corresponding histories
const seedRequests = db.transaction(() => {

    for (const request of demoRequests) {

        const result = insertRequest.run(
            request.number,
            request.title,
            request.description,
            request.category,
            request.priority,
            request.state,
            request.requester,
            request.agent
        );

        // Skip requests that already exist
        if (result.changes === 0) {
            continue;
        }

        const requestId = result.lastInsertRowid;

        // Initial request creation
        insertHistory.run(
            requestId,
            request.requester,
            null,
            'New',
            'Request submitted.'
        );

        // Record assignment and start of work
        if (request.state !== 'New') {
            insertHistory.run(
                requestId,
                request.agent,
                'New',
                'In Progress',
                'Agent started working on the request.'
            );
        }

        // Record hold reason
        if (request.state === 'On Hold') {
            insertHistory.run(
                requestId,
                request.agent,
                'In Progress',
                'On Hold',
                'Awaiting replacement equipment.'
            );
        }

        // Record resolution
        if (['Resolved', 'Closed'].includes(request.state)) {
            insertHistory.run(
                requestId,
                request.agent,
                'In Progress',
                'Resolved',
                'Issue resolved successfully.'
            );
        }

        // Record requester confirmation
        if (request.state === 'Closed') {
            insertHistory.run(
                requestId,
                request.requester,
                'Resolved',
                'Closed',
                'Requester confirmed the issue is fixed.'
            );
        }

        console.log(`Created request: ${request.number}`);
    }
});

seedRequests();

console.log('Demo request seeding complete.');

db.close();

