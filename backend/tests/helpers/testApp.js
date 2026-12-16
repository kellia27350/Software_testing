const request = require('supertest');
const app = require('../../src/app');
const pool = require('../../src/db');
const { runSchema } = require('../../src/scripts/sqlUtils');

const DEFAULT_PASSWORD = 'Pass@2026';
const CATEGORIES = ['Electronics', 'Books', 'Keys', 'Student IDs', 'Bags'];

// Creates the schema once per test file, then clears all rows and adds the
// reference categories (Section 7 of the plan).
let schemaReady = false;

async function resetDatabase() {
  if (!schemaReady) {
    await runSchema(pool);
    schemaReady = true;
  }
  await pool.query('DELETE FROM claims');
  await pool.query('DELETE FROM items');
  await pool.query('DELETE FROM categories');
  await pool.query('DELETE FROM users');
  for (const name of CATEGORIES) {
    await pool.query('INSERT INTO categories (name) VALUES ($1)', [name]);
  }
}

async function getCategoryId(name) {
  const { rows } = await pool.query('SELECT id FROM categories WHERE name = $1', [name]);
  return rows[0].id;
}

async function registerUser({ name, studentId, email, password = DEFAULT_PASSWORD, role = 'STUDENT' }) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name, studentId, email, password });
  if (res.status !== 201) {
    throw new Error(`Test registration failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  if (role === 'ADMIN') {
    await pool.query("UPDATE users SET role = 'ADMIN' WHERE id = $1", [res.body.user.id]);
  }
  return { user: { ...res.body.user, role }, token: res.body.token, password };
}

// Fictional accounts from Section 7 of the test plan.
async function seedPlanUsers() {
  const student1 = await registerUser({
    name: 'Test Student',
    studentId: 'TEST001',
    email: 'student.test@example.com',
  });
  const student2 = await registerUser({
    name: 'Another Student',
    studentId: 'TEST002',
    email: 'another.test@example.com',
  });
  const admin = await registerUser({
    name: 'Campus Admin',
    studentId: 'ADMIN01',
    email: 'admin.test@example.com',
    password: 'Admin@2026',
    role: 'ADMIN',
  });
  return { student1, student2, admin };
}

function authHeader(token) {
  return { Authorization: `Bearer ${token}` };
}

module.exports = {
  DEFAULT_PASSWORD,
  CATEGORIES,
  resetDatabase,
  getCategoryId,
  registerUser,
  seedPlanUsers,
  authHeader,
};
