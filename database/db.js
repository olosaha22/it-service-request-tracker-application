const Database = require('better-sqlite3');
const fs = require('node:fs');
const path = require('node:path');

// Determine the database and schema file locations
const dbPath = process.env.DB_PATH || path.join(__dirname, 'campus.db');
const schemaPath = path.join(__dirname, 'schema.sql');

// Open or create the database
const db = new Database(dbPath);

// Enforce foreign key constraints
db.pragma('foreign_keys = ON');

// Read and execute the SQL schema
const schema = fs.readFileSync(schemaPath, 'utf8');
db.exec(schema);

// Export the connection for other modules
module.exports = db;