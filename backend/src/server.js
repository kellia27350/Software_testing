require('dotenv').config();
const app = require('./app');
const pool = require('./db');

const PORT = Number(process.env.PORT) || 4000;

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('Database connection successful.');
  } catch (error) {
    console.error('Database connection failed. Check DATABASE_URL in backend/.env.');
    console.error(error.message);
  }

  app.listen(PORT, () => {
    console.log(`Campus Lost and Found API is running on http://localhost:${PORT}`);
  });
}

start();
