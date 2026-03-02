import { pool } from './src/config/database.js';

const VALID_ROLES = ['admin', 'user'];

function showHelp() {
  console.log(`
📋 Công cụ quản lý quyền người dùng
=====================================

Cú pháp:
  node set_admin.js set <email> <role>    Set role cho user
  node set_admin.js list                  Hiện danh sách admin
  node set_admin.js list-all              Hiện tất cả tài khoản

Role hợp lệ: ${VALID_ROLES.join(', ')}

Ví dụ:
  node set_admin.js set admin@gmail.com admin
  node set_admin.js set admin@gmail.com user
  node set_admin.js list
  node set_admin.js list-all
`);
  process.exit(0);
}

async function setRole(email, role) {
  if (!email) {
    console.error('❌ Thiếu email. Dùng: node set_admin.js set <email> <role>');
    process.exit(1);
  }
  if (!role || !VALID_ROLES.includes(role)) {
    console.error(`❌ Role không hợp lệ: "${role}". Chỉ chấp nhận: ${VALID_ROLES.join(', ')}`);
    process.exit(1);
  }

  const res = await pool.query(
    'UPDATE users SET role = $1, updated_at = CURRENT_TIMESTAMP WHERE email = $2 RETURNING id, email, name, role',
    [role, email]
  );

  if (res.rowCount === 0) {
    console.log(`⚠️  Không tìm thấy tài khoản với email: ${email}`);
  } else {
    const u = res.rows[0];
    console.log(`✅ Đã set role "${role}" cho ${u.name} (${u.email})`);
  }
}

async function listAdmins() {
  const res = await pool.query(
    "SELECT id, email, name, role, created_at FROM users WHERE role = 'admin' ORDER BY created_at ASC"
  );

  if (res.rowCount === 0) {
    console.log('📭 Không có tài khoản admin nào.');
  } else {
    console.log(`\n👑 Danh sách Admin (${res.rowCount} tài khoản):`);
    console.log('─'.repeat(60));
    res.rows.forEach((u, i) => {
      console.log(`  ${i + 1}. ${u.name} — ${u.email} (ID: ${u.id})`);
    });
    console.log('─'.repeat(60));
  }
}

async function listAll() {
  const res = await pool.query(
    'SELECT id, email, name, role, is_premium, created_at FROM users ORDER BY created_at ASC'
  );

  if (res.rowCount === 0) {
    console.log('📭 Không có tài khoản nào trong hệ thống.');
  } else {
    console.log(`\n📋 Tất cả tài khoản (${res.rowCount}):`);
    console.log('─'.repeat(70));
    res.rows.forEach((u, i) => {
      const badge = u.role === 'admin' ? '👑' : '👤';
      const premium = u.is_premium ? ' ⭐Premium' : '';
      console.log(`  ${i + 1}. ${badge} ${u.name} — ${u.email} (role: ${u.role}${premium}, ID: ${u.id})`);
    });
    console.log('─'.repeat(70));
  }
}

async function main() {
  const args = process.argv.slice(2);
  const command = args[0];

  try {
    switch (command) {
      case 'set':
        await setRole(args[1], args[2]);
        break;
      case 'list':
        await listAdmins();
        break;
      case 'list-all':
        await listAll();
        break;
      default:
        showHelp();
    }
  } catch (err) {
    console.error('❌ Lỗi:', err.message);
  }
  process.exit(0);
}

main();
