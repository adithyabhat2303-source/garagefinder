const Database = require('better-sqlite3');

const db = new Database('garagefinder.db');

// Create a table for registered mechanics
db.prepare(`
  CREATE TABLE IF NOT EXISTS mechanics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    mechanicName TEXT NOT NULL,
    garageName TEXT NOT NULL,
    phone TEXT NOT NULL,
    address TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    services TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`).run();

console.log('GarageFinder database is ready!');

module.exports = db;
