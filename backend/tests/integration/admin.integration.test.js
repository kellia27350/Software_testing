/**
 * Integration Tests: Administrator Access and Moderation
 * ========================================================
 * Exercises the full request path:
 *   AdminController → role guard (middleware) → ItemService → ItemRepository → in-memory DB
 *
 * Two accounts are set up per test:
 *   student — a standard STUDENT role user
 *   admin   — a user whose role is promoted to ADMIN after registration
 *
 * Test plan coverage:
 *   IT-14  Student calls admin endpoints — 403 Forbidden, database unchanged
 *   IT-15  Admin deletes a misleading report — row removed from database
 */

jest.mock('pg', () => require('../helpers/pgMock'));

const request = require('supertest');
const app     = require('../../src/app');
const pool    = require('../../src/db');
const { resetDatabase, registerUser, authHeader } = require('../helpers/testApp');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Creates the standard "Black wireless mouse" Found report on behalf of `token`. */
async function createFoundItem(token) {
  const res = await request(app)
    .post('/api/items')
    .set(authHeader(token))
    .send({
      itemName:    'Black wireless mouse',
      category:    'Electronics',
      description: 'Found near the main desk',
      location:    'Library',
      reportDate:  '2026-11-03',
      reportType:  'FOUND',
    });
  expect(res.status).toBe(201);
  return res.body;
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('Integration: Administrator Access and Moderation (IT-14, IT-15)', () => {
  let student;
  let admin;

  beforeEach(async () => {
    await resetDatabase();

    // Standard student account (plan: student.test@example.com)
    student = await registerUser({
      name:      'Test Student',
      studentId: 'TEST001',
      email:     'student.test@example.com',
    });

    // Admin account — the testApp helper promotes the role to ADMIN in the DB
    admin = await registerUser({
      name:      'Campus Admin',
      studentId: 'ADMIN01',
      email:     'admin.test@example.com',
      password:  'Admin@2026',
      role:      'ADMIN',
    });
  });

  // -------------------------------------------------------------------------
  // IT-14 — A regular student is refused on every admin endpoint (403)
  //         and the database is left completely unchanged
  // -------------------------------------------------------------------------

  test('IT-14 rejects a student calling admin delete, status, and user-list endpoints with 403', async () => {
    const item = await createFoundItem(student.token);

    // Attempt 1: delete via the admin route
    const deleteAttempt = await request(app)
      .delete(`/api/admin/items/${item.id}`)
      .set(authHeader(student.token));
    expect(deleteAttempt.status).toBe(403);
    expect(deleteAttempt.body.error).toMatch(/administrator/i);

    // Attempt 2: update status via the admin route
    const statusAttempt = await request(app)
      .patch(`/api/admin/items/${item.id}/status`)
      .set(authHeader(student.token))
      .send({ status: 'RETURNED' });
    expect(statusAttempt.status).toBe(403);

    // Attempt 3: list all users (admin-only)
    const usersAttempt = await request(app)
      .get('/api/admin/users')
      .set(authHeader(student.token));
    expect(usersAttempt.status).toBe(403);

    // Database layer: the item record is unchanged — still present and AVAILABLE
    const { rows } = await pool.query('SELECT * FROM items WHERE id = $1', [item.id]);
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe('AVAILABLE');
  });

  // -------------------------------------------------------------------------
  // IT-15 — An admin can delete a misleading report; the row is gone afterwards
  // -------------------------------------------------------------------------

  test('IT-15 lets an administrator delete a misleading report and removes it from the database', async () => {
    const item = await createFoundItem(student.token);

    const res = await request(app)
      .delete(`/api/admin/items/${item.id}`)
      .set(authHeader(admin.token));

    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/deleted/i);

    // Database layer: the row no longer exists
    const { rows } = await pool.query('SELECT * FROM items WHERE id = $1', [item.id]);
    expect(rows).toHaveLength(0);

    // Public GET also returns 404 — it's truly gone
    const detail = await request(app).get(`/api/items/${item.id}`);
    expect(detail.status).toBe(404);
  });

  // -------------------------------------------------------------------------
  // Additional admin capabilities
  // -------------------------------------------------------------------------

  test('administrator can mark any item as RETURNED via the admin status endpoint', async () => {
    const item = await createFoundItem(student.token);

    const statusRes = await request(app)
      .patch(`/api/admin/items/${item.id}/status`)
      .set(authHeader(admin.token))
      .send({ status: 'RETURNED' });

    expect(statusRes.status).toBe(200);
    expect(statusRes.body.status).toBe('RETURNED');

    // Database layer: status column updated
    const { rows } = await pool.query(
      'SELECT status FROM items WHERE id = $1',
      [item.id]
    );
    expect(rows[0].status).toBe('RETURNED');
  });

  test('GET /admin/users returns all accounts without exposing password hashes', async () => {
    const usersRes = await request(app)
      .get('/api/admin/users')
      .set(authHeader(admin.token));

    expect(usersRes.status).toBe(200);
    // student + admin = 2 accounts were registered in beforeEach
    expect(usersRes.body).toHaveLength(2);

    for (const user of usersRes.body) {
      expect(user.passwordHash).toBeUndefined();
      expect(user.password_hash).toBeUndefined();
    }
  });

  test('admin endpoints return 401 for a completely unauthenticated request', async () => {
    const res = await request(app).get('/api/admin/users');
    expect(res.status).toBe(401);
  });
});
