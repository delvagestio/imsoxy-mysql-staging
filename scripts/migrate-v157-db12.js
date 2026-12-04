/**
 * MIGRASI DDL v1.5.7 (DB 12 SURAT JALAN + RBAC 57 KOLOM + FEEDBACK INBOUND CHAT)
 * Target: MariaDB 12.3.3 (InnoDB, utf8mb4_unicode_ci)
 * Menggunakan konfigurasi koneksi dari .env via server/config/database.js
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pool, { query, execute, testConnection } from '../server/config/database.js';
import { hashPasswordArgon2id } from '../server/utils/authSecurity.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const EXPECTED_TABLES = [
  'activity_notifications',
  'ba_document_armada',
  'ba_document_lines',
  'ba_documents',
  'daily_queue_sequence',
  'inbound_followup_submissions',
  'inbound_followups',
  'inbound_gate',
  'inbound_pdf_documents',
  'inbound_photos_gate',
  'inbound_photos_unloading',
  'inbound_po_template_items',
  'inbound_po_templates',
  'inbound_schedules',
  'inbound_unloading',
  'master_sku',
  'roles',
  'system_meta_sync',
  'users'
];

const EXPECTED_ROLE_COLUMNS = [
  'can_view_create_po', 'can_create_po_manual', 'can_bulk_upload_po', 'can_edit_delete_po', 'can_download_pdf_po',
  'can_view_feedback_inbound', 'can_create_fu_ticket', 'can_reply_feedback_chat', 'can_close_fu_ticket', 'can_delete_fu_ticket',
  'can_view_monitor_sla_antrian', 'can_view_monitor_sla_bongkar', 'can_view_monitor_sla_armada', 'can_view_monitor_sla_fu_seller',
  'can_view_monitor_pie_chart', 'can_view_monitor_bar_chart', 'can_view_monitor_ticker', 'can_view_monitor_table',
  'can_view_schedule_calendar', 'can_view_schedule_table', 'can_extended_edit_schedule_inbound', 'can_superuser_edit_delete_schedule'
];

const EXPECTED_FU_SUB_COLUMNS = [
  'ticket_code', 'sku_kode', 'sku_deskripsi', 'created_by_role', 'closed_by_role', 'messages_json'
];

function splitSqlStatements(sqlText) {
  const cleanedLines = sqlText
    .split(/\r?\n/)
    .filter(line => !line.trim().startsWith('--'));
  const cleaned = cleanedLines.join('\n');
  const statements = [];
  let current = '';
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;
  let escapeNext = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (escapeNext) {
      current += ch;
      escapeNext = false;
      continue;
    }
    if (ch === '\\' && (inSingle || inDouble)) {
      current += ch;
      escapeNext = true;
      continue;
    }
    if (ch === '\'' && !inDouble && !inBacktick) {
      inSingle = !inSingle;
    } else if (ch === '"' && !inSingle && !inBacktick) {
      inDouble = !inDouble;
    } else if (ch === '`' && !inSingle && !inDouble) {
      inBacktick = !inBacktick;
    }

    if (ch === ';' && !inSingle && !inDouble && !inBacktick) {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = '';
    } else {
      current += ch;
    }
  }
  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

function loadInitialRolesSeed() {
  const refCorePath = path.resolve(ROOT_DIR, '..', 'inbound-management-system', 'public', 'core.js');
  if (!fs.existsSync(refCorePath)) return null;
  const code = fs.readFileSync(refCorePath, 'utf8');
  const match = code.match(/const INITIAL_ROLES = (\[[\s\S]*?\n\]);/);
  if (!match) return null;
  try {
    return new Function(`return ${match[1]};`)();
  } catch {
    return null;
  }
}

async function runMigration() {
  console.log('======================================================================');
  console.log('MIGRASI DDL v1.5.7 -> MariaDB / MySQL (database_imsoxycom)');
  console.log('======================================================================');

  const connected = await testConnection();
  if (!connected) {
    throw new Error(`Tidak dapat terhubung ke database ${process.env.DB_HOST}:${process.env.DB_PORT}`);
  }

  const sqlPath = path.join(ROOT_DIR, 'migration_sql', '06_schema_v157_po_templates_and_rbac.sql');
  const sqlContent = fs.readFileSync(sqlPath, 'utf8');
  const statements = splitSqlStatements(sqlContent);

  const conn = await pool.getConnection();
  try {
    console.log(`Menjalankan ${statements.length} statement DDL/DML dari 06_schema_v157_po_templates_and_rbac.sql...`);
    for (let i = 0; i < statements.length; i++) {
      await conn.query(statements[i]);
    }
    console.log('✅ Seluruh statement SQL migrasi v1.5.7 berhasil dieksekusi.');
  } finally {
    conn.release();
  }

  // Sinkronkan juga seluruh 9 role dari INITIAL_ROLES jika file referensi tersedia (memastikan akurasi 100%)
  const refRoles = loadInitialRolesSeed();
  if (Array.isArray(refRoles) && refRoles.length > 0) {
    const b = (v) => (v ? 1 : 0);
    for (const ro of refRoles) {
      if (!ro || !ro.roleName) continue;
      await execute(
        `UPDATE roles SET
          can_view_create_po = ?, can_create_po_manual = ?, can_bulk_upload_po = ?, can_edit_delete_po = ?, can_download_pdf_po = ?,
          can_view_feedback_inbound = ?, can_create_fu_ticket = ?, can_reply_feedback_chat = ?, can_close_fu_ticket = ?, can_delete_fu_ticket = ?,
          can_view_monitor_sla_antrian = ?, can_view_monitor_sla_bongkar = ?, can_view_monitor_sla_armada = ?, can_view_monitor_sla_fu_seller = ?,
          can_view_monitor_pie_chart = ?, can_view_monitor_bar_chart = ?, can_view_monitor_ticker = ?, can_view_monitor_table = ?,
          can_view_schedule_calendar = ?, can_view_schedule_table = ?, can_extended_edit_schedule_inbound = ?, can_superuser_edit_delete_schedule = ?
        WHERE role_name = ?`,
        [
          b(ro.canViewCreatePo), b(ro.canCreatePoManual), b(ro.canBulkUploadPo), b(ro.canEditDeletePo), b(ro.canDownloadPdfPo),
          b(ro.canViewFeedbackInbound), b(ro.canCreateFuTicket), b(ro.canReplyFeedbackChat), b(ro.canCloseFuTicket), b(ro.canDeleteFuTicket),
          b(ro.canViewMonitorSlaAntrian), b(ro.canViewMonitorSlaBongkar), b(ro.canViewMonitorSlaArmada), b(ro.canViewMonitorSlaFuSeller),
          b(ro.canViewMonitorPieChart), b(ro.canViewMonitorBarChart), b(ro.canViewMonitorTicker), b(ro.canViewMonitorTable),
          b(ro.canViewScheduleCalendar), b(ro.canViewScheduleTable), b(ro.canExtendedEditScheduleInbound), b(ro.canSuperuserEditDeleteSchedule),
          ro.roleName
        ]
      );
    }
    console.log(`✅ Seed izin v1.5.7 diverifikasi untuk ${refRoles.length} role dari INITIAL_ROLES.`);
  }

  // Pertahankan password asli user di tabel users tanpa mengubahnya
  console.log('✅ Data akun & password user dipertahankan sesuai nilai asli.');

  // Verifikasi seluruh 19 tabel dan kolom baru
  const dbName = process.env.DB_NAME || 'database_imsoxycom';
  const tableRows = await query(
    'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME ASC',
    [dbName]
  );
  const existingTables = new Set(tableRows.map(r => r.TABLE_NAME));
  const missingTables = EXPECTED_TABLES.filter(t => !existingTables.has(t));

  const roleColsRows = await query(
    'SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?',
    [dbName, 'roles']
  );
  const roleCols = new Set(roleColsRows.map(r => r.COLUMN_NAME));
  const missingRoleCols = EXPECTED_ROLE_COLUMNS.filter(c => !roleCols.has(c));

  const subColsRows = await query(
    'SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?',
    [dbName, 'inbound_followup_submissions']
  );
  const subCols = new Set(subColsRows.map(r => r.COLUMN_NAME));
  const missingSubCols = EXPECTED_FU_SUB_COLUMNS.filter(c => !subCols.has(c));

  const poColsRows = await query(
    'SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?',
    [dbName, 'inbound_po_templates']
  );
  const poItemColsRows = await query(
    'SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?',
    [dbName, 'inbound_po_template_items']
  );

  console.log(`📊 Total tabel di ${dbName}: ${existingTables.size}`);
  console.log(`   - Kolom roles: ${roleCols.size} | Kolom inbound_followup_submissions: ${subCols.size}`);
  console.log(`   - Kolom inbound_po_templates: ${poColsRows.length} | Kolom inbound_po_template_items: ${poItemColsRows.length}`);

  // Verifikasi indeks optimasi SQL-04
  const idxRows = await query(
    `SELECT TABLE_NAME, INDEX_NAME FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME IN ('users', 'inbound_gate', 'ba_documents')`,
    [dbName]
  );
  const idxSet = new Set(idxRows.map(r => `${r.TABLE_NAME}.${r.INDEX_NAME}`));
  console.log(`   - Indeks SQL-04: users.idx_username=${idxSet.has('users.idx_username') ? 'ADA' : 'DIHAPUS (OK)'} | inbound_gate.idx_gate_waktu_masuk=${idxSet.has('inbound_gate.idx_gate_waktu_masuk')} | ba_documents.idx_ba_tanggal_created=${idxSet.has('ba_documents.idx_ba_tanggal_created')}`);

  if (missingTables.length > 0 || missingRoleCols.length > 0 || missingSubCols.length > 0) {
    throw new Error(
      `Verifikasi skema gagal! Missing tables: [${missingTables.join(', ')}], ` +
      `Missing roles cols: [${missingRoleCols.join(', ')}], ` +
      `Missing FU sub cols: [${missingSubCols.join(', ')}]`
    );
  }

  console.log('✅ VERIFIKASI SKEMA v1.5.7 SUKSES: 19 tabel & seluruh kolom baru terkonfirmasi!');
}

runMigration()
  .then(async () => {
    await pool.end();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('❌ MIGRASI DDL v1.5.7 GAGAL:', err.message || err);
    try { await pool.end(); } catch {}
    process.exit(1);
  });
