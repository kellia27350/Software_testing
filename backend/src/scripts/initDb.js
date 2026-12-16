require('dotenv').config();
const pool = require('../db');
const { runSchema } = require('./sqlUtils');

const DEFAULT_CATEGORIES = ['Electronics', 'Books', 'Keys', 'Student IDs', 'Bags'];

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set. Copy backend/.env.example to backend/.env and add your Neon connection string.');
    process.exit(1);
  }
  await runSchema(pool);
  for (const name of DEFAULT_CATEGORIES) {
    await pool.query('INSERT INTO categories (name) VALUES ($1) ON CONFLICT (name) DO NOTHING', [name]);
  }
  console.log('Database tables are ready and default categories were added.');
}

main()
  .catch((error) => {
    console.error('Database setup failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
