
const { neon } = require('@neondatabase/serverless');

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is not configured.');
}

const sql = neon(process.env.DATABASE_URL);

async function initializeDatabase() {
  await sql`
    CREATE TABLE IF NOT EXISTS mechanics (
      id BIGSERIAL PRIMARY KEY,
      mechanicName TEXT NOT NULL,
      garageName TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      latitude DOUBLE PRECISION NOT NULL,
      longitude DOUBLE PRECISION NOT NULL,
      services TEXT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      vehicleTypes TEXT DEFAULT ''
    )
  `;

  console.log('GarageFinder PostgreSQL database is ready!');
}

module.exports = { sql, initializeDatabase };
