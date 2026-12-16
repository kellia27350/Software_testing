/**
 * Seeded Data Integration Tests
 * ==============================
 * This file seeds every fictional record from Section 7 of the test plan
 * ONCE at the top of the suite, then runs all scenarios against that data.
 *
 * You can read this file top-to-bottom and see exactly what data is in the
 * database before each test runs — no hidden setup.
 *
 * ─── SECTION 7 SEED DATA ────────────────────────────────────────────────────
 *
 *  USERS
 *  ┌─────────────┬───────────┬──────────────────────────────┬──────────────┐
 *  │ Name        │ ID        │ Email                        │ Role         │
 *  ├─────────────┼───────────┼──────────────────────────────┼──────────────┤
 *  │ Test Student│ TEST001   │ student.test@example.com     │ STUDENT      │
 *  │ Another Std │ TEST002   │ another.test@example.com     │ STUDENT      │
 *  │ Campus Admin│ ADMIN01   │ admin.test@example.com       │ ADMIN        │
 *  └─────────────┴───────────┴──────────────────────────────┴──────────────┘
 *  Passwords: students → Pass@2026   admin → Admin@2026
 *
 *  CATEGORIES
 *  Electronics · Books · Keys · Student IDs · Bags
 *
 *  ITEMS
 *  ┌────────────────────────┬──────────────┬─────────────┬──────┬───────────┐
 *  │ Name                   │ Category     │ Location    │ Type │ Status    │
 *  ├────────────────────────┼──────────────┼─────────────┼──────┼───────────┤
 *  │ Black wireless mouse   │ Electronics  │ Library     │ FOUND│ AVAILABLE │
 *  │ Blue notebook          │ Books        │ Classroom B12│ LOST │ AVAILABLE │
 *  └────────────────────────┴──────────────┴─────────────┴──────┴───────────┘
 *
 *  CLAIM EXPLANATION (used in claim tests)
 *  "The mouse has a small blue sticker with my initials underneath."
 *
 * ────────────────────────────────────────────────────────────────────────────
 */

jest.mock('pg', () => require('../helpers/pgMock'));

const request = require('supertest');
const bcrypt  = require('bcryptjs');
const app     = require('../../src/app');
const pool    = require('../../src/db');
const { resetDatabase, authHeader } = require('../helpers/testApp');

// ─── SECTION 7 TEST DATA ─────────────────────────────────────────────────────

const USERS = {
  student1: {
    name:      'Test Student',
    studentId: 'TEST001',
    email:     'student.test@example.com',
    password:  'Pass@2026',
    role:      'STUDENT',
  },
  student2: {
    name:      'Another Student',
    studentId: 'TEST002',
    email:     'another.test@example.com',
    password:  'Pass@2026',
    role:      'STUDENT',
  },
  admin: {
    name:      'Campus Admin',
    studentId: 'ADMIN01',
    email:     'admin.test@example.com',
    password:  'Admin@2026',
    role:      'ADMIN',
  },
};

const ITEMS = {
  foundMouse: {
    itemName:    'Black wireless mouse',
    category:    'Electronics',
    description: 'Found near the main desk',
    location:    'Library',
    reportDate:  '2026-11-03',
    reportType:  'FOUND',
  },
  lostNotebook: {
    itemName:    'Blue notebook',
    category:    'Books',
    description: 'Blue notebook with handwritten notes',
    location:    'Classroom B12',
    reportDate:  '2026-11-02',
    reportType:  'LOST',
  },
};

const CLAIM_EXPLANATION =
  'The mouse has a small blue sticker with my initials underneath.';

// ─── SEED HELPERS ─────────────────────────────────────────────────────────────

/** Registers a user via the API and optionally promotes them to ADMIN in the DB. */
async function seedUser(userData) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({
      name:      userData.name,
      studentId: userData.studentId,
      email:     userData.email,
      password:  userData.password,
    });
  if (res.status !== 201) {
    throw new Error(`Seed user failed (${userData.email}): ${JSON.stringify(res.body)}`);
  }
  if (userData.role === 'ADMIN') {
    await pool.query("UPDATE users SET role = 'ADMIN' WHERE id = $1", [res.body.user.id]);
  }
  return { user: { ...res.body.user, role: userData.role }, token: res.body.token };
}

