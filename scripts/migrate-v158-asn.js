import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../server/config/bootEnv.js';
import pool from '../server/config/database.js';
import { logger } from '../server/utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SQL_PATH = path.resolve(__dirname, '../migration_sql/10_schema_inbound_asn.sql');

export function splitSqlStatements(sqlText) {
  return sqlText
    .split(/;\s*(?:\r?\n|$)/)
    .map((stmt) =>
      stmt
        .split(/\r?\n/)
        .filter((line) => !line.trim().startsWith('--'))
        .join('\n')
        .trim()
    )
    .filter(Boolean);
}

export async function runAsnMigration(connection = pool) {
  const rawSql = fs.readFileSync(SQL_PATH, 'utf8');
  const statements = splitSqlStatements(rawSql);
  for (const stmt of statements) {
    await connection.query(stmt);
  }
  return { statementsExecuted: statements.length, sqlPath: SQL_PATH };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  runAsnMigration()
    .then((result) => {
      logger.info(result, 'Migrasi 10_schema_inbound_asn.sql selesai dijalankan');
      return pool.end();
    })
    .catch(async (err) => {
      logger.error({ err: err.message }, 'Gagal menjalankan migrasi 10_schema_inbound_asn.sql');
      await pool.end().catch(() => {});
      process.exit(1);
    });
}
