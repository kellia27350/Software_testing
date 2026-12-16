const pool = require('../db');

function mapRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    studentId: row.student_id,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at,
  };
}

async function create({ name, studentId, email, passwordHash, role = 'STUDENT' }) {
  const { rows } = await pool.query(
    `INSERT INTO users (name, student_id, email, password_hash, role)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [name, studentId, email, passwordHash, role]
  );
  return mapRow(rows[0]);
}

async function findByEmail(email) {
  const { rows } = await pool.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [email]);
  return mapRow(rows[0]);
}

async function findById(id) {
  const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
  return mapRow(rows[0]);
}

async function findByStudentId(studentId) {
  const { rows } = await pool.query(
    'SELECT * FROM users WHERE LOWER(student_id) = LOWER($1)',
    [studentId]
  );
  return mapRow(rows[0]);
}

async function findAll() {
  const { rows } = await pool.query('SELECT * FROM users ORDER BY id ASC');
  return rows.map(mapRow);
}

async function updateRole(id, role) {
  const { rows } = await pool.query('UPDATE users SET role = $1 WHERE id = $2 RETURNING *', [role, id]);
  return mapRow(rows[0]);
}

module.exports = { create, findByEmail, findById, findByStudentId, findAll, updateRole, mapRow };
