require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../db');

// Fictional seed accounts that match the test plan (Section 7).
const SEED_USERS = [
  { name: 'Test Student', studentId: 'TEST001', email: 'student.test@example.com', password: 'Pass@2026', role: 'STUDENT' },
  { name: 'Another Student', studentId: 'TEST002', email: 'another.test@example.com', password: 'Pass@2026', role: 'STUDENT' },
  { name: 'Campus Admin', studentId: 'ADMIN01', email: 'admin.test@example.com', password: 'Admin@2026', role: 'ADMIN' },
];

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set. Run npm run db:init first and set backend/.env.');
    process.exit(1);
  }
  const rounds = Number(process.env.BCRYPT_ROUNDS) || 10;
  for (const user of SEED_USERS) {
    const hash = await bcrypt.hash(user.password, rounds);
    await pool.query(
      `INSERT INTO users (name, student_id, email, password_hash, role)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO NOTHING`,
      [user.name, user.studentId, user.email.toLowerCase(), hash, user.role]
    );
  }
  console.log('Seed accounts are ready:');
  for (const user of SEED_USERS) {
    console.log(`- ${user.role}: ${user.email} / ${user.password}`);
  }
}

main()
  .catch((error) => {
    console.error('Seeding failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
