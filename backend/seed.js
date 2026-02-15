require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('./config/db');

async function seed() {
  const hash = await bcrypt.hash('admin123', 10);
  await db.execute(
    'INSERT INTO users (email, password_hash, name, role) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)',
    ['admin@campus.edu', hash, 'System Admin', 'Admin']
  ).catch(() => {});
  console.log('Default admin: admin@campus.edu / admin123');
  process.exit(0);
}
seed();
