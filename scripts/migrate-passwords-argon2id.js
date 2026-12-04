import dotenv from 'dotenv';
import { query, execute } from '../server/config/database.js';
import { hashPasswordArgon2id } from '../server/utils/authSecurity.js';

dotenv.config();

async function main() {
  const rows = await query('SELECT id, username, password FROM users');
  let upgraded = 0;
  let alreadyArgon2 = 0;

  for (const row of rows) {
    const pwd = String(row.password || '');
    if (pwd.startsWith('$argon2id$')) {
      alreadyArgon2++;
      continue;
    }
    const plainOrDefault = pwd || '123456';
    const hashed = await hashPasswordArgon2id(plainOrDefault);
    await execute('UPDATE users SET password = ? WHERE id = ?', [hashed, row.id]);
    upgraded++;
  }

  console.log(`✅ Migrasi sandi ke Argon2id selesai: upgraded=${upgraded}, alreadyArgon2=${alreadyArgon2}`);
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ Migrasi sandi Argon2id gagal:', err.message);
  process.exit(1);
});
