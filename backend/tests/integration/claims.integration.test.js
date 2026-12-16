/**
 * Integration Tests: Claim Workflow and Return Management
 * ========================================================
 * Exercises the full request path:
 *   ClaimController → ClaimService → ClaimRepository + ItemRepository → in-memory DB
 *
 * Two student accounts are used in every test:
 *   reporter  — the student who filed the Found item report
 *   claimant  — a different student who wants to claim the item
 *
 * Test plan coverage:
 *   IT-08  Valid claim on an AVAILABLE FOUND item — saved and linked correctly
 *   IT-09  Claim on a RETURNED item — rejected, no claim row created
 *   IT-10  Mark item as RETURNED — status updated in database
 *   IT-13  Duplicate active claim from same student — second claim rejected
 */

jest.mock('pg', () => require('../helpers/pgMock'));

const request = require('supertest');
const app     = require('../../src/app');
const pool    = require('../../src/db');
const { resetDatabase, registerUser, authHeader } = require('../helpers/testApp');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Ownership explanation from Section 7 of the test plan. */
const PLAN_EXPLANATION = 'The mouse has a small blue sticker with my initials underneath.';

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

/** Submits a claim for `itemId` on behalf of `token`. */
async function claimItem(token, itemId, explanation = PLAN_EXPLANATION) {
  return request(app)
    .post(`/api/items/${itemId}/claims`)
    .set(authHeader(token))
    .send({ explanation });
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('Integration: Claim Workflow and Return (IT-08, IT-09, IT-10, IT-13)', () => {
  let reporter;
  let claimant;

  beforeEach(async () => {
    await resetDatabase();

    // reporter files the Found item report (plan: student.test@example.com)
    reporter = await registerUser({
      name:      'Test Student',
      studentId: 'TEST001',
      email:     'student.test@example.com',
    });

    // claimant is the student who wants to recover the item (plan: another.test@example.com)
    claimant = await registerUser({
      name:      'Another Student',
      studentId: 'TEST002',
      email:     'another.test@example.com',
    });
  });

  // -------------------------------------------------------------------------
  // IT-08 — A valid claim on an available Found item is saved correctly
  // -------------------------------------------------------------------------

  test('IT-08 saves a valid claim and links it to the correct item and user', async () => {
    const item = await createFoundItem(reporter.token);

    const res = await claimItem(claimant.token, item.id);

    // HTTP layer: 201 with the claim body
    expect(res.status).toBe(201);
    expect(res.body.itemId).toBe(item.id);
    expect(res.body.userId).toBe(claimant.user.id);
    expect(res.body.explanation).toBe(PLAN_EXPLANATION);
    expect(res.body.status).toBe('ACTIVE');

    // Database layer: exactly one claim row with the correct foreign keys
    const { rows } = await pool.query('SELECT * FROM claims WHERE id = $1', [res.body.id]);
    expect(rows).toHaveLength(1);
    expect(rows[0].item_id).toBe(item.id);
    expect(rows[0].user_id).toBe(claimant.user.id);

    // The report owner can see claims when they fetch their own item
    const detail = await request(app)
      .get(`/api/items/${item.id}`)
      .set(authHeader(reporter.token));
    expect(detail.status).toBe(200);
    expect(detail.body.claims).toHaveLength(1);
  });

  // -------------------------------------------------------------------------
  // IT-09 — Claiming a RETURNED item is blocked; no claim row is created
  // -------------------------------------------------------------------------

  test('IT-09 rejects a claim on a RETURNED item and creates no active claim row', async () => {
    const item = await createFoundItem(reporter.token);

    // First mark the item as returned (reporter is the owner — this is allowed)
    const returned = await request(app)
      .patch(`/api/items/${item.id}/status`)
      .set(authHeader(reporter.token))
      .send({ status: 'RETURNED' });
    expect(returned.status).toBe(200);
    expect(returned.body.status).toBe('RETURNED');

    // Now attempt a claim on the already-returned item
    const res = await claimItem(claimant.token, item.id);

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/returned/i);

    // Database layer: no claim rows at all for this item
    const { rows } = await pool.query(
      'SELECT * FROM claims WHERE item_id = $1',
      [item.id]
    );
    expect(rows).toHaveLength(0);
  });

  // -------------------------------------------------------------------------
  // IT-10 — The report owner can mark their Found item as RETURNED
  // -------------------------------------------------------------------------

  test('IT-10 marks a Found item as RETURNED and updates the status in the database', async () => {
    const item = await createFoundItem(reporter.token);

    const res = await request(app)
      .patch(`/api/items/${item.id}/status`)
      .set(authHeader(reporter.token))
      .send({ status: 'RETURNED' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('RETURNED');
    expect(res.body.id).toBe(item.id);

    // Database layer: the column reflects the new status
    const { rows } = await pool.query(
      'SELECT status FROM items WHERE id = $1',
      [item.id]
    );
    expect(rows[0].status).toBe('RETURNED');
  });

  // -------------------------------------------------------------------------
  // IT-13 — A student's second active claim for the same item is rejected
  // -------------------------------------------------------------------------

  test('IT-13 rejects a duplicate active claim and keeps only the first claim in the database', async () => {
    const item = await createFoundItem(reporter.token);

    // First claim should succeed
    const first = await claimItem(claimant.token, item.id);
    expect(first.status).toBe(201);

    // Second claim for the same item by the same student
    const second = await claimItem(claimant.token, item.id, 'I also think it is mine.');
    expect(second.status).toBe(409);
    expect(second.body.error).toMatch(/already have an active claim/i);

    // Database layer: exactly one ACTIVE claim from this student for this item
    const { rows } = await pool.query(
      "SELECT * FROM claims WHERE item_id = $1 AND user_id = $2 AND status = 'ACTIVE'",
      [item.id, claimant.user.id]
    );
    expect(rows).toHaveLength(1);
  });

  // -------------------------------------------------------------------------
  // Additional edge cases
  // -------------------------------------------------------------------------

  test('rejects a claim on a LOST item — claims only apply to FOUND items', async () => {
    const notebook = await request(app)
      .post('/api/items')
      .set(authHeader(reporter.token))
      .send({
        itemName:    'Blue notebook',
        category:    'Books',
        description: 'Blue notebook with handwritten notes',
        location:    'Classroom B12',
        reportDate:  '2026-11-02',
        reportType:  'LOST',
      });
    expect(notebook.status).toBe(201);

    const res = await claimItem(claimant.token, notebook.body.id);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/FOUND/i);
  });

  test('rejects a claim with an empty explanation', async () => {
    const item = await createFoundItem(reporter.token);
    const res  = await claimItem(claimant.token, item.id, '');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/required/i);
  });

  test('GET /claims/mine returns the authenticated student\'s own claims', async () => {
    const item = await createFoundItem(reporter.token);
    await claimItem(claimant.token, item.id);

    const mine = await request(app)
      .get('/api/claims/mine')
      .set(authHeader(claimant.token));

    expect(mine.status).toBe(200);
    expect(mine.body).toHaveLength(1);
    expect(mine.body[0].userId).toBe(claimant.user.id);
  });

  test('GET /claims/mine returns 401 for an unauthenticated request', async () => {
    const res = await request(app).get('/api/claims/mine');
    expect(res.status).toBe(401);
  });
});
