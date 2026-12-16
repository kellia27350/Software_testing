const pool = require('../db');

function mapRow(row) {
  if (!row) return null;
  return { id: row.id, name: row.name };
}

async function findAll() {
  const { rows } = await pool.query('SELECT * FROM categories ORDER BY id ASC');
  return rows.map(mapRow);
}

async function findById(id) {
  const { rows } = await pool.query('SELECT * FROM categories WHERE id = $1', [id]);
  return mapRow(rows[0]);
}

async function findByName(name) {
  const { rows } = await pool.query('SELECT * FROM categories WHERE LOWER(name) = LOWER($1)', [name]);
  return mapRow(rows[0]);
}

module.exports = { findAll, findById, findByName, mapRow };
