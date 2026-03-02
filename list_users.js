import { pool } from './src/config/database.js';

async function listUsers() {
  try {
    const res = await pool.query("SELECT id, email, role FROM users");
    console.table(res.rows);
    process.exit(0);
  } catch (err) {
    console.error('Lỗi:', err);
    process.exit(1);
  }
}

listUsers();
