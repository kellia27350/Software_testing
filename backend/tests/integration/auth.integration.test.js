/**
 * Integration Tests: Registration and Login
 * ==========================================
 * Exercises the full request path:
 *   AuthController → UserService / AuthService → UserRepository → in-memory DB
 *
 * pg-mem replaces the real PostgreSQL pool for every require('pg') call in the
 * app, so these tests never touch the Neon database.
 *
 * Test plan coverage:
 *   IT-01  New student registration — record saved with hashed password
 *   IT-02  Duplicate email registration — rejected, no duplicate row
 *   IT-03  Valid login — 200 OK with a usable JWT
 *   IT-04  Invalid login — 401, no token issued
 */

// Must be the very first statement so that pg-mem intercepts pg before any
// module in the app requires the real driver.
jest.mock('pg', () => require('../helpers/pgMock'));

const request  = require('supertest');
const bcrypt   = require('bcryptjs');
const app      = require('../../src/app');
const pool     = require('../../src/db');
const { resetDatabase, authHeader, DEFAULT_PASSWORD } = require('../helpers/testApp');

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('Integration: Registration and Login (IT-01 to IT-04)', () => {
  // Wipe and re-seed reference categories before every test so each case
  // starts with a clean, predictable database state.
  beforeEach(async () => {
    await resetDatabase();
  });

  // -------------------------------------------------------------------------
  // IT-01 — Registration persists the account exactly once with a hashed password
  // -------------------------------------------------------------------------

  test('IT-01 registers a new student once and stores a bcrypt-hashed password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name:      'Test Student',
        studentId: 'TEST001',
        email:     'student.test@example.com',
        password:  DEFAULT_PASSWORD,
      });

    // HTTP layer: created status and a valid JWT in the response
    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({
      name:      'Test Student',
      studentId: 'TEST001',
      email:     'student.test@example.com',
      role:      'STUDENT',
    });

    // The password must never be returned to the client
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.password_hash).toBeUndefined();

    // Database layer: exactly one row, password stored as a bcrypt hash
    const { rows } = await pool.query(
      'SELECT * FROM users WHERE email = $1',
      ['student.test@example.com']
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].password_hash).not.toBe(DEFAULT_PASSWORD);
    expect(rows[0].password_hash.startsWith('$2')).toBe(true); // bcrypt prefix
    expect(await bcrypt.compare(DEFAULT_PASSWORD, rows[0].password_hash)).toBe(true);
  });

  // -------------------------------------------------------------------------
  // IT-02 — Duplicate registration is rejected; the existing row is untouched
  // -------------------------------------------------------------------------

  test('IT-02 rejects a second registration with the same email and saves no duplicate row', async () => {
    const payload = {
      name:      'Test Student',
      studentId: 'TEST001',
      email:     'student.test@example.com',
      password:  DEFAULT_PASSWORD,
    };

    // First registration should succeed
    const first = await request(app).post('/api/auth/register').send(payload);
    expect(first.status).toBe(201);

    // Second attempt with the same email (different student ID to isolate the email conflict)
    const second = await request(app)
      .post('/api/auth/register')
      .send({ ...payload, studentId: 'TEST999' });

    expect(second.status).toBe(409);
    expect(second.body.error).toMatch(/already exists/i);

    // Database layer: still only one row for that email
    const { rows } = await pool.query(
      'SELECT * FROM users WHERE email = $1',
      ['student.test@example.com']
    );
    expect(rows).toHaveLength(1);
  });

  // -------------------------------------------------------------------------
  // IT-03 — A registered student can log in and use the returned token
  // -------------------------------------------------------------------------

  test('IT-03 logs in with valid credentials and returns a token that works on protected routes', async () => {
    // Set up: register the account first
    await request(app).post('/api/auth/register').send({
      name:      'Test Student',
      studentId: 'TEST001',
      email:     'student.test@example.com',
      password:  DEFAULT_PASSWORD,
    });

    // Action: log in
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'student.test@example.com', password: DEFAULT_PASSWORD });

    expect(login.status).toBe(200);
    expect(login.body.token).toEqual(expect.any(String));
    expect(login.body.user.email).toBe('student.test@example.com');

    // Verify: the token grants access to the protected /me endpoint
    const me = await request(app)
      .get('/api/auth/me')
      .set(authHeader(login.body.token));

    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('student.test@example.com');
  });

  // -------------------------------------------------------------------------
  // IT-04 — Wrong password returns 401 and blocks access to protected endpoints
  // -------------------------------------------------------------------------

  test('IT-04 rejects login with an incorrect password and denies access to protected routes', async () => {
    // Set up: register the account first
    await request(app).post('/api/auth/register').send({
      name:      'Test Student',
      studentId: 'TEST001',
      email:     'student.test@example.com',
      password:  DEFAULT_PASSWORD,
    });

    // Action: attempt login with the wrong password
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'student.test@example.com', password: 'Wrong@2026' });

    expect(login.status).toBe(401);
    expect(login.body.error).toMatch(/invalid email or password/i);
    expect(login.body.token).toBeUndefined();

    // Verify: an unauthenticated call is also blocked
    const protectedCall = await request(app).get('/api/auth/me');
    expect(protectedCall.status).toBe(401);
  });

  // -------------------------------------------------------------------------
  // Additional edge cases
  // -------------------------------------------------------------------------

  test('registration rejects a missing password field with 400', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test Student', studentId: 'TEST001', email: 'student.test@example.com' });
    expect(res.status).toBe(400);
  });

  test('registration rejects an email without "@" with 400', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test Student', studentId: 'TEST001', email: 'bademail', password: DEFAULT_PASSWORD });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/@/);
  });

  test('login with a non-existent email returns 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: DEFAULT_PASSWORD });
    expect(res.status).toBe(401);
  });
});
