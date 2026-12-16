require('dotenv').config();
const { Pool } = require('pg');

const connectionString = process.env.DATABASE_URL;
const useSsl = Boolean(connectionString) && !/localhost|127\.0\.0\.1/.test(connectionString);

if (!connectionString && process.env.NODE_ENV !== 'test') {
  console.warn('DATABASE_URL is not set. Copy backend/.env.example to backend/.env and add your Neon connection string.');
}

const pool = new Pool({
  connectionString,
  ssl: useSsl ? { rejectUnauthorized: false } : undefined,
});

module.exports = pool;
