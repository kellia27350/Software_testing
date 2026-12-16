const pool = require('../db');

function mapRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    itemId: row.item_id,
    userId: row.user_id,
    explanation: row.explanation,
    status: row.status,
    createdAt: row.created_at,
    claimantName: row.claimant_name || undefined,
    claimantEmail: row.claimant_email || undefined,
    itemName: row.item_name || undefined,
  };
}

const BASE_SELECT = `
  SELECT cl.*, u.name AS claimant_name, u.email AS claimant_email, i.item_name AS item_name
  FROM claims cl
  JOIN users u ON u.id = cl.user_id
  LEFT JOIN items i ON i.id = cl.item_id
`;

async function create({ itemId, userId, explanation }) {
  const { rows } = await pool.query(
    `INSERT INTO claims (item_id, user_id, explanation, status)
     VALUES ($1, $2, $3, 'ACTIVE')
     RETURNING *`,
    [itemId, userId, explanation]
  );
  return mapRow(rows[0]);
}

async function findById(id) {
  const { rows } = await pool.query(`${BASE_SELECT} WHERE cl.id = $1`, [id]);
  return mapRow(rows[0]);
}

async function findByItemId(itemId) {
  const { rows } = await pool.query(`${BASE_SELECT} WHERE cl.item_id = $1 ORDER BY cl.id ASC`, [itemId]);
  return rows.map(mapRow);
}

async function findByUserId(userId) {
  const { rows } = await pool.query(`${BASE_SELECT} WHERE cl.user_id = $1 ORDER BY cl.id DESC`, [userId]);
  return rows.map(mapRow);
}

async function findActiveClaim(itemId, userId) {
  const { rows } = await pool.query(
    `SELECT * FROM claims WHERE item_id = $1 AND user_id = $2 AND status = 'ACTIVE' LIMIT 1`,
    [itemId, userId]
  );
  return mapRow(rows[0]);
}

async function countActiveByItem(itemId) {
  const { rows } = await pool.query(
    `SELECT COUNT(*) AS total FROM claims WHERE item_id = $1 AND status = 'ACTIVE'`,
    [itemId]
  );
  return Number(rows[0].total);
}

module.exports = { create, findById, findByItemId, findByUserId, findActiveClaim, countActiveByItem, mapRow };
