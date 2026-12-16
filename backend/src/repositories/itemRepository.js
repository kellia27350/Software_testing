const pool = require('../db');

function toDateOnly(value) {
  if (!value) return value;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function mapRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    itemName: row.item_name,
    categoryId: row.category_id,
    category: row.category_name,
    description: row.description,
    location: row.location,
    reportDate: toDateOnly(row.report_date),
    reportType: row.report_type,
    status: row.status,
    photo: row.photo || null,
    userId: row.user_id,
    reportedBy: row.reporter_name || undefined,
    createdAt: row.created_at,
  };
}

const BASE_SELECT = `
  SELECT i.*, c.name AS category_name, u.name AS reporter_name
  FROM items i
  JOIN categories c ON c.id = i.category_id
  JOIN users u ON u.id = i.user_id
`;

async function findAll(filters = {}) {
  const conditions = [];
  const params = [];
  let index = 1;

  if (filters.search && String(filters.search).trim() !== '') {
    params.push(`%${String(filters.search).trim().toLowerCase()}%`);
    conditions.push(
      `(LOWER(i.item_name) LIKE $${index}::text OR LOWER(i.description) LIKE $${index}::text OR LOWER(i.location) LIKE $${index}::text)`
    );
    index += 1;
  }

  if (filters.type && String(filters.type).trim() !== '') {
    params.push(String(filters.type).trim().toUpperCase());
    conditions.push(`i.report_type = $${index}::text`);
    index += 1;
  }

  if (filters.categoryId !== undefined && filters.categoryId !== null && filters.categoryId !== '') {
    params.push(Number(filters.categoryId));
    conditions.push(`i.category_id = $${index}`);
    index += 1;
  } else if (filters.category && String(filters.category).trim() !== '') {
    params.push(String(filters.category).trim());
    conditions.push(`LOWER(c.name) = LOWER($${index}::text)`);
    index += 1;
  }

  if (filters.status && String(filters.status).trim() !== '') {
    params.push(String(filters.status).trim().toUpperCase());
    conditions.push(`i.status = $${index}::text`);
    index += 1;
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await pool.query(
    `${BASE_SELECT} ${where} ORDER BY i.created_at DESC, i.id DESC`,
    params
  );
  return rows.map(mapRow);
}

async function findById(id) {
  const { rows } = await pool.query(`${BASE_SELECT} WHERE i.id = $1`, [id]);
  return mapRow(rows[0]);
}

async function create(data) {
  const { rows } = await pool.query(
    `INSERT INTO items (item_name, category_id, description, location, report_date, report_type, status, photo, user_id)
     VALUES ($1, $2, $3, $4, $5, $6, 'AVAILABLE', $7, $8)
     RETURNING *`,
    [
      data.itemName,
      data.categoryId,
      data.description,
      data.location,
      data.reportDate,
      data.reportType,
      data.photo || null,
      data.userId,
    ]
  );
  return mapRow(rows[0]);
}

async function update(id, data) {
  const { rows } = await pool.query(
    `UPDATE items
     SET item_name = $1, category_id = $2, description = $3, location = $4, report_date = $5, report_type = $6, photo = $7
     WHERE id = $8
     RETURNING *`,
    [
      data.itemName,
      data.categoryId,
      data.description,
      data.location,
      data.reportDate,
      data.reportType,
      data.photo || null,
      id,
    ]
  );
  return mapRow(rows[0]);
}

async function updateStatus(id, status) {
  const { rows } = await pool.query('UPDATE items SET status = $1 WHERE id = $2 RETURNING *', [status, id]);
  return mapRow(rows[0]);
}

async function remove(id) {
  await pool.query('DELETE FROM claims WHERE item_id = $1', [id]);
  await pool.query('DELETE FROM items WHERE id = $1', [id]);
  return true;
}

module.exports = { findAll, findById, create, update, updateStatus, remove, mapRow };