/** Posts an item report on behalf of `token`. */
async function seedItem(token, itemData) {
  const res = await request(app)
    .post('/api/items')
    .set(authHeader(token))
    .send(itemData);
  if (res.status !== 201) {
    throw new Error(`Seed item failed (${itemData.itemName}): ${JSON.stringify(res.body)}`);
  }
  return res.body;
}

// ─── SUITE ───────────────────────────────────────────────────────────────────

describe('Seeded Data Tests — all Section 7 records (IT-01 to IT-15)', () => {
  // Tokens and seeded records shared across all tests in this suite
  let s1, s2, admin;         // { user, token }
  let mousItem, notebookItem; // seeded item objects

  // Seed ONCE before all tests in this file
  beforeAll(async () => {
    await resetDatabase();

    // ── Seed users ──────────────────────────────────────────────────────────
    s1    = await seedUser(USERS.student1);
    s2    = await seedUser(USERS.student2);
    admin = await seedUser(USERS.admin);

    // ── Seed items (student1 is the reporter) ───────────────────────────────
    mousItem     = await seedItem(s1.token, ITEMS.foundMouse);
    notebookItem = await seedItem(s1.token, ITEMS.lostNotebook);
  });

  // =========================================================================
  // 1. DATABASE STATE AFTER SEEDING
  //    Verify every record was written correctly before running scenarios.
  // =========================================================================

  describe('1 · Database state after seeding', () => {

    test('three user accounts exist in the database', async () => {
      const { rows } = await pool.query('SELECT * FROM users ORDER BY id');
      expect(rows).toHaveLength(3);

      expect(rows[0]).toMatchObject({ name: 'Test Student',   student_id: 'TEST001', role: 'STUDENT' });
      expect(rows[1]).toMatchObject({ name: 'Another Student', student_id: 'TEST002', role: 'STUDENT' });
      expect(rows[2]).toMatchObject({ name: 'Campus Admin',    student_id: 'ADMIN01', role: 'ADMIN'   });
    });

    test('all three passwords are stored as bcrypt hashes (never plain text)', async () => {
      const { rows } = await pool.query('SELECT email, password_hash FROM users ORDER BY id');

      for (const row of rows) {
        expect(row.password_hash).not.toBe(USERS.student1.password);
        expect(row.password_hash).not.toBe(USERS.admin.password);
        expect(row.password_hash.startsWith('$2')).toBe(true); // bcrypt prefix
      }

      // Spot-check each password actually verifies
      expect(await bcrypt.compare('Pass@2026',  rows[0].password_hash)).toBe(true);
      expect(await bcrypt.compare('Pass@2026',  rows[1].password_hash)).toBe(true);
      expect(await bcrypt.compare('Admin@2026', rows[2].password_hash)).toBe(true);
    });

    test('five reference categories exist', async () => {
      const { rows } = await pool.query('SELECT name FROM categories ORDER BY id');
      const names = rows.map((r) => r.name);
      expect(names).toEqual(['Electronics', 'Books', 'Keys', 'Student IDs', 'Bags']);
    });

    test('two item reports exist — one FOUND, one LOST', async () => {
      const { rows } = await pool.query('SELECT item_name, report_type, status FROM items ORDER BY id');
      expect(rows).toHaveLength(2);
      expect(rows[0]).toMatchObject({ item_name: 'Black wireless mouse', report_type: 'FOUND', status: 'AVAILABLE' });
      expect(rows[1]).toMatchObject({ item_name: 'Blue notebook',        report_type: 'LOST',  status: 'AVAILABLE' });
    });

    test('no claims exist yet — claims table starts empty', async () => {
      const { rows } = await pool.query('SELECT * FROM claims');
      expect(rows).toHaveLength(0);
    });
  });

  // =========================================================================
  // 2. AUTHENTICATION SCENARIOS  (IT-01 to IT-04)
  // =========================================================================

  describe('2 · Authentication (IT-01 to IT-04)', () => {

    test('IT-01 student.test@example.com is registered and retrievable by email', async () => {
      const { rows } = await pool.query(
        'SELECT name, student_id, role FROM users WHERE email = $1',
        ['student.test@example.com']
      );
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ name: 'Test Student', student_id: 'TEST001', role: 'STUDENT' });
    });

    test('IT-02 registering student.test@example.com a second time returns 409', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name:      'Duplicate Student',
          studentId: 'TEST999',
          email:     'student.test@example.com', // already taken
          password:  'Pass@2026',
        });
      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/already exists/i);

      // Still only one row for that email
      const { rows } = await pool.query(
        'SELECT * FROM users WHERE email = $1',
        ['student.test@example.com']
      );
      expect(rows).toHaveLength(1);
    });

    test('IT-03 logging in as student.test@example.com / Pass@2026 returns a valid token', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'student.test@example.com', password: 'Pass@2026' });

      expect(res.status).toBe(200);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user.email).toBe('student.test@example.com');

      // Token works on a protected endpoint
      const me = await request(app)
        .get('/api/auth/me')
        .set(authHeader(res.body.token));
      expect(me.status).toBe(200);
      expect(me.body.user.name).toBe('Test Student');
    });

    test('IT-04 logging in with the wrong password returns 401 and no token', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'student.test@example.com', password: 'WrongPass@99' });

      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/invalid email or password/i);
      expect(res.body.token).toBeUndefined();
    });
  });

  // =========================================================================
  // 3. ITEM REPORT SCENARIOS  (IT-05 to IT-07)
  // =========================================================================

  describe('3 · Item Reports (IT-05, IT-06, IT-07)', () => {

    test('IT-05 Black wireless mouse is saved as FOUND with correct fields', async () => {
      // The item was seeded in beforeAll — verify via API and DB
      const res = await request(app).get(`/api/items/${mousItem.id}`);

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        itemName:   'Black wireless mouse',
        category:   'Electronics',
        location:   'Library',
        reportDate: '2026-11-03',
        reportType: 'FOUND',
        status:     'AVAILABLE',
        userId:     s1.user.id,
      });

      // Cross-check at the DB row level
      const { rows } = await pool.query('SELECT * FROM items WHERE id = $1', [mousItem.id]);
      expect(rows[0].report_type).toBe('FOUND');
      expect(rows[0].status).toBe('AVAILABLE');
    });

    test('IT-06 Blue notebook is saved as LOST with all required fields intact', async () => {
      const res = await request(app).get(`/api/items/${notebookItem.id}`);

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        itemName:    'Blue notebook',
        category:    'Books',
        description: 'Blue notebook with handwritten notes',
        location:    'Classroom B12',
        reportDate:  '2026-11-02',
        reportType:  'LOST',
        userId:      s1.user.id,
      });
    });

    test('IT-07 keyword search "mouse" returns only the wireless mouse', async () => {
      const res = await request(app).get('/api/items').query({ search: 'mouse' });

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].itemName).toBe('Black wireless mouse');
      expect(res.body[0].id).toBe(mousItem.id);
    });

    test('IT-07 keyword search "notebook" returns only the blue notebook', async () => {
      const res = await request(app).get('/api/items').query({ search: 'notebook' });

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].itemName).toBe('Blue notebook');
    });

    test('IT-07 keyword search "Library" matches by location', async () => {
      const res = await request(app).get('/api/items').query({ search: 'Library' });

      expect(res.status).toBe(200);
      expect(res.body.some((i) => i.itemName === 'Black wireless mouse')).toBe(true);
    });
  });

  // =========================================================================
  // 4. SEARCH & FILTER SCENARIOS  (IT-11, IT-12)
  // =========================================================================

  describe('4 · Search and Filtering (IT-11, IT-12)', () => {

    test('IT-11 filter type=FOUND returns only the mouse (not the notebook)', async () => {
      const res = await request(app).get('/api/items').query({ type: 'FOUND' });

      expect(res.status).toBe(200);
      expect(res.body.every((i) => i.reportType === 'FOUND')).toBe(true);
      expect(res.body.some((i) => i.itemName === 'Black wireless mouse')).toBe(true);
      expect(res.body.some((i) => i.itemName === 'Blue notebook')).toBe(false);
    });

    test('IT-11 filter type=LOST returns only the notebook (not the mouse)', async () => {
      const res = await request(app).get('/api/items').query({ type: 'LOST' });

      expect(res.status).toBe(200);
      expect(res.body.every((i) => i.reportType === 'LOST')).toBe(true);
      expect(res.body.some((i) => i.itemName === 'Blue notebook')).toBe(true);
      expect(res.body.some((i) => i.itemName === 'Black wireless mouse')).toBe(false);
    });

    test('IT-11 filter type=FOUND and category=Electronics returns the mouse', async () => {
      const res = await request(app)
        .get('/api/items')
        .query({ type: 'FOUND', category: 'Electronics' });

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].itemName).toBe('Black wireless mouse');
      expect(res.body[0].reportType).toBe('FOUND');
      expect(res.body[0].category).toBe('Electronics');
    });

    test('IT-11 filter category=Books returns only the notebook', async () => {
      const res = await request(app).get('/api/items').query({ category: 'Books' });

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].itemName).toBe('Blue notebook');
    });

    test('IT-12 search for a non-existent term returns an empty list', async () => {
      const res = await request(app)
        .get('/api/items')
        .query({ search: 'NonExistentItemXYZ' });

      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });

    test('GET /api/items with no filters returns all two seeded items', async () => {
      const res = await request(app).get('/api/items');

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
      const names = res.body.map((i) => i.itemName).sort();
      expect(names).toEqual(['Black wireless mouse', 'Blue notebook'].sort());
    });
  });

  // =========================================================================
  // 5. CLAIM WORKFLOW  (IT-08, IT-09, IT-13)
  // =========================================================================

  describe('5 · Claim Workflow (IT-08, IT-09, IT-13)', () => {

    test('IT-08 another.test@example.com claims the Black wireless mouse with a valid explanation', async () => {
      const res = await request(app)
        .post(`/api/items/${mousItem.id}/claims`)
        .set(authHeader(s2.token))
        .send({ explanation: CLAIM_EXPLANATION });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        itemId:      mousItem.id,
        userId:      s2.user.id,
        explanation: CLAIM_EXPLANATION,
        status:      'ACTIVE',
      });

      // DB row confirms the link
      const { rows } = await pool.query('SELECT * FROM claims WHERE id = $1', [res.body.id]);
      expect(rows[0].item_id).toBe(mousItem.id);
      expect(rows[0].user_id).toBe(s2.user.id);
      expect(rows[0].status).toBe('ACTIVE');
    });

    test('IT-13 another.test@example.com cannot submit a second active claim for the same mouse', async () => {
      // First claim was submitted in the previous test — submit a second
      const res = await request(app)
        .post(`/api/items/${mousItem.id}/claims`)
        .set(authHeader(s2.token))
        .send({ explanation: 'I also think it is mine.' });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/already have an active claim/i);

      // Only one ACTIVE claim row for this student + item
      const { rows } = await pool.query(
        "SELECT * FROM claims WHERE item_id = $1 AND user_id = $2 AND status = 'ACTIVE'",
        [mousItem.id, s2.user.id]
      );
      expect(rows).toHaveLength(1);
    });

    test('IT-09 a claim on the LOST notebook is rejected — claims only allowed on FOUND items', async () => {
      const res = await request(app)
        .post(`/api/items/${notebookItem.id}/claims`)
        .set(authHeader(s2.token))
        .send({ explanation: CLAIM_EXPLANATION });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/FOUND/i);

      // No claim row created
      const { rows } = await pool.query(
        'SELECT * FROM claims WHERE item_id = $1',
        [notebookItem.id]
      );
      expect(rows).toHaveLength(0);
    });

    test('GET /api/claims/mine for another.test@example.com shows their one active claim', async () => {
      const res = await request(app)
        .get('/api/claims/mine')
        .set(authHeader(s2.token));

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].itemId).toBe(mousItem.id);
      expect(res.body[0].explanation).toBe(CLAIM_EXPLANATION);
    });

    test('the report owner (student1) can view claims on their own item', async () => {
      const res = await request(app)
        .get(`/api/items/${mousItem.id}`)
        .set(authHeader(s1.token));

      expect(res.status).toBe(200);
      expect(res.body.claims).toHaveLength(1);
      expect(res.body.claims[0].userId).toBe(s2.user.id);
    });
  });

  // =========================================================================
  // 6. RETURN MANAGEMENT  (IT-10)
  // =========================================================================

  describe('6 · Return Management (IT-10)', () => {

    test('IT-10 student1 (reporter) marks the mouse as RETURNED after handover', async () => {
      const res = await request(app)
        .patch(`/api/items/${mousItem.id}/status`)
        .set(authHeader(s1.token))
        .send({ status: 'RETURNED' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('RETURNED');

      // DB confirms the update
      const { rows } = await pool.query(
        'SELECT status FROM items WHERE id = $1',
        [mousItem.id]
      );
      expect(rows[0].status).toBe('RETURNED');
    });

    test('IT-09 (returned) another.test cannot claim the mouse now it is RETURNED', async () => {
      const res = await request(app)
        .post(`/api/items/${mousItem.id}/claims`)
        .set(authHeader(s2.token))
        .send({ explanation: 'Trying again after return.' });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/returned/i);
    });
  });

  // =========================================================================
  // 7. ADMIN MODERATION  (IT-14, IT-15)
  // =========================================================================

  describe('7 · Admin Moderation (IT-14, IT-15)', () => {

    test('IT-14 student1 is refused on every admin endpoint with 403', async () => {
      // Attempt: admin delete
      const del = await request(app)
        .delete(`/api/admin/items/${notebookItem.id}`)
        .set(authHeader(s1.token));
      expect(del.status).toBe(403);
      expect(del.body.error).toMatch(/administrator/i);

      // Attempt: admin status update
      const patch = await request(app)
        .patch(`/api/admin/items/${notebookItem.id}/status`)
        .set(authHeader(s1.token))
        .send({ status: 'RETURNED' });
      expect(patch.status).toBe(403);

      // Attempt: admin user list
      const users = await request(app)
        .get('/api/admin/users')
        .set(authHeader(s1.token));
      expect(users.status).toBe(403);

      // DB: notebook still AVAILABLE and unchanged
      const { rows } = await pool.query(
        'SELECT status FROM items WHERE id = $1',
        [notebookItem.id]
      );
      expect(rows[0].status).toBe('AVAILABLE');
    });

    test('IT-15 admin.test@example.com deletes the Blue notebook and it is gone from the DB', async () => {
      const res = await request(app)
        .delete(`/api/admin/items/${notebookItem.id}`)
        .set(authHeader(admin.token));

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/deleted/i);

      // Row gone
      const { rows } = await pool.query(
        'SELECT * FROM items WHERE id = $1',
        [notebookItem.id]
      );
      expect(rows).toHaveLength(0);

      // Public GET returns 404
      const get = await request(app).get(`/api/items/${notebookItem.id}`);
      expect(get.status).toBe(404);
    });

    test('admin can list all users without exposing any password hash', async () => {
      const res = await request(app)
        .get('/api/admin/users')
        .set(authHeader(admin.token));

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(3); // student1, student2, admin

      for (const user of res.body) {
        expect(user.passwordHash).toBeUndefined();
        expect(user.password_hash).toBeUndefined();
      }

      const emails = res.body.map((u) => u.email).sort();
      expect(emails).toEqual([
        'admin.test@example.com',
        'another.test@example.com',
        'student.test@example.com',
      ]);
    });

    test('admin can mark the mouse as RETURNED via the admin status endpoint', async () => {
      // Seed a fresh item for this test since the mouse was already returned
      const freshItem = await seedItem(s1.token, {
        ...ITEMS.foundMouse,
        itemName: 'Silver water bottle',
        category: 'Bags',
        location: 'Cafeteria',
        reportDate: '2026-11-01',
      });

      const res = await request(app)
        .patch(`/api/admin/items/${freshItem.id}/status`)
        .set(authHeader(admin.token))
        .send({ status: 'RETURNED' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('RETURNED');

      const { rows } = await pool.query(
        'SELECT status FROM items WHERE id = $1',
        [freshItem.id]
      );
      expect(rows[0].status).toBe('RETURNED');
    });
  });

  // =========================================================================
  // 8. FINAL DATABASE STATE
  //    A snapshot of what the DB looks like after all scenarios ran.
  // =========================================================================

  describe('8 · Final database state after all scenarios', () => {

    test('three users remain in the database — none were deleted', async () => {
      const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM users');
      expect(rows[0].n).toBe(3);
    });

    test('the mouse is RETURNED, the notebook is deleted', async () => {
      const { rows } = await pool.query(
        'SELECT item_name, status FROM items WHERE item_name IN ($1, $2)',
        ['Black wireless mouse', 'Blue notebook']
      );
      // notebook was deleted → only mouse row remains
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ item_name: 'Black wireless mouse', status: 'RETURNED' });
    });

    test('one claim exists — the ACTIVE claim student2 placed on the mouse', async () => {
      const { rows } = await pool.query('SELECT status FROM claims');
      expect(rows).toHaveLength(1);
      expect(rows[0].status).toBe('ACTIVE');
    });
  });
});
