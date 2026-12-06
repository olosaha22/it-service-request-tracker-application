const crypto = require('node:crypto');

// Configure a separate application environment for automation.
// These settings must be applied before importing the database.
process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';
process.env.SESSION_SECRET = crypto.randomBytes(32).toString('hex');

const db = require('../database/db');
const bcrypt = require('bcryptjs');
const app = require('../src/app');

// Seed fictional users into the temporary test database.
const passwordHash = bcrypt.hashSync('Test123!', 10);

const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, role)
    VALUES (?, ?, ?, ?)
`);

insertUser.run(
    'Test Requester One',
    'requester1@example.com',
    passwordHash,
    'Requester'
);

insertUser.run(
    'Test Requester Two',
    'requester2@example.com',
    passwordHash,
    'Requester'
);

insertUser.run(
    'Test Agent',
    'agent1@example.com',
    passwordHash,
    'Agent'
);

// Start the isolated application on a dedicated test port.
app.listen(3001, '127.0.0.1', () => {
    console.log('HelpMe test server running on port 3001');
});