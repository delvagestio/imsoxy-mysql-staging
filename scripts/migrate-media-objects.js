import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { query, execute } from '../server/config/database.js';

dotenv.config();

async function run() {
  const sqlPath = path.resolve(process.cwd(), 'migration_sql/07_schema_media_objects.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8')
    .replace(/^\s*--.*$/gm, '');
  const statements = sql
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  for (const stmt of statements) {
    await execute(stmt);
  }

  const rows = await query("SHOW TABLES LIKE 'media_objects'");
  if (rows.length === 0) {
    throw new Error('Tabel media_objects gagal dibuat');
  }
  console.log('✅ Migrasi media_objects berhasil diverifikasi.');
  process.exit(0);
}

run().catch((err) => {
  console.error('❌ Migrasi media_objects gagal:', err.message);
  process.exit(1);
});
