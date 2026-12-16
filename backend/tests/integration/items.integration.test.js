/**
 * Integration Tests: Item Reporting and Search
 * =============================================
 * Exercises the full request path:
 *   ItemController → ItemService → ItemRepository → in-memory DB
 *
 * Test plan coverage:
 *   IT-05  Create FOUND report — persisted with correct type, id, and creator
 *   IT-06  Create LOST report  — persisted with all required fields
 *   IT-07  Keyword search "mouse" — returns matches, excludes unrelated items
 *   IT-11  Filter by type=FOUND and category=Electronics
 *   IT-12  Search with no matches — returns an empty list cleanly
 */

jest.mock('pg', () => require('../helpers/pgMock'));

const request = require('supertest');
const app     = require('../../src/app');
const pool    = require('../../src/db');
const { resetDatabase, registerUser, authHeader } = require('../helpers/testApp');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Posts a single item report on behalf of `token`.
 * Default payload matches the "Black wireless mouse" from Section 7 of the plan.
 * Any field can be overridden via the second argument.
 */
async function createItem(token, overrides = {}) {
  const payload = {
    itemName:    'Black wireless mouse',
    category:    'Electronics',
    description: 'Found near the main desk',
    location:    'Library',
    reportDate:  '2026-11-03',
    reportType:  'FOUND',
    ...overrides,
  };
  return request(app).post('/api/items').set(authHeader(token)).send(payload);
}

/**
 * Seeds the four fictional items from Section 7 of the plan so that
 * search and filter tests have a realistic starting dataset.
 */
async function seedCatalog(token) {
  const mouse = await createItem(token);

  const notebook = await createItem(token, {
    itemName:    'Blue notebook',
    category:    'Books',
    description: 'Blue notebook with handwritten notes',
    location:    'Classroom B12',
    reportDate:  '2026-11-02',
    reportType:  'LOST',
  });

  const bottle = await createItem(token, {
    itemName:    'Silver water bottle',
    category:    'Bags',
    description: 'Metal bottle with a blue cap',
    location:    'Cafeteria',
    reportDate:  '2026-11-01',
    reportType:  'FOUND',
  });

  const calculator = await createItem(token, {
    itemName:    'Scientific calculator',
    category:    'Electronics',
    description: 'Black calculator found in the lab',
    location:    'Computer Lab',
    reportDate:  '2026-11-04',
    reportType:  'FOUND',
  });

  return { mouse, notebook, bottle, calculator };
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('Integration: Item Reporting and Search (IT-05, IT-06, IT-07, IT-11, IT-12)', () => {
  let student1;

  beforeEach(async () => {
    await resetDatabase();
    student1 = await registerUser({
      name:      'Test Student',
      studentId: 'TEST001',
      email:     'student.test@example.com',
    });
  });

  // -------------------------------------------------------------------------
  // IT-05 — FOUND report is saved with the correct fields in the database
  // -------------------------------------------------------------------------

  test('IT-05 saves a FOUND report with a unique id, creator UserId, and status AVAILABLE', async () => {
    const res = await createItem(student1.token);

    // HTTP layer: 201 with the full item body
    expect(res.status).toBe(201);
    expect(res.body.id).toEqual(expect.any(Number));
    expect(res.body.reportType).toBe('FOUND');
    expect(res.body.userId).toBe(student1.user.id);
    expect(res.body.status).toBe('AVAILABLE');
    expect(res.body.category).toBe('Electronics');
    expect(res.body.reportDate).toBe('2026-11-03');

    // Database layer: the row exists with the correct report_type column
    const { rows } = await pool.query('SELECT * FROM items WHERE id = $1', [res.body.id]);
    expect(rows).toHaveLength(1);
    expect(rows[0].report_type).toBe('FOUND');

    // Also retrievable via the public GET endpoint
    const fetched = await request(app).get(`/api/items/${res.body.id}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.itemName).toBe('Black wireless mouse');
  });

  // -------------------------------------------------------------------------
  // IT-06 — LOST report is saved with every required field intact
  // -------------------------------------------------------------------------

  test('IT-06 saves a LOST report with all required fields correctly stored', async () => {
    const res = await createItem(student1.token, {
      itemName:    'Blue notebook',
      category:    'Books',
      description: 'Blue notebook with handwritten notes',
      location:    'Classroom B12',
      reportDate:  '2026-11-02',
      reportType:  'LOST',
    });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      itemName:    'Blue notebook',
      category:    'Books',
      description: 'Blue notebook with handwritten notes',
      location:    'Classroom B12',
      reportDate:  '2026-11-02',
      reportType:  'LOST',
      userId:      student1.user.id,
    });
  });

  // -------------------------------------------------------------------------
  // IT-07 — Keyword search "mouse" returns only the matching report
  // -------------------------------------------------------------------------

  test('IT-07 keyword search "mouse" returns matching reports and excludes unrelated items', async () => {
    const { mouse } = await seedCatalog(student1.token);

    const res = await request(app).get('/api/items').query({ search: 'mouse' });

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].id).toBe(mouse.body.id);
    expect(res.body[0].itemName).toBe('Black wireless mouse');
  });

  // -------------------------------------------------------------------------
  // IT-11 — Filtered search: type=FOUND, category=Electronics
  // -------------------------------------------------------------------------

  test('IT-11 filter by type=FOUND and category=Electronics returns only those two items', async () => {
    const { mouse, calculator } = await seedCatalog(student1.token);

    const res = await request(app)
      .get('/api/items')
      .query({ type: 'FOUND', category: 'Electronics' });

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);

    // Every result must satisfy both filter criteria
    for (const item of res.body) {
      expect(item.reportType).toBe('FOUND');
      expect(item.category).toBe('Electronics');
    }

    const returnedIds = res.body.map((i) => i.id).sort((a, b) => a - b);
    const expectedIds = [mouse.body.id, calculator.body.id].sort((a, b) => a - b);
    expect(returnedIds).toEqual(expectedIds);
  });

  // -------------------------------------------------------------------------
  // IT-12 — Search that matches nothing returns an empty list (not an error)
  // -------------------------------------------------------------------------

  test('IT-12 searching for a term with no matches returns an empty list cleanly', async () => {
    await seedCatalog(student1.token);

    const res = await request(app)
      .get('/api/items')
      .query({ search: 'NonExistentItemXYZ' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  // -------------------------------------------------------------------------
  // Additional edge cases
  // -------------------------------------------------------------------------

  test('creating a report without a token returns 401', async () => {
    const res = await request(app).post('/api/items').send({
      itemName:    'Blue notebook',
      category:    'Books',
      description: 'Notes',
      location:    'Classroom B12',
      reportDate:  '2026-11-02',
      reportType:  'LOST',
    });
    expect(res.status).toBe(401);
  });

  test('creating a report with a missing description returns 400', async () => {
    const res = await createItem(student1.token, { description: '' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/description/i);
  });

  test('GET /items with no filters returns all seeded items', async () => {
    await seedCatalog(student1.token);
    const res = await request(app).get('/api/items');
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(4);
  });

  test('fetching a non-existent item id returns 404', async () => {
    const res = await request(app).get('/api/items/99999');
    expect(res.status).toBe(404);
  });
});
