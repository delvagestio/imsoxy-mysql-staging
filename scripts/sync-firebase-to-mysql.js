/**
 * SINKRONISASI INKREMENTAL / DELTA DARI 12-CLUSTER FIREBASE KE MYSQL (database_imsoxycom)
 * HANYA menyinkronkan penambahan data baru dan perubahan (updates) saja.
 * Mendukung dekripsi E2EE (AES-256-GCM + gzip) via IMS_WDK_B64 / FIREBASE_WDK_B64 serta
 * payload plaintext secara transparan, dan menerapkan aturan skip ketat updatedAtMs.
 */

import crypto from 'crypto';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import path from 'path';
import pool, { query, withTransaction, testConnection } from '../server/config/database.js';
import { hashPasswordArgon2id } from '../server/utils/authSecurity.js';
import { formatDateSql as formatDate, formatDateTimeSql as formatDateTime } from '../server/utils/sqlDate.js';

const CLUSTERS = {
  db1: 'https://ims-oxy-db1-gate-default-rtdb.asia-southeast1.firebasedatabase.app',
  db2: 'https://ims-oxy-db2-auth-default-rtdb.asia-southeast1.firebasedatabase.app',
  db3: 'https://ims-oxy-db3-unloading-default-rtdb.asia-southeast1.firebasedatabase.app',
  db4: 'https://ims-oxy-db4-fotogate-default-rtdb.asia-southeast1.firebasedatabase.app',
  db5: 'https://ims-oxy-db5-fotobongkar-default-rtdb.asia-southeast1.firebasedatabase.app',
  db6: 'https://ims-oxy-db6-inbdtl-default-rtdb.asia-southeast1.firebasedatabase.app',
  db7: 'https://ims-oxy-db7-notifikasi-default-rtdb.asia-southeast1.firebasedatabase.app',
  db8: 'https://ims-oxy-db8-mastersku-default-rtdb.asia-southeast1.firebasedatabase.app',
  db9: 'https://ims-oxy-db9-scheduleinb-default-rtdb.asia-southeast1.firebasedatabase.app',
  db10: 'https://ims-oxy-db10-uploadsjpdf-default-rtdb.asia-southeast1.firebasedatabase.app',
  db11: 'https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app',
  db12: 'https://ims-oxy-db12-createpo-default-rtdb.asia-southeast1.firebasedatabase.app'
};

// ============================================================================
// NODE E2EE DECRYPTION HELPER (Kompatibel dengan public/crypto-engine.js v2)
// ============================================================================
function decodeBase64Any(b64u) {
  const clean = String(b64u || '').trim().replace(/-/g, '+').replace(/_/g, '/');
  if (!clean) return Buffer.alloc(0);
  const padLen = (4 - (clean.length % 4)) % 4;
  return Buffer.from(clean + '='.repeat(padLen), 'base64');
}

let cachedWdkBuffer;
function getWdkKeyBuffer() {
  if (cachedWdkBuffer !== undefined) return cachedWdkBuffer;
  const rawB64 = process.env.IMS_WDK_B64 || process.env.FIREBASE_WDK_B64 || '';
  if (!rawB64) {
    cachedWdkBuffer = null;
    return null;
  }
  try {
    const buf = decodeBase64Any(rawB64);
    if (buf.length !== 32) {
      console.warn(`⚠️ [E2EE] Panjang WDK tidak valid (${buf.length} byte, harus 32 byte). Envelope terenkripsi akan dilewati.`);
      cachedWdkBuffer = null;
      return null;
    }
    cachedWdkBuffer = buf;
    return buf;
  } catch (err) {
    console.warn('⚠️ [E2EE] Gagal decode WDK Base64:', err.message);
    cachedWdkBuffer = null;
    return null;
  }
}

function isEncryptedEnvelope(val) {
  return Boolean(
    val &&
    typeof val === 'object' &&
    Number(val._oxyEnc) >= 1 &&
    typeof val.iv === 'string' &&
    typeof val.ct === 'string'
  );
}

function decryptEnvelope(val, contextLabel = '') {
  if (!isEncryptedEnvelope(val)) return val;
  const wdkKey = getWdkKeyBuffer();
  if (!wdkKey) {
    console.warn(`⚠️ [E2EE] Envelope terkunci dilewati (${contextLabel || 'node'}): IMS_WDK_B64 / FIREBASE_WDK_B64 belum diset.`);
    return null;
  }
  try {
    const iv = decodeBase64Any(val.iv);
    const ctFull = decodeBase64Any(val.ct);
    if (ctFull.length < 16) {
      console.warn(`⚠️ [E2EE] Ciphertext tidak valid (${contextLabel || 'node'}), dilewati.`);
      return null;
    }
    const ciphertext = ctFull.subarray(0, ctFull.length - 16);
    const authTag = ctFull.subarray(ctFull.length - 16);
    const decipher = crypto.createDecipheriv('aes-256-gcm', wdkKey, iv);
    decipher.setAuthTag(authTag);
    let plainBuf = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    if (val.comp === 'gzip') {
      plainBuf = zlib.gunzipSync(plainBuf);
    }
    return JSON.parse(plainBuf.toString('utf8'));
  } catch (err) {
    console.warn(`⚠️ [E2EE] Gagal dekripsi envelope (${contextLabel || 'node'}), dilewati:`, err.message);
    return null;
  }
}

function decryptCollection(rawVal, contextLabel = '') {
  if (rawVal === null || rawVal === undefined) return rawVal;
  if (isEncryptedEnvelope(rawVal)) {
    return decryptEnvelope(rawVal, contextLabel);
  }
  if (Array.isArray(rawVal)) {
    const outArr = [];
    for (let i = 0; i < rawVal.length; i++) {
      const item = rawVal[i];
      if (isEncryptedEnvelope(item)) {
        const dec = decryptEnvelope(item, `${contextLabel}[${i}]`);
        if (dec !== null) outArr.push(dec);
      } else {
        outArr.push(item);
      }
    }
    return outArr;
  }
  if (typeof rawVal === 'object') {
    const outObj = {};
    for (const [k, v] of Object.entries(rawVal)) {
      if (isEncryptedEnvelope(v)) {
        const dec = decryptEnvelope(v, `${contextLabel}.${k}`);
        if (dec !== null) outObj[k] = dec;
      } else {
        outObj[k] = v;
      }
    }
    return outObj;
  }
  return rawVal;
}

// ============================================================================
// DELTA SKIP & FORMAT HELPERS
// ============================================================================
function shouldSkipByUpdatedAt(existingUpdatedAtMs, remoteUpdatedAtMs) {
  const localMs = Number(existingUpdatedAtMs) || 0;
  const remoteMs = Number(remoteUpdatedAtMs) || 0;
  return remoteMs > 0 && localMs >= remoteMs;
}

function formatToJsonString(val) {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed) || (typeof parsed === 'object' && parsed !== null)) {
        return trimmed;
      }
      return JSON.stringify([String(parsed)]);
    } catch {
      const arr = trimmed.split(',').map(s => s.trim()).filter(Boolean);
      return arr.length > 0 ? JSON.stringify(arr) : null;
    }
  }
  if (Array.isArray(val) || typeof val === 'object') {
    return JSON.stringify(val);
  }
  return JSON.stringify([String(val)]);
}

function parseJsonArraySafe(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean);
  if (typeof raw === 'object') return Object.values(raw).filter(Boolean);
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed.filter(Boolean);
      if (parsed && typeof parsed === 'object') return Object.values(parsed).filter(Boolean);
    } catch {
      return [trimmed];
    }
  }
  return [];
}

function normalizeFuMessageForSync(m, idx, fallbackTicketId, fallbackRecordId) {
  const msgId = String(m.messageId || m.id || `MSG-${idx + 1}`);
  const msgText = String(m.messageText ?? m.text ?? m.catatan ?? '');
  const photos = parseJsonArraySafe(m.photos);
  return {
    id: msgId,
    messageId: msgId,
    ticketId: String(m.ticketId || fallbackTicketId || ''),
    recordId: String(m.recordId || fallbackRecordId || ''),
    senderName: String(m.senderName || m.pengirim || 'Petugas'),
    senderUsername: String(m.senderUsername || ''),
    senderRole: String(m.senderRole || 'QC Inbound'),
    text: msgText,
    messageText: msgText,
    hasPhotos: Boolean(m.hasPhotos || photos.length > 0),
    photoCount: photos.length || Number(m.photoCount) || 0,
    photos,
    createdAt: String(m.createdAt || m.waktu || ''),
    createdAtMs: Number(m.createdAtMs) || 0,
    isSystemEvent: Boolean(m.isSystemEvent),
    eventType: String(m.eventType || '')
  };
}

// ============================================================================
// MAPPING 57 KOLOM RBAC v1.5.7
// ============================================================================
const ROLE_COLUMN_PAIRS = [
  ['is_system', 'isSystem'],
  ['can_verify_ba_inbound', 'canVerifyBaInbound'],
  ['can_receive_gate_in_speaker_alert', 'canReceiveGateInSpeakerAlert'],
  ['can_input_inbound', 'canInputInbound'],
  ['can_view_pending', 'canViewPending'],
  ['can_edit_active_vehicle', 'canEditActiveVehicle'],
  ['can_edit_active_vehicle_photo', 'canEditActiveVehiclePhoto'],
  ['can_delete_active_vehicle', 'canDeleteActiveVehicle'],
  ['can_view_unloading', 'canViewUnloading'],
  ['can_input_qc_photos', 'canInputQcPhotos'],
  ['can_process_unloading', 'canProcessUnloading'],
  ['can_input_qc_brand_palet', 'canInputQcBrandPalet'],
  ['can_input_admin_pcs_koli', 'canInputAdminPcsKoli'],
  ['can_input_sj_do', 'canInputSjDo'],
  ['can_upload_pdf_sj_do', 'canUploadPdfSjDo'],
  ['can_action_fu_seller', 'canActionFuSeller'],
  ['can_input_sla_reason', 'canInputSlaReason'],
  ['can_export_pdf', 'canExportPdf'],
  ['can_export_csv', 'canExportCsv'],
  ['can_view_monitoring', 'canViewMonitoring'],
  ['can_view_monitor_metrics', 'canViewMonitorMetrics'],
  ['can_view_monitor_sla_antrian', 'canViewMonitorSlaAntrian'],
  ['can_view_monitor_sla_bongkar', 'canViewMonitorSlaBongkar'],
  ['can_view_monitor_sla_armada', 'canViewMonitorSlaArmada'],
  ['can_view_monitor_sla_fu_seller', 'canViewMonitorSlaFuSeller'],
  ['can_view_monitor_pie_chart', 'canViewMonitorPieChart'],
  ['can_view_monitor_bar_chart', 'canViewMonitorBarChart'],
  ['can_view_monitor_ticker', 'canViewMonitorTicker'],
  ['can_view_monitor_table', 'canViewMonitorTable'],
  ['can_delete_inbound_data', 'canDeleteInboundData'],
  ['can_manage_ba_inbound', 'canManageBaInbound'],
  ['can_manage_ba_tolakan', 'canManageBaTolakan'],
  ['can_manage_users', 'canManageUsers'],
  ['can_manage_roles', 'canManageRoles'],
  ['can_manage_cloud_db', 'canManageCloudDb'],
  ['can_force_db_2ways', 'canForceDb2Ways'],
  ['can_manage_master_sku', 'canManageMasterSku'],
  ['can_input_schedule_inbound', 'canInputScheduleInbound'],
  ['can_view_schedule_inbound', 'canViewScheduleInbound'],
  ['can_view_schedule_calendar', 'canViewScheduleCalendar'],
  ['can_view_schedule_table', 'canViewScheduleTable'],
  ['can_edit_schedule_inbound', 'canEditScheduleInbound'],
  ['can_delete_schedule_inbound', 'canDeleteScheduleInbound'],
  ['can_reschedule_inbound', 'canRescheduleInbound'],
  ['can_extended_edit_schedule_inbound', 'canExtendedEditScheduleInbound'],
  ['can_superuser_edit_delete_schedule', 'canSuperuserEditDeleteSchedule'],
  ['can_view_create_po', 'canViewCreatePo'],
  ['can_create_po_manual', 'canCreatePoManual'],
  ['can_bulk_upload_po', 'canBulkUploadPo'],
  ['can_edit_delete_po', 'canEditDeletePo'],
  ['can_download_pdf_po', 'canDownloadPdfPo'],
  ['can_view_feedback_inbound', 'canViewFeedbackInbound'],
  ['can_create_fu_ticket', 'canCreateFuTicket'],
  ['can_reply_feedback_chat', 'canReplyFeedbackChat'],
  ['can_close_fu_ticket', 'canCloseFuTicket'],
  ['can_delete_fu_ticket', 'canDeleteFuTicket']
];

async function fetchJson(url, retries = 4) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) {
        if ((res.status === 429 || res.status >= 500) && attempt < retries) {
          await new Promise(r => setTimeout(r, 800 * attempt));
          continue;
        }
        console.warn(`⚠️ HTTP ${res.status} saat fetch ${url}`);
        return null;
      }
      return await res.json();
    } catch (err) {
      if (attempt < retries) {
        await new Promise(r => setTimeout(r, 800 * attempt));
      } else {
        console.error(`Fetch error ${url}:`, err.message);
        return null;
      }
    }
  }
}

async function syncAll() {
  console.log('======================================================================');
  console.log('SINKRONISASI INKREMENTAL / DELTA: 12-CLUSTER FIREBASE -> MYSQL');
  console.log('Database Target: database_imsoxycom (Strict Delta & E2EE Ready)');
  console.log('======================================================================\n');

  const ok = await testConnection();
  if (!ok) {
    throw new Error(`Koneksi ke MySQL (${process.env.DB_HOST}:${process.env.DB_PORT}) gagal.`);
  }

  // 0. Ambil metadata sync terakhir dari MySQL
  const metaSyncRows = await query('SELECT module, updated_at_ms FROM system_meta_sync');
  const metaSyncMap = new Map(metaSyncRows.map(r => [r.module, Number(r.updated_at_ms) || 0]));

  const stats = {
    gateNew: 0, gateUpdated: 0,
    unlNew: 0, unlUpdated: 0,
    schedNew: 0, schedUpdated: 0,
    photosGateNew: 0, photosGateUpdated: 0,
    photosUnlNew: 0, photosUnlUpdated: 0,
    pdfNew: 0, pdfUpdated: 0,
    baNew: 0, baUpdated: 0,
    notifNew: 0,
    usersNew: 0, usersUpdated: 0,
    rolesNew: 0, rolesUpdated: 0,
    skuNew: 0, skuUpdated: 0,
    fuNew: 0, fuUpdated: 0,
    poNew: 0, poUpdated: 0,
    deletedCleaned: 0
  };

  const changedGateIds = new Set();
  const changedUnlIds = new Set();

  // ------------------------------------------------------------------
  // 1. DB 1: GATE & META COORDINATOR
  // ------------------------------------------------------------------
  console.log('[1/12] Memeriksa DB 1 (Gate, Sequence & Meta Coordinator)...');
  const meta1Raw = await fetchJson(`${CLUSTERS.db1}/oxygen_bekasi/meta.json`);
  const meta1 = decryptEnvelope(meta1Raw, 'db1/meta');

  if (meta1) {
    if (meta1.maxDailySeqDate) {
      await query(
        `INSERT INTO daily_queue_sequence (tanggal, last_sequence)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE last_sequence = GREATEST(last_sequence, VALUES(last_sequence))`,
        [formatDate(meta1.maxDailySeqDate), meta1.maxDailySeqVal || 0]
      );
    }

    if (Array.isArray(meta1.deletedIds) && meta1.deletedIds.length > 0) {
      for (const delId of meta1.deletedIds) {
        if (!delId) continue;
        const resGate = await query('DELETE FROM inbound_gate WHERE id = ?', [delId]);
        await query('DELETE FROM inbound_unloading WHERE inbound_id = ?', [delId]);
        await query('DELETE FROM inbound_photos_gate WHERE inbound_id = ?', [delId]);
        await query('DELETE FROM inbound_photos_unloading WHERE inbound_id = ?', [delId]);
        await query('DELETE FROM inbound_pdf_documents WHERE inbound_id = ?', [delId]);
        if (resGate.affectedRows > 0) {
          stats.deletedCleaned++;
          console.log(`  [-] Menghapus record terhapus di Cloud: ${delId}`);
        }
      }
    }
  }

  const lastGateMs = metaSyncMap.get('GATE_COORDINATOR') || 0;
  const cloudGateMs = Number(meta1?.gateUpdatedAt || meta1?.queuesUpdatedAt) || 0;
  const myGate = await query('SELECT id, status, updated_at_ms, waktu_keluar, has_foto_keluar FROM inbound_gate');
  const myGateMap = new Map(myGate.map(r => [r.id, r]));
  const maxMyGateMs = myGate.reduce((mx, r) => Math.max(mx, Number(r.updated_at_ms) || 0), 0);
  const fbGateShallow = await fetchJson(`${CLUSTERS.db1}/oxygen_bekasi/queues_gate.json?shallow=true`) || {};
  const fbGateKeys = Object.keys(fbGateShallow);
  const hasMissingGate = fbGateKeys.some(k => !myGateMap.has(k));

  let queuesGateDecrypted = null;

  if (!hasMissingGate && cloudGateMs > 0 && lastGateMs > 0 && cloudGateMs <= lastGateMs && cloudGateMs <= maxMyGateMs) {
    console.log('  -> Gate tidak ada perubahan (Meta timestamp <= lastSyncedMs, Bandwidth Saved).');
  } else {
    const queuesGateRaw = await fetchJson(`${CLUSTERS.db1}/oxygen_bekasi/queues_gate.json`);
    queuesGateDecrypted = decryptCollection(queuesGateRaw, 'db1/queues_gate');

    if (queuesGateDecrypted && typeof queuesGateDecrypted === 'object') {
      for (const [key, r] of Object.entries(queuesGateDecrypted)) {
        if (!r || typeof r !== 'object') continue;
        const recId = r.id || key;
        if (!recId) continue;
        const existing = myGateMap.get(recId);
        const isNew = !existing;
        if (!isNew && shouldSkipByUpdatedAt(existing.updated_at_ms, r.updatedAtMs)) {
          continue;
        }
        const remoteMs = Number(r.updatedAtMs) || 0;
        const localMs = Number(existing?.updated_at_ms) || 0;
        const isChanged = existing && (
          (remoteMs > 0 && remoteMs > localMs) ||
          (remoteMs === 0 && (
            String(existing.status) !== String(r.status || 'Masuk') ||
            (!existing.waktu_keluar && r.waktuKeluar) ||
            (Boolean(existing.has_foto_keluar) !== Boolean(r.hasFotoKeluar))
          ))
        );

        if (isNew || isChanged) {
          changedGateIds.add(recId);
          await query(
            `INSERT INTO inbound_gate (
              id, no_antrian, tanggal, no_polisi, tipe_kendaraan, nama_driver, no_hp_driver,
              nama_supplier, status, waktu_masuk, security_masuk, waktu_keluar, security_keluar,
              catatan, schedule_id, has_foto_masuk, has_foto_keluar, created_at_ms, updated_at_ms
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
              no_antrian = VALUES(no_antrian),
              tanggal = VALUES(tanggal),
              no_polisi = VALUES(no_polisi),
              tipe_kendaraan = VALUES(tipe_kendaraan),
              nama_driver = VALUES(nama_driver),
              no_hp_driver = VALUES(no_hp_driver),
              nama_supplier = VALUES(nama_supplier),
              status = VALUES(status),
              waktu_masuk = VALUES(waktu_masuk),
              security_masuk = VALUES(security_masuk),
              waktu_keluar = VALUES(waktu_keluar),
              security_keluar = VALUES(security_keluar),
              catatan = VALUES(catatan),
              schedule_id = VALUES(schedule_id),
              has_foto_masuk = VALUES(has_foto_masuk),
              has_foto_keluar = VALUES(has_foto_keluar),
              created_at_ms = VALUES(created_at_ms),
              updated_at_ms = VALUES(updated_at_ms)`,
            [
              recId,
              r.noAntrian || '001',
              formatDate(r.tanggal),
              r.noPolisi || '-',
              r.tipeKendaraan || '-',
              r.namaDriver || '-',
              r.noHpDriver || null,
              r.namaSupplier || '-',
              r.status || 'Masuk',
              formatDateTime(r.waktuMasuk),
              r.securityMasuk || null,
              formatDateTime(r.waktuKeluar),
              r.securityKeluar || null,
              r.catatan || null,
              r.scheduleId || null,
              r.hasFotoMasuk ? 1 : 0,
              r.hasFotoKeluar ? 1 : 0,
              r.createdAtMs || null,
              r.updatedAtMs || null
            ]
          );
          if (isNew) {
            stats.gateNew++;
            console.log(`  [+] Gate Baru: ${recId} (${r.noPolisi} - ${r.namaSupplier} [${r.status}])`);
          } else {
            stats.gateUpdated++;
            console.log(`  [*] Gate Diperbarui: ${recId} (${r.noPolisi} -> ${r.status})`);
          }
        }
      }
    }
  }

  // ------------------------------------------------------------------
  // 2. DB 2: ROLES (57 KOLOM) & USERS
  // ------------------------------------------------------------------
  console.log('\n[2/12] Memeriksa DB 2 (Roles 57-kolom & Users)...');
  const lastRolesMs = metaSyncMap.get('ROLES') || 0;
  const cloudRolesMs = Number(meta1?.rolesUpdatedAt) || 0;

  if (cloudRolesMs > lastRolesMs || lastRolesMs === 0) {
    const rolesRaw = await fetchJson(`${CLUSTERS.db2}/oxygen_bekasi/roles.json`);
    const rolesDec = decryptCollection(rolesRaw, 'db2/roles');
    if (rolesDec) {
      const roles = Array.isArray(rolesDec) ? rolesDec : Object.values(rolesDec);
      const myRoleRows = await query('SELECT * FROM roles');
      const myRoleMap = new Map(myRoleRows.map(row => [row.role_name, row]));

      const allDbCols = ['role_name', ...ROLE_COLUMN_PAIRS.map(([dbCol]) => dbCol)];
      const placeholders = allDbCols.map(() => '?').join(', ');
      const updateClauses = ROLE_COLUMN_PAIRS.map(([dbCol]) => `${dbCol} = VALUES(${dbCol})`).join(', ');
      const roleUpsertSql = `INSERT INTO roles (${allDbCols.join(', ')}) VALUES (${placeholders}) ON DUPLICATE KEY UPDATE ${updateClauses}`;

      for (const ro of roles) {
        if (!ro || typeof ro !== 'object') continue;
        const roleName = String(ro.roleName || ro.name || '').trim();
        if (!roleName) continue;

        const existing = myRoleMap.get(roleName);
        const isNew = !existing;
        const resolveFlag = (dbCol, jsKey) => {
          if (ro[jsKey] !== undefined) return ro[jsKey] ? 1 : 0;
          if (existing && existing[dbCol] !== undefined) return existing[dbCol] ? 1 : 0;
          return 0;
        };
        const values = [roleName, ...ROLE_COLUMN_PAIRS.map(([dbCol, jsKey]) => resolveFlag(dbCol, jsKey))];
        const isChanged = existing && ROLE_COLUMN_PAIRS.some(([dbCol, jsKey]) => {
          const curVal = existing[dbCol] ? 1 : 0;
          const nextVal = resolveFlag(dbCol, jsKey);
          return curVal !== nextVal;
        });

        if (isNew || isChanged) {
          await query(roleUpsertSql, values);
          if (isNew) {
            stats.rolesNew++;
            console.log(`  [+] Role Baru: ${roleName}`);
          } else {
            stats.rolesUpdated++;
            console.log(`  [*] Role Diperbarui: ${roleName}`);
          }
        }
      }
    }
  } else {
    console.log('  -> Roles tidak ada perubahan (Dilewati, Bandwidth Saved).');
  }

  const lastUsersMs = metaSyncMap.get('USERS') || 0;
  const cloudUsersMs = Number(meta1?.usersUpdatedAt) || 0;

  if (cloudUsersMs > lastUsersMs || lastUsersMs === 0) {
    const usersRaw = await fetchJson(`${CLUSTERS.db2}/oxygen_bekasi/users.json`);
    const usersDec = decryptCollection(usersRaw, 'db2/users');
    const myUsersRows = await query('SELECT username, role, full_name, email, phone, gender, department, is_active FROM users');
    const myUsersMap = new Map(myUsersRows.map(u => [u.username, u]));

    if (usersDec) {
      const users = Array.isArray(usersDec) ? usersDec : Object.values(usersDec);
      for (const u of users) {
        if (!u || !u.username) continue;
        const existing = myUsersMap.get(u.username);
        const isNew = !existing;
        const nextFullName = u.fullName || u.username;
        const nextRole = u.role || 'Superuser';
        const nextActive = u.isActive !== false ? 1 : 0;
        const isChanged = existing && (
          existing.role !== nextRole ||
          existing.full_name !== nextFullName ||
          (existing.is_active === 1 ? 1 : 0) !== nextActive ||
          (existing.email || null) !== (u.email || null) ||
          (existing.phone || null) !== (u.phone || null) ||
          (existing.department || null) !== (u.department || null)
        );

        if (isNew || isChanged) {
          const rawPwd = u.password || '123456';
          await query(
            `INSERT INTO users (
              username, password, full_name, role, email, phone, birth_date, gender, department, is_active
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
              password = VALUES(password),
              full_name = VALUES(full_name),
              role = VALUES(role),
              email = VALUES(email),
              phone = VALUES(phone),
              birth_date = VALUES(birth_date),
              gender = VALUES(gender),
              department = VALUES(department),
              is_active = VALUES(is_active)`,
            [
              u.username,
              rawPwd,
              nextFullName,
              nextRole,
              u.email || null,
              u.phone || null,
              formatDate(u.birthDate),
              u.gender || null,
              u.department || null,
              nextActive
            ]
          );
          if (isNew) {
            stats.usersNew++;
            console.log(`  [+] User Baru: ${u.username} (${nextFullName} - ${nextRole})`);
          } else {
            stats.usersUpdated++;
            console.log(`  [*] User Diperbarui: ${u.username}`);
          }
        }
      }
    }
  } else {
    console.log('  -> Users tidak ada perubahan (Dilewati, Bandwidth Saved).');
  }

  // ------------------------------------------------------------------
  // 3. DB 3: INBOUND UNLOADING
  // ------------------------------------------------------------------
  console.log('\n[3/12] Memeriksa DB 3 (Inbound Unloading Progress)...');
  const lastUnlMs = metaSyncMap.get('UNLOADING_COORDINATOR') || 0;
  const cloudUnlMs = Number(meta1?.unloadingUpdatedAt || meta1?.queuesUpdatedAt) || 0;
  const myUnl = await query('SELECT inbound_id, unloading_status, updated_at_ms, pdf_sj_do_filename, has_pdf_sj_do, waktu_finish_unloading, waktu_upload_sj, waktu_upload_pdf_sj FROM inbound_unloading');
  const myUnlMap = new Map(myUnl.map(r => [r.inbound_id, r]));
  const maxMyUnlMs = myUnl.reduce((mx, r) => Math.max(mx, Number(r.updated_at_ms) || 0), 0);
  const fbUnlShallow = await fetchJson(`${CLUSTERS.db3}/oxygen_bekasi/queues_unloading.json?shallow=true`) || {};
  const fbUnlKeys = Object.keys(fbUnlShallow);
  const hasMissingUnl = fbUnlKeys.some(k => !myUnlMap.has(k));

  let unlDecrypted = null;

  if (!hasMissingUnl && cloudUnlMs > 0 && lastUnlMs > 0 && cloudUnlMs <= lastUnlMs && cloudUnlMs <= maxMyUnlMs) {
    console.log('  -> Inbound Unloading tidak ada perubahan (Meta timestamp <= lastSyncedMs, Bandwidth Saved).');
  } else {
    const unlRaw = await fetchJson(`${CLUSTERS.db3}/oxygen_bekasi/queues_unloading.json`);
    unlDecrypted = decryptCollection(unlRaw, 'db3/queues_unloading');

    if (unlDecrypted && typeof unlDecrypted === 'object') {
      for (const [key, u] of Object.entries(unlDecrypted)) {
        if (!u || typeof u !== 'object') continue;
        const unlId = u.id || key;
        if (!unlId) continue;
        const existing = myUnlMap.get(unlId);
        const isNew = !existing;
        if (!isNew && shouldSkipByUpdatedAt(existing.updated_at_ms, u.updatedAtMs)) {
          continue;
        }
        const remoteMs = Number(u.updatedAtMs) || 0;
        const localMs = Number(existing?.updated_at_ms) || 0;
        const isChanged = existing && (
          (remoteMs > 0 && remoteMs > localMs) ||
          (remoteMs === 0 && (
            String(existing.unloading_status) !== String(u.unloadingStatus || 'Menunggu Bongkar') ||
            String(existing.pdf_sj_do_filename || '') !== String(u.pdfSjDoFileName || '') ||
            Boolean(existing.has_pdf_sj_do) !== Boolean(u.hasPdfSjDo) ||
            (!existing.waktu_finish_unloading && u.waktuFinishUnloading) ||
            (!existing.waktu_upload_sj && u.waktuUploadSj) ||
            (!existing.waktu_upload_pdf_sj && u.waktuUploadPdfSj)
          ))
        );

        if (isNew || isChanged) {
          changedUnlIds.add(unlId);
          await query(
            `INSERT INTO inbound_unloading (
              inbound_id, nama_brand, unloading_status, qc_officer, admin_sj_officer, admin_pdf_sj_officer,
              total_koli, total_pcs, total_palet, waktu_start_unloading, waktu_finish_unloading,
              waktu_upload_sj, waktu_upload_pdf_sj, pdf_sj_do_filename, pdf_sj_do_filesize,
              alasan_late_antrian, petugas_alasan_antrian, waktu_input_alasan_antrian,
              alasan_delay_bongkar, petugas_alasan_bongkar, waktu_input_alasan_bongkar,
              waktu_start_receive, waktu_finish_receive, status_sla_receive, alasan_delay_receive,
              has_foto_start, has_foto_finish, has_foto_barang, has_foto_dokumen, has_pdf_sj_do, updated_at_ms
            ) VALUES (
              ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            ) ON DUPLICATE KEY UPDATE
              nama_brand = VALUES(nama_brand),
              unloading_status = VALUES(unloading_status),
              qc_officer = VALUES(qc_officer),
              admin_sj_officer = VALUES(admin_sj_officer),
              admin_pdf_sj_officer = VALUES(admin_pdf_sj_officer),
              total_koli = VALUES(total_koli),
              total_pcs = VALUES(total_pcs),
              total_palet = VALUES(total_palet),
              waktu_start_unloading = VALUES(waktu_start_unloading),
              waktu_finish_unloading = VALUES(waktu_finish_unloading),
              waktu_upload_sj = VALUES(waktu_upload_sj),
              waktu_upload_pdf_sj = VALUES(waktu_upload_pdf_sj),
              pdf_sj_do_filename = VALUES(pdf_sj_do_filename),
              pdf_sj_do_filesize = VALUES(pdf_sj_do_filesize),
              alasan_late_antrian = VALUES(alasan_late_antrian),
              petugas_alasan_antrian = VALUES(petugas_alasan_antrian),
              waktu_input_alasan_antrian = VALUES(waktu_input_alasan_antrian),
              alasan_delay_bongkar = VALUES(alasan_delay_bongkar),
              petugas_alasan_bongkar = VALUES(petugas_alasan_bongkar),
              waktu_input_alasan_bongkar = VALUES(waktu_input_alasan_bongkar),
              waktu_start_receive = VALUES(waktu_start_receive),
              waktu_finish_receive = VALUES(waktu_finish_receive),
              status_sla_receive = VALUES(status_sla_receive),
              alasan_delay_receive = VALUES(alasan_delay_receive),
              has_foto_start = VALUES(has_foto_start),
              has_foto_finish = VALUES(has_foto_finish),
              has_foto_barang = VALUES(has_foto_barang),
              has_foto_dokumen = VALUES(has_foto_dokumen),
              has_pdf_sj_do = VALUES(has_pdf_sj_do),
              updated_at_ms = VALUES(updated_at_ms)`,
            [
              unlId,
              u.namaBrand || '-',
              u.unloadingStatus || 'Menunggu Bongkar',
              u.qcOfficer || null,
              u.adminSjOfficer || null,
              u.adminPdfSjOfficer || null,
              parseInt(u.totalKoli, 10) || 0,
              parseInt(u.totalPcs, 10) || 0,
              parseInt(u.totalPalet, 10) || 0,
              formatDateTime(u.waktuStartUnloading),
              formatDateTime(u.waktuFinishUnloading),
              formatDateTime(u.waktuUploadSj),
              formatDateTime(u.waktuUploadPdfSj),
              u.pdfSjDoFileName || null,
              parseInt(u.pdfSjDoFileSize, 10) || 0,
              u.alasanLateAntrian || null,
              u.petugasAlasanAntrian || null,
              formatDateTime(u.waktuInputAlasanAntrian),
              u.alasanDelayBongkar || null,
              u.petugasAlasanBongkar || null,
              formatDateTime(u.waktuInputAlasanBongkar),
              formatDateTime(u.waktuStartReceive),
              formatDateTime(u.waktuFinishReceive),
              u.statusSlaReceive || null,
              u.alasanDelayReceive || null,
              u.hasFotoStart ? 1 : 0,
              u.hasFotoFinish ? 1 : 0,
              u.hasFotoBarang ? 1 : 0,
              u.hasFotoDokumen ? 1 : 0,
              u.hasPdfSjDo ? 1 : 0,
              u.updatedAtMs || null
            ]
          );
          if (isNew) {
            stats.unlNew++;
            console.log(`  [+] Unloading Baru: ${unlId} (${u.namaBrand || '-'} [${u.unloadingStatus}])`);
          } else {
            stats.unlUpdated++;
            console.log(`  [*] Unloading Diperbarui: ${unlId} (${existing.unloading_status} -> ${u.unloadingStatus})`);
          }
        }
      }
    }
  }

  // ------------------------------------------------------------------
  // 4. DB 4: PHOTOS GATE (Inkremental)
  // ------------------------------------------------------------------
  console.log('\n[4/12] Memeriksa DB 4 (Foto Gate Masuk & Keluar - Inkremental)...');
  const fbPgKeysObj = await fetchJson(`${CLUSTERS.db4}/oxygen_bekasi/photos_gate.json?shallow=true`) || {};
  const fbPgKeys = Object.keys(fbPgKeysObj);
  const myPg = await query('SELECT inbound_id, (foto_masuk IS NOT NULL AND LENGTH(foto_masuk) > 20) as has_masuk, (foto_keluar IS NOT NULL AND LENGTH(foto_keluar) > 20) as has_keluar FROM inbound_photos_gate');
  const myPgMap = new Map(myPg.map(r => [r.inbound_id, r]));
  const myGatePhotoFlags = await query('SELECT id, has_foto_masuk, has_foto_keluar FROM inbound_gate');
  const myGateFlagMap = new Map(myGatePhotoFlags.map(r => [r.id, r]));

  for (const id of fbPgKeys) {
    const existing = myPgMap.get(id);
    const isMissing = !existing;
    const gateMeta = queuesGateDecrypted ? queuesGateDecrypted[id] : null;
    const gateFlags = myGateFlagMap.get(id);
    const expectKeluar = Boolean(gateMeta?.hasFotoKeluar || gateFlags?.has_foto_keluar);
    const expectMasuk = Boolean(gateMeta?.hasFotoMasuk || gateFlags?.has_foto_masuk);
    let needsUpdate = false;

    if (!isMissing && existing && ((!existing.has_keluar && expectKeluar) || (!existing.has_masuk && expectMasuk))) {
      const sh = await fetchJson(`${CLUSTERS.db4}/oxygen_bekasi/photos_gate/${encodeURIComponent(id)}.json?shallow=true`);
      if (sh && typeof sh === 'object') {
        const hasEncrypted = Boolean(sh._oxyEnc);
        if (hasEncrypted || (!existing.has_keluar && sh.fotoKeluar) || (!existing.has_masuk && sh.fotoMasuk)) {
          needsUpdate = true;
        }
      }
    }

    if (isMissing || needsUpdate) {
      const pRaw = await fetchJson(`${CLUSTERS.db4}/oxygen_bekasi/photos_gate/${encodeURIComponent(id)}.json`);
      const p = decryptEnvelope(pRaw, `db4/photos_gate/${id}`);
      if (p && (p.fotoMasuk || p.fotoKeluar)) {
        await query(
          `INSERT INTO inbound_photos_gate (inbound_id, foto_masuk, foto_keluar)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE
             foto_masuk = COALESCE(VALUES(foto_masuk), foto_masuk),
             foto_keluar = COALESCE(VALUES(foto_keluar), foto_keluar)`,
          [id, p.fotoMasuk || null, p.fotoKeluar || null]
        );
        if (isMissing) {
          stats.photosGateNew++;
          console.log(`  [+] Foto Gate Baru: ${id}`);
        } else {
          stats.photosGateUpdated++;
          console.log(`  [*] Foto Gate Diperbarui: ${id}`);
        }
      }
    }
  }

  // ------------------------------------------------------------------
  // 5. DB 5: PHOTOS UNLOADING (Inkremental)
  // ------------------------------------------------------------------
  console.log('\n[5/12] Memeriksa DB 5 (Foto Bongkar QC - Inkremental)...');
  const fbPuKeysObj = await fetchJson(`${CLUSTERS.db5}/oxygen_bekasi/photos_unloading.json?shallow=true`) || {};
  const fbPuKeys = Object.keys(fbPuKeysObj);
  const myPu = await query(
    `SELECT inbound_id,
            (foto_start_unloading IS NOT NULL AND LENGTH(foto_start_unloading) > 20) as has_start,
            (foto_finish_unloading IS NOT NULL AND LENGTH(foto_finish_unloading) > 20) as has_finish,
            (foto_barang_unloading IS NOT NULL AND LENGTH(foto_barang_unloading) > 20) as has_barang,
            (foto_dokumen_unloading IS NOT NULL AND LENGTH(foto_dokumen_unloading) > 20) as has_sj
     FROM inbound_photos_unloading`
  );
  const myPuMap = new Map(myPu.map(r => [r.inbound_id, r]));
  const myUnlPhotoFlags = await query('SELECT inbound_id, has_foto_start, has_foto_finish, has_foto_barang, has_foto_dokumen FROM inbound_unloading');
  const myUnlFlagMap = new Map(myUnlPhotoFlags.map(r => [r.inbound_id, r]));

  for (const id of fbPuKeys) {
    const existing = myPuMap.get(id);
    const isMissing = !existing;
    const unlMeta = unlDecrypted ? unlDecrypted[id] : null;
    const unlFlags = myUnlFlagMap.get(id);
    const missingAnySlot = existing && (
      (!existing.has_start && Boolean(unlMeta?.hasFotoStart || unlFlags?.has_foto_start || changedUnlIds.has(id))) ||
      (!existing.has_finish && Boolean(unlMeta?.hasFotoFinish || unlFlags?.has_foto_finish || changedUnlIds.has(id))) ||
      (!existing.has_barang && Boolean(unlMeta?.hasFotoBarang || unlFlags?.has_foto_barang || changedUnlIds.has(id))) ||
      (!existing.has_sj && Boolean(unlMeta?.hasFotoDokumen || unlFlags?.has_foto_dokumen || changedUnlIds.has(id)))
    );

    let needsSlotBackfill = false;
    if (!isMissing && missingAnySlot) {
      const sh = await fetchJson(`${CLUSTERS.db5}/oxygen_bekasi/photos_unloading/${encodeURIComponent(id)}.json?shallow=true`);
      if (sh && typeof sh === 'object') {
        const hasEncrypted = Boolean(sh._oxyEnc);
        if (
          hasEncrypted ||
          (!existing.has_start && sh.fotoStartUnloading) ||
          (!existing.has_finish && sh.fotoFinishUnloading) ||
          (!existing.has_barang && (sh.fotoBarangUnloading || sh.fotoTotalBarang)) ||
          (!existing.has_sj && (sh.fotoDokumenUnloading || sh.fotoSuratJalan))
        ) {
          needsSlotBackfill = true;
        }
      }
    }

    if (isMissing || needsSlotBackfill) {
      const pRaw = await fetchJson(`${CLUSTERS.db5}/oxygen_bekasi/photos_unloading/${encodeURIComponent(id)}.json`);
      const p = decryptEnvelope(pRaw, `db5/photos_unloading/${id}`);
      const fotoStart = p?.fotoStartUnloading || null;
      const fotoFinish = p?.fotoFinishUnloading || null;
      const fotoBarang = p?.fotoBarangUnloading || p?.fotoTotalBarang || null;
      const fotoDokumen = p?.fotoDokumenUnloading || p?.fotoSuratJalan || null;
      if (p && (fotoStart || fotoFinish || fotoBarang || fotoDokumen)) {
        await query(
          `INSERT INTO inbound_photos_unloading (
            inbound_id, foto_start_unloading, foto_finish_unloading, foto_barang_unloading, foto_dokumen_unloading
          ) VALUES (?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            foto_start_unloading = COALESCE(VALUES(foto_start_unloading), foto_start_unloading),
            foto_finish_unloading = COALESCE(VALUES(foto_finish_unloading), foto_finish_unloading),
            foto_barang_unloading = COALESCE(VALUES(foto_barang_unloading), foto_barang_unloading),
            foto_dokumen_unloading = COALESCE(VALUES(foto_dokumen_unloading), foto_dokumen_unloading)`,
          [id, fotoStart, fotoFinish, fotoBarang, fotoDokumen]
        );
        if (isMissing) {
          stats.photosUnlNew++;
          console.log(`  [+] Foto Bongkar Baru: ${id}`);
        } else {
          stats.photosUnlUpdated++;
          console.log(`  [*] Foto Bongkar Diperbarui: ${id}`);
        }
      }
    }
  }

  // ------------------------------------------------------------------
  // 6. DB 6: BERITA ACARA INBOUND (Shallow Keys & Strict Delta Sync)
  // ------------------------------------------------------------------
  console.log('\n[6/12] Memeriksa DB 6 (Berita Acara Inbound - Inkremental)...');
  const fbBaKeysObj = await fetchJson(`${CLUSTERS.db6}/oxygen_bekasi/ba_documents.json?shallow=true`) || {};
  const fbBaKeys = Object.keys(fbBaKeysObj);
  const myBa = await query('SELECT id, updated_at_ms FROM ba_documents');
  const myBaMap = new Map(myBa.map(r => [r.id, r]));

  for (const baId of fbBaKeys) {
    const existing = myBaMap.get(baId);
    let shouldFetch = false;

    if (!existing) {
      shouldFetch = true;
    } else {
      const cloudUpdatedMsRaw = await fetchJson(`${CLUSTERS.db6}/oxygen_bekasi/ba_documents/${encodeURIComponent(baId)}/updatedAtMs.json`);
      const cloudUpdatedMs = Number(cloudUpdatedMsRaw) || 0;
      const localMs = Number(existing.updated_at_ms) || 0;
      if (cloudUpdatedMs > 0 && cloudUpdatedMs > localMs) {
        shouldFetch = true;
      }
    }

    if (shouldFetch) {
      const baRaw = await fetchJson(`${CLUSTERS.db6}/oxygen_bekasi/ba_documents/${encodeURIComponent(baId)}.json`);
      const ba = decryptEnvelope(baRaw, `db6/ba_documents/${baId}`);
      if (ba && (ba.id || baId)) {
        const resolvedBaId = ba.id || baId;
        if (existing && shouldSkipByUpdatedAt(existing.updated_at_ms, ba.updatedAtMs)) {
          continue;
        }
        const isNew = !existing;
        await query(
          `INSERT INTO ba_documents (
            id, nama_supplier, tanggal, tipe_kunjungan, leader_inbound, pic_inbound,
            schema_version, created_by, created_at_ms, updated_by, updated_at_ms
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            nama_supplier = VALUES(nama_supplier),
            tanggal = VALUES(tanggal),
            tipe_kunjungan = VALUES(tipe_kunjungan),
            leader_inbound = VALUES(leader_inbound),
            pic_inbound = VALUES(pic_inbound),
            schema_version = VALUES(schema_version),
            updated_by = VALUES(updated_by),
            updated_at_ms = VALUES(updated_at_ms)`,
          [
            resolvedBaId,
            ba.namaSupplier || '-',
            formatDate(ba.tanggal),
            ba.tipeKunjungan || null,
            ba.leaderInbound || null,
            Array.isArray(ba.picInbound) ? ba.picInbound.join(', ') : (ba.picInbound || null),
            ba.schemaVersion || 2,
            ba.createdBy || null,
            ba.createdAtMs || null,
            ba.updatedBy || null,
            ba.updatedAtMs || null
          ]
        );

        if (!isNew) {
          await query('DELETE FROM ba_document_lines WHERE ba_document_id = ?', [resolvedBaId]);
          await query('DELETE FROM ba_document_armada WHERE ba_document_id = ?', [resolvedBaId]);
        }

        if (Array.isArray(ba.lines)) {
          for (const l of ba.lines) {
            if (!l) continue;
            const fotoJson = Array.isArray(l.fotoBarang) ? JSON.stringify(l.fotoBarang) : (l.fotoBarang || null);
            await query(
              `INSERT INTO ba_document_lines (
                ba_document_id, no_sj, sku, nama_barang, varian, qty_pcs,
                qty_surat_jalan, qty_fisik, selisih, kondisi_barang, kategori_tolakan, keterangan, foto_barang
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                resolvedBaId,
                l.noSj || '-',
                l.sku || '-',
                l.namaBarang || '-',
                l.varian || null,
                parseInt(l.qtyPcs, 10) || 0,
                parseInt(l.qtySuratJalan, 10) || 0,
                parseInt(l.qtyFisik, 10) || 0,
                parseInt(l.selisih, 10) || 0,
                l.kondisiBarang || null,
                l.kategoriTolakan || null,
                l.keterangan || null,
                fotoJson
              ]
            );
          }
        }

        if (Array.isArray(ba.armada)) {
          for (const arm of ba.armada) {
            if (!arm) continue;
            const armInboundId = arm.id || arm.gateInId || arm.inboundId || null;
            await query(
              `INSERT INTO ba_document_armada (
                ba_document_id, inbound_id, no_antrian, no_polisi, nama_driver
              ) VALUES (?, ?, ?, ?, ?)`,
              [
                resolvedBaId,
                armInboundId,
                arm.noAntrian || null,
                arm.noPolisi || null,
                arm.namaDriver || null
              ]
            );
          }
        }

        if (isNew) {
          stats.baNew++;
          console.log(`  [+] BA Document Baru: ${resolvedBaId} (${ba.namaSupplier} - ${ba.tanggal})`);
        } else {
          stats.baUpdated++;
          console.log(`  [*] BA Document Diperbarui: ${resolvedBaId} (${ba.namaSupplier} - ${ba.tanggal})`);
        }
      }
    }
  }

  // ------------------------------------------------------------------
  // 7. DB 7: NOTIFIKASI & LOG AKTIVITAS (Hanya Log Baru)
  // ------------------------------------------------------------------
  console.log('\n[7/12] Memeriksa DB 7 (Notifikasi & Log Aktivitas)...');
  const lastNotifMs = metaSyncMap.get('NOTIFICATIONS') || 0;
  const meta7Raw = await fetchJson(`${CLUSTERS.db7}/oxygen_bekasi/meta_db7.json`);
  const meta7 = decryptEnvelope(meta7Raw, 'db7/meta_db7');
  let cloudNotifMs = Math.max(
    Number(meta1?.notificationsUpdatedAt) || 0,
    Number(meta7?.updatedAtMs) || 0
  );
  const myNotifRows = await query('SELECT id FROM activity_notifications');
  const myNotif = new Set(myNotifRows.map(r => r.id));
  const fbNotifShallow = await fetchJson(`${CLUSTERS.db7}/oxygen_bekasi/notifications.json?shallow=true`) || {};
  const fbNotifKeys = Object.keys(fbNotifShallow);
  const hasMissingNotif = fbNotifKeys.some(k => k && !myNotif.has(k));

  if (!hasMissingNotif && cloudNotifMs > 0 && lastNotifMs > 0 && cloudNotifMs <= lastNotifMs) {
    console.log('  -> Notifikasi tidak ada perubahan (Dilewati, Bandwidth Saved).');
  } else {
    const notifRaw = await fetchJson(`${CLUSTERS.db7}/oxygen_bekasi/notifications.json`);
    const notifDec = decryptCollection(notifRaw, 'db7/notifications');

    if (notifDec && typeof notifDec === 'object') {
      const notifs = Array.isArray(notifDec) ? notifDec : Object.values(notifDec);
      for (const n of notifs) {
        if (!n || !n.id) continue;
        const nTimeMs = n.time ? Date.parse(n.time) : 0;
        if (Number.isFinite(nTimeMs) && nTimeMs > cloudNotifMs) {
          cloudNotifMs = nTimeMs;
        }
        if (!myNotif.has(n.id)) {
          await query(
            `INSERT INTO activity_notifications (
              id, type, title, message, actor, record_id, icon, badge_class, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE title = VALUES(title)`,
            [
              n.id,
              n.type || 'ACTIVITY',
              n.title || 'Aktivitas',
              n.message || '-',
              n.actor || 'Sistem',
              n.recordId || null,
              n.icon || 'fa-bell',
              n.badgeClass || 'bg-sky-100 text-sky-800',
              formatDateTime(n.time || n.created_at)
            ]
          );
          myNotif.add(n.id);
          stats.notifNew++;
        }
      }
      if (stats.notifNew > 0) {
        console.log(`  [+] Berhasil menyinkronkan ${stats.notifNew} notifikasi aktivitas baru.`);
      } else {
        console.log('  -> Tidak ada notifikasi baru.');
      }
    }
  }

  // ------------------------------------------------------------------
  // 8. DB 8: MASTER SKU (Strict Delta by meta timestamp & updatedAtMs)
  // ------------------------------------------------------------------
  console.log('\n[8/12] Memeriksa DB 8 (Master SKU Gudang)...');
  const lastSkuMs = metaSyncMap.get('MASTER_SKU') || 0;
  const meta8Raw = await fetchJson(`${CLUSTERS.db8}/oxygen_bekasi/meta_db8.json`);
  const meta8 = decryptEnvelope(meta8Raw, 'db8/meta_db8');
  const cloudSkuMs = Math.max(
    Number(meta1?.masterSkuUpdatedAt) || 0,
    Number(meta8?.updatedAtMs || meta8?.masterSkuUpdatedAt) || 0
  );

  if (cloudSkuMs > lastSkuMs || lastSkuMs === 0) {
    const allFbSkuRaw = await fetchJson(`${CLUSTERS.db8}/oxygen_bekasi/master_sku.json`);
    const allFbSku = decryptCollection(allFbSkuRaw, 'db8/master_sku');
    const mySkusRows = await query('SELECT id, updated_at_ms FROM master_sku');
    const mySkuMap = new Map(mySkusRows.map(r => [r.id, r]));

    if (allFbSku && typeof allFbSku === 'object') {
      const entries = Array.isArray(allFbSku)
        ? allFbSku.map((v, i) => [v?.id || v?.kodeSku || v?.sku || String(i), v])
        : Object.entries(allFbSku);

      for (const [skuKey, s] of entries) {
        if (!s || typeof s !== 'object') continue;
        const kodeSku = String(s.sku || s.kodeSku || '').trim();
        if (!kodeSku) continue;
        const skuId = String(s.id || skuKey).trim();
        const existing = mySkuMap.get(skuId);
        const isNew = !existing;
        if (!isNew && shouldSkipByUpdatedAt(existing.updated_at_ms, s.updatedAtMs)) {
          continue;
        }
        const remoteMs = Number(s.updatedAtMs) || 0;
        const localMs = Number(existing?.updated_at_ms) || 0;
        const isChanged = existing && remoteMs > localMs;

        if (isNew || isChanged) {
          await query(
            `INSERT INTO master_sku (
              id, kode_sku, sku_deskripsi, sku_varian, status, gross_weight_gr, net_weight_gr,
              length_cm, width_cm, height_cm, cbm_m3, sku_rules, deskripsi_rules, updated_by, updated_at_ms
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
              kode_sku = VALUES(kode_sku),
              sku_deskripsi = VALUES(sku_deskripsi),
              sku_varian = VALUES(sku_varian),
              status = VALUES(status),
              gross_weight_gr = VALUES(gross_weight_gr),
              net_weight_gr = VALUES(net_weight_gr),
              length_cm = VALUES(length_cm),
              width_cm = VALUES(width_cm),
              height_cm = VALUES(height_cm),
              cbm_m3 = VALUES(cbm_m3),
              sku_rules = VALUES(sku_rules),
              deskripsi_rules = VALUES(deskripsi_rules),
              updated_by = VALUES(updated_by),
              updated_at_ms = VALUES(updated_at_ms)`,
            [
              skuId,
              kodeSku,
              String(s.namaBarang || s.nama || s.skuDeskripsi || '-').slice(0, 255),
              s.varian || s.skuVarian || null,
              s.status === 'Inactive' ? 'Inactive' : 'Active',
              parseFloat(s.grossWeightGr || s.beratGr) || 0,
              parseFloat(s.netWeightGr) || 0,
              parseFloat(s.panjangCm || s.lengthCm) || 0,
              parseFloat(s.lebarCm || s.widthCm) || 0,
              parseFloat(s.tinggiCm || s.heightCm) || 0,
              parseFloat(s.cbmM3) || 0,
              s.skuRules || (s.isFefo ? 'FEFO' : 'FIFO'),
              s.deskripsiRules || null,
              s.updatedBy || null,
              s.updatedAtMs || null
            ]
          );
          if (isNew) stats.skuNew++;
          else stats.skuUpdated++;
        }
      }
      console.log(`  -> Master SKU diproses (Baru: ${stats.skuNew}, Diperbarui: ${stats.skuUpdated}).`);
    }
  } else {
    console.log('  -> Master SKU tidak berubah (Dilewati, Bandwidth Saved).');
  }

  // ------------------------------------------------------------------
  // 9. DB 9: SCHEDULE INBOUND SELLER (Strict Delta by meta timestamp & updatedAtMs)
  // ------------------------------------------------------------------
  console.log('\n[9/12] Memeriksa DB 9 (Schedule Inbound Seller & Monitoring)...');
  const lastSchedMs = metaSyncMap.get('SCHEDULE_INBOUND') || 0;
  const meta9Raw = await fetchJson(`${CLUSTERS.db9}/oxygen_bekasi/meta_db9.json`);
  const meta9 = decryptEnvelope(meta9Raw, 'db9/meta_db9');
  const cloudSchedMs = Math.max(
    Number(meta1?.scheduleUpdatedAt) || 0,
    Number(meta9?.updatedAtMs || meta9?.scheduleUpdatedAt) || 0
  );

  const mySched = await query('SELECT id, status, updated_at_ms, waktu_masuk, waktu_upload_sj FROM inbound_schedules');
  const mySchedMap = new Map(mySched.map(r => [r.id, r]));
  const fbSchedShallow = await fetchJson(`${CLUSTERS.db9}/oxygen_bekasi/schedule_inbound.json?shallow=true`) || {};
  const hasMissingSched = Object.keys(fbSchedShallow).some(k => k && !mySchedMap.has(k));

  if (hasMissingSched || cloudSchedMs > lastSchedMs || lastSchedMs === 0) {
    const schedRaw = await fetchJson(`${CLUSTERS.db9}/oxygen_bekasi/schedule_inbound.json`);
    const schedDec = decryptCollection(schedRaw, 'db9/schedule_inbound');

    if (schedDec && typeof schedDec === 'object') {
      for (const [key, sc] of Object.entries(schedDec)) {
        if (!sc || typeof sc !== 'object') continue;
        const scId = sc.id || key;
        if (!scId) continue;
        const existing = mySchedMap.get(scId);
        const isNew = !existing;
        if (!isNew && shouldSkipByUpdatedAt(existing.updated_at_ms, sc.updatedAtMs)) {
          continue;
        }
        const remoteMs = Number(sc.updatedAtMs) || 0;
        const localMs = Number(existing?.updated_at_ms) || 0;
        const isChanged = existing && (
          (remoteMs > 0 && remoteMs > localMs) ||
          (remoteMs === 0 && (
            String(existing.status) !== String(sc.status || 'Belum Datang') ||
            (!existing.waktu_masuk && sc.waktuMasuk) ||
            (!existing.waktu_upload_sj && sc.waktuUploadSj)
          ))
        );

        if (isNew || isChanged) {
          await query(
            `INSERT INTO inbound_schedules (
              id, tanggal_kedatangan, tanggal_po_release, nama_pt_supplier, nama_brand,
              qty_pcs, keterangan, warehouse, status, nomor_in, list_nomor_in, nomor_po, list_nomor_po,
              rescheduled_to_date, rescheduled_from_id, rescheduled_from_date, rescheduled_at, rescheduled_by,
              inb_record_id, no_antrian, no_polisi, driver, waktu_masuk, waktu_start_unloading,
              waktu_finish_unloading, waktu_upload_sj, waktu_upload_pdf_sj, has_pdf_sj_do, pdf_sj_do_filename,
              admin_sj_officer, admin_pdf_sj_officer, qc_officer, pintu_bongkar, total_pcs, total_koli,
              created_by, created_by_role, created_at_ms, updated_at_ms
            ) VALUES (
              ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            ) ON DUPLICATE KEY UPDATE
              tanggal_kedatangan = VALUES(tanggal_kedatangan),
              nama_pt_supplier = VALUES(nama_pt_supplier),
              nama_brand = VALUES(nama_brand),
              qty_pcs = VALUES(qty_pcs),
              keterangan = VALUES(keterangan),
              status = VALUES(status),
              nomor_in = VALUES(nomor_in),
              list_nomor_in = VALUES(list_nomor_in),
              nomor_po = VALUES(nomor_po),
              list_nomor_po = VALUES(list_nomor_po),
              rescheduled_to_date = VALUES(rescheduled_to_date),
              rescheduled_from_id = VALUES(rescheduled_from_id),
              rescheduled_from_date = VALUES(rescheduled_from_date),
              rescheduled_at = VALUES(rescheduled_at),
              rescheduled_by = VALUES(rescheduled_by),
              inb_record_id = VALUES(inb_record_id),
              no_antrian = VALUES(no_antrian),
              no_polisi = VALUES(no_polisi),
              driver = VALUES(driver),
              waktu_masuk = VALUES(waktu_masuk),
              waktu_start_unloading = VALUES(waktu_start_unloading),
              waktu_finish_unloading = VALUES(waktu_finish_unloading),
              waktu_upload_sj = VALUES(waktu_upload_sj),
              waktu_upload_pdf_sj = VALUES(waktu_upload_pdf_sj),
              has_pdf_sj_do = VALUES(has_pdf_sj_do),
              pdf_sj_do_filename = VALUES(pdf_sj_do_filename),
              admin_sj_officer = VALUES(admin_sj_officer),
              admin_pdf_sj_officer = VALUES(admin_pdf_sj_officer),
              qc_officer = VALUES(qc_officer),
              pintu_bongkar = VALUES(pintu_bongkar),
              total_pcs = VALUES(total_pcs),
              total_koli = VALUES(total_koli),
              updated_at_ms = VALUES(updated_at_ms)`,
            [
              scId,
              formatDate(sc.tanggalKedatangan),
              formatDate(sc.tanggalPoRelease),
              sc.namaPtSupplier || '-',
              sc.namaBrand || '-',
              parseInt(sc.qtyPcs, 10) || 0,
              sc.keterangan || null,
              sc.warehouse || 'WH BEKASI',
              sc.status || 'Belum Datang',
              Array.isArray(sc.nomorIn || sc.nomorAsn) ? (sc.nomorIn || sc.nomorAsn).join(', ') : (sc.nomorIn || sc.nomorAsn || null),
              formatToJsonString(sc.listNomorIn || sc.nomorIn || sc.nomorAsn),
              Array.isArray(sc.nomorPo) ? sc.nomorPo.join(', ') : (sc.nomorPo || null),
              formatToJsonString(sc.listNomorPo || sc.nomorPo),
              formatDate(sc.rescheduledToDate),
              sc.rescheduledFromId || null,
              formatDate(sc.rescheduledFromDate),
              formatDateTime(sc.rescheduledAt),
              sc.rescheduledBy || null,
              sc.inbRecordId || null,
              sc.noAntrian || null,
              sc.noPolisi || null,
              sc.driver || null,
              formatDateTime(sc.waktuMasuk),
              formatDateTime(sc.waktuStartUnloading),
              formatDateTime(sc.waktuFinishUnloading),
              formatDateTime(sc.waktuUploadSj),
              formatDateTime(sc.waktuUploadPdfSj),
              sc.hasPdfSjDo ? 1 : 0,
              sc.pdfSjDoFileName || null,
              sc.adminSjOfficer || null,
              sc.adminPdfSjOfficer || null,
              sc.qcOfficer || null,
              sc.pintuBongkar || null,
              sc.totalPcs || null,
              sc.totalKoli || null,
              sc.createdBy || null,
              sc.createdByRole || null,
              sc.createdAtMs || null,
              sc.updatedAtMs || null
            ]
          );
          if (isNew) {
            stats.schedNew++;
            console.log(`  [+] Jadwal Baru: ${scId} (${sc.namaPtSupplier} - ${sc.tanggalKedatangan})`);
          } else {
            stats.schedUpdated++;
            console.log(`  [*] Jadwal Diperbarui: ${scId} (${existing.status} -> ${sc.status})`);
          }
        }
      }
    }
  } else {
    console.log('  -> Jadwal Inbound tidak ada perubahan (Dilewati, Bandwidth Saved).');
  }

  // ------------------------------------------------------------------
  // 10. DB 10: PDF SJ / PO / DO (Hanya File Baru & Berubah)
  // ------------------------------------------------------------------
  console.log('\n[10/12] Memeriksa DB 10 (File PDF SJ / PO / DO - Inkremental)...');
  const fbPdfKeysObj = await fetchJson(`${CLUSTERS.db10}/oxygen_bekasi/pdf_sj_do.json?shallow=true`) || {};
  const fbPdfKeys = Object.keys(fbPdfKeysObj);
  const myPdfs = await query('SELECT inbound_id, pdf_sj_do_filename, pdf_sj_do_filesize FROM inbound_pdf_documents');
  const myPdfMap = new Map(myPdfs.map(r => [r.inbound_id, r]));

  for (const id of fbPdfKeys) {
    const existing = myPdfMap.get(id);
    const isMissing = !existing;
    const isModifiedThisSession = changedUnlIds.has(id);
    const unlMeta = unlDecrypted ? unlDecrypted[id] : null;
    const isUpdated = isModifiedThisSession && existing && unlMeta && (
      (unlMeta.pdfSjDoFileName && unlMeta.pdfSjDoFileName !== existing.pdf_sj_do_filename) ||
      (unlMeta.pdfSjDoFileSize && parseInt(unlMeta.pdfSjDoFileSize, 10) !== existing.pdf_sj_do_filesize)
    );

    if (isMissing || isUpdated) {
      const dRaw = await fetchJson(`${CLUSTERS.db10}/oxygen_bekasi/pdf_sj_do/${encodeURIComponent(id)}.json`);
      const d = decryptEnvelope(dRaw, `db10/pdf_sj_do/${id}`);
      if (d && (d.pdfSjDoData || d.pdfSjDoFileName)) {
        await query(
          `INSERT INTO inbound_pdf_documents (
            inbound_id, pdf_sj_do_filename, pdf_sj_do_filesize, pdf_sj_do_data,
            waktu_upload_pdf_sj, admin_pdf_sj_officer, no_polisi, nama_supplier, tanggal
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            pdf_sj_do_filename = VALUES(pdf_sj_do_filename),
            pdf_sj_do_filesize = VALUES(pdf_sj_do_filesize),
            pdf_sj_do_data = VALUES(pdf_sj_do_data),
            waktu_upload_pdf_sj = VALUES(waktu_upload_pdf_sj),
            admin_pdf_sj_officer = VALUES(admin_pdf_sj_officer),
            no_polisi = VALUES(no_polisi),
            nama_supplier = VALUES(nama_supplier),
            tanggal = VALUES(tanggal)`,
          [
            id,
            d.pdfSjDoFileName || 'Dokumen_SJ.pdf',
            parseInt(d.pdfSjDoFileSize, 10) || 0,
            d.pdfSjDoData || '',
            formatDateTime(d.waktuUploadPdfSj),
            d.adminPdfSjOfficer || null,
            d.noPolisi || null,
            d.namaSupplier || null,
            formatDate(d.tanggal)
          ]
        );
        if (isMissing) {
          stats.pdfNew++;
          console.log(`  [+] PDF Dokumen Baru: ${id} (${d.pdfSjDoFileName || 'PDF'})`);
        } else {
          stats.pdfUpdated++;
          console.log(`  [*] PDF Dokumen Diperbarui: ${id} (${d.pdfSjDoFileName || 'PDF'})`);
        }
      }
    }
  }

  // ------------------------------------------------------------------
  // 11. DB 11: FOLLOW-UP SELLER + TICKETS + MESSAGES + PHOTOS (Strict Delta)
  // ------------------------------------------------------------------
  console.log('\n[11/12] Memeriksa DB 11 (Feedback Inbound: fu_seller, fu_tickets, fu_messages, fu_photos)...');
  const lastFuMs = metaSyncMap.get('FU_SELLER') || 0;
  const meta11Raw = await fetchJson(`${CLUSTERS.db11}/oxygen_bekasi/meta_db11.json`);
  const meta11 = decryptEnvelope(meta11Raw, 'db11/meta_db11');
  const cloudFuMs = Math.max(
    Number(meta1?.fuSellerUpdatedAt) || 0,
    Number(meta11?.fuSellerUpdatedAt) || 0
  );

  if (cloudFuMs > lastFuMs || lastFuMs === 0) {
    const [fuRaw, ticketsRaw, messagesRaw, fuPhotosShallow] = await Promise.all([
      fetchJson(`${CLUSTERS.db11}/oxygen_bekasi/fu_seller.json`),
      fetchJson(`${CLUSTERS.db11}/oxygen_bekasi/fu_tickets.json`),
      fetchJson(`${CLUSTERS.db11}/oxygen_bekasi/fu_messages.json`),
      fetchJson(`${CLUSTERS.db11}/oxygen_bekasi/fu_photos.json?shallow=true`)
    ]);

    const fuDec = decryptCollection(fuRaw, 'db11/fu_seller') || {};
    const ticketsAll = (ticketsRaw && typeof ticketsRaw === 'object') ? ticketsRaw : {};
    const messagesAll = (messagesRaw && typeof messagesRaw === 'object') ? messagesRaw : {};
    const photoKeysSet = new Set(fuPhotosShallow && typeof fuPhotosShallow === 'object' ? Object.keys(fuPhotosShallow) : []);

    const myFu = await query('SELECT id, status_fu_seller, updated_at_ms FROM inbound_followups');
    const myFuMap = new Map(myFu.map(r => [r.id, r]));

    const allRecordIds = new Set([
      ...Object.keys(fuDec || {}),
      ...Object.keys(ticketsAll),
      ...Object.keys(messagesAll)
    ]);

    for (const recId of allRecordIds) {
      if (!recId) continue;
      const fu = (fuDec && fuDec[recId] && typeof fuDec[recId] === 'object') ? fuDec[recId] : {};
      const recTicketsMap = ticketsAll[recId] ? decryptCollection(ticketsAll[recId], `db11/fu_tickets/${recId}`) : {};
      const recMessagesByTktRaw = messagesAll[recId] && typeof messagesAll[recId] === 'object' ? messagesAll[recId] : {};

      // Hitung updatedAtMs terbaru dari fu_seller, fu_tickets, dan fu_messages
      let remoteMs = Number(fu.updatedAtMs || fu.fuSellerCase?.updatedAtMs) || 0;
      for (const tObj of Object.values(recTicketsMap || {})) {
        if (tObj && typeof tObj === 'object') {
          remoteMs = Math.max(remoteMs, Number(tObj.updatedAtMs || tObj.createdAtMs) || 0);
        }
      }
      for (const msgMapRaw of Object.values(recMessagesByTktRaw || {})) {
        const msgMapDec = decryptCollection(msgMapRaw, `db11/fu_messages/${recId}`) || {};
        for (const mObj of Object.values(msgMapDec)) {
          if (mObj && typeof mObj === 'object') {
            remoteMs = Math.max(remoteMs, Number(mObj.createdAtMs || mObj.updatedAtMs) || 0);
          }
        }
      }

      const existing = myFuMap.get(recId);
      const isNew = !existing;
      if (!isNew && shouldSkipByUpdatedAt(existing.updated_at_ms, remoteMs)) {
        continue;
      }

      const localMs = Number(existing?.updated_at_ms) || 0;
      const isChanged = existing && (
        (remoteMs > 0 && remoteMs > localMs) ||
        (remoteMs === 0 && Boolean(fu.statusFuSeller) && String(existing.status_fu_seller) !== String(fu.statusFuSeller))
      );

      if (!isNew && !isChanged) continue;

      // Lazy-fetch fu_photos/{recId} hanya untuk record yang baru / berubah
      let photosMap = null;
      if (photoKeysSet.has(recId)) {
        const pRaw = await fetchJson(`${CLUSTERS.db11}/oxygen_bekasi/fu_photos/${encodeURIComponent(recId)}.json`);
        photosMap = decryptEnvelope(pRaw, `db11/fu_photos/${recId}`);
      }
      const msgPhotosObj = (photosMap && typeof photosMap === 'object' && photosMap.msgPhotos && typeof photosMap.msgPhotos === 'object')
        ? photosMap.msgPhotos
        : {};

      // Gabungkan submissions dari fu_seller + fu_tickets + fu_messages + fu_photos
      const subById = new Map();
      const baseSubs = Array.isArray(fu.fuSellerCase?.submissions) ? fu.fuSellerCase.submissions : [];
      for (const s of baseSubs) {
        if (!s) continue;
        const sId = String(s.ticketId || s.id || '');
        if (sId) subById.set(sId, { ...s });
      }
      for (const [tKey, tVal] of Object.entries(recTicketsMap || {})) {
        if (!tVal || typeof tVal !== 'object') continue;
        const sId = String(tVal.ticketId || tVal.id || tKey);
        const prev = subById.get(sId) || {};
        subById.set(sId, { ...prev, ...tVal, id: sId, ticketId: sId });
      }
      for (const [tKey, msgMapRaw] of Object.entries(recMessagesByTktRaw || {})) {
        if (!subById.has(tKey)) {
          subById.set(tKey, { id: tKey, ticketId: tKey });
        }
        const subObj = subById.get(tKey);
        const msgMapDec = decryptCollection(msgMapRaw, `db11/fu_messages/${recId}/${tKey}`) || {};
        const mergedMsgMap = new Map();
        for (const m of parseJsonArraySafe(subObj.messages)) {
          const mId = String(m.messageId || m.id || '');
          if (mId) mergedMsgMap.set(mId, m);
        }
        for (const [mKey, mVal] of Object.entries(msgMapDec)) {
          if (!mVal || typeof mVal !== 'object') continue;
          const mId = String(mVal.messageId || mVal.id || mKey);
          const prevM = mergedMsgMap.get(mId) || {};
          mergedMsgMap.set(mId, { ...prevM, ...mVal, id: mId, messageId: mId });
        }
        subObj.messages = Array.from(mergedMsgMap.values());
      }

      const mergedSubs = Array.from(subById.values());

      await withTransaction(async (conn) => {
        await conn.execute(
          `INSERT INTO inbound_followups (
            id, inbound_id, no_polisi, nama_supplier, tanggal, status_fu_seller,
            kolom_fu_seller, catatan_fu_seller, waktu_fu_seller, petugas_fu_seller,
            waktu_done_feedback, catatan_done_feedback, petugas_done_feedback, updated_at_ms
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            no_polisi = COALESCE(VALUES(no_polisi), no_polisi),
            nama_supplier = COALESCE(VALUES(nama_supplier), nama_supplier),
            tanggal = COALESCE(VALUES(tanggal), tanggal),
            status_fu_seller = VALUES(status_fu_seller),
            kolom_fu_seller = COALESCE(VALUES(kolom_fu_seller), kolom_fu_seller),
            catatan_fu_seller = COALESCE(VALUES(catatan_fu_seller), catatan_fu_seller),
            waktu_fu_seller = COALESCE(VALUES(waktu_fu_seller), waktu_fu_seller),
            petugas_fu_seller = COALESCE(VALUES(petugas_fu_seller), petugas_fu_seller),
            waktu_done_feedback = VALUES(waktu_done_feedback),
            catatan_done_feedback = VALUES(catatan_done_feedback),
            petugas_done_feedback = VALUES(petugas_done_feedback),
            updated_at_ms = VALUES(updated_at_ms)`,
          [
            fu.id || recId,
            fu.recordId || recId,
            fu.noPolisi || null,
            fu.namaSupplier || null,
            formatDate(fu.tanggal),
            fu.statusFuSeller || 'PENDING',
            fu.kolomFuSeller || null,
            fu.catatanFuSeller || null,
            formatDateTime(fu.waktuFuSeller),
            fu.petugasFuSeller || null,
            formatDateTime(fu.waktuDoneFeedback),
            fu.catatanDoneFeedback || null,
            fu.petugasDoneFeedback || null,
            remoteMs || null
          ]
        );

        await conn.execute('DELETE FROM inbound_followup_submissions WHERE fu_header_id = ?', [recId]);

        for (let idx = 0; idx < mergedSubs.length; idx++) {
          const s = mergedSubs[idx];
          const subId = String(s.submissionId || s.ticketId || s.id || `TKT-${idx + 1}`);
          const ticketCode = s.ticketCode || `#TKT-${String(Number(s.ticketNumber) || (idx + 1)).padStart(3, '0')}`;

          // Gabungkan foto submission dari fu_seller & fu_photos
          let subFotos = parseJsonArraySafe(s.foto || s.fotos);
          if (subFotos.length === 0 && photosMap && Array.isArray(photosMap[subId])) {
            subFotos = photosMap[subId].filter(Boolean);
          } else if (subFotos.length === 0 && photosMap && Array.isArray(photosMap[String(idx)])) {
            subFotos = photosMap[String(idx)].filter(Boolean);
          }

          // Normalisasi chat messages (pertahankan text & messageText + attach msgPhotos)
          const tMsgPhotos = (msgPhotosObj[subId] && typeof msgPhotosObj[subId] === 'object') ? msgPhotosObj[subId] : {};
          const rawMsgs = parseJsonArraySafe(s.messages);
          const normMsgs = rawMsgs.map((m, mIdx) => {
            const norm = normalizeFuMessageForSync(m, mIdx, subId, recId);
            if ((!norm.photos || norm.photos.length === 0) && Array.isArray(tMsgPhotos[norm.messageId])) {
              norm.photos = tMsgPhotos[norm.messageId].filter(Boolean);
              norm.photoCount = norm.photos.length;
              norm.hasPhotos = norm.photos.length > 0;
            }
            return norm;
          });
          normMsgs.sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));

          const isDone = Boolean(s.isDone || s.status === 'DONE' || s.statusSubmission === 'DONE_FEEDBACK') ? 1 : 0;
          const hasFoto = (s.hasFoto || s.hasPhotos || subFotos.length > 0) ? 1 : 0;
          const fotoCount = subFotos.length || Number(s.fotoCount || s.photoCount) || 0;

          await conn.execute(
            `INSERT INTO inbound_followup_submissions (
              id, fu_header_id, ticket_code, sku_kode, sku_deskripsi, waktu, pengirim, created_by_role,
              kolom, catatan, is_done, waktu_done_feedback, petugas_done_feedback, closed_by_role,
              catatan_done_feedback, has_foto, foto_count, fotos, messages_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              subId,
              recId,
              ticketCode,
              s.skuKode || null,
              s.skuDeskripsi || null,
              formatDateTime(s.timestampStart || s.waktu || s.createdAt),
              s.petugasStart || s.pengirim || s.createdByName || s.createdBy || null,
              s.createdByRole || s.senderRole || null,
              s.kategoriKendala || s.kolom || s.kategori || null,
              s.catatanKasus || s.catatan || s.catatanAwal || null,
              isDone,
              formatDateTime(s.timestampDone || s.waktuDoneFeedback || s.closedAt),
              s.petugasDone || s.petugasDoneFeedback || s.closedByName || s.closedBy || null,
              s.closedByRole || null,
              s.catatanFeedback || s.catatanDoneFeedback || s.closedNote || null,
              hasFoto,
              fotoCount,
              subFotos.length > 0 ? JSON.stringify(subFotos) : null,
              normMsgs.length > 0 ? JSON.stringify(normMsgs) : null
            ]
          );
        }
      });

      if (isNew) {
        stats.fuNew++;
        console.log(`  [+] Kasus FU Baru: ${recId} (${fu.namaSupplier || '-'}) [${mergedSubs.length} ticket]`);
      } else {
        stats.fuUpdated++;
        console.log(`  [*] Kasus FU Diperbarui: ${recId} [${mergedSubs.length} ticket]`);
      }
    }
  } else {
    console.log('  -> Kasus FU Seller (DB 11) tidak ada perubahan (Dilewati, Bandwidth Saved).');
  }

  // ------------------------------------------------------------------
  // 12. DB 12: TEMPLATE PO / SURAT JALAN (po_templates + items)
  // ------------------------------------------------------------------
  console.log('\n[12/12] Memeriksa DB 12 (Surat Jalan / Template PO)...');
  const lastCreatePoMs = metaSyncMap.get('CREATE_PO') || 0;
  const meta12Raw = await fetchJson(`${CLUSTERS.db12}/oxygen_bekasi/meta_db12.json`);
  const meta12 = decryptEnvelope(meta12Raw, 'db12/meta_db12');
  const cloudCreatePoMs = Math.max(
    Number(meta12?.createPoUpdatedAt) || 0,
    Number(meta1?.createPoUpdatedAt) || 0
  );

  const fbPoKeysObj = await fetchJson(`${CLUSTERS.db12}/oxygen_bekasi/po_templates.json?shallow=true`) || {};
  const fbPoKeys = Object.keys(fbPoKeysObj);
  const [myPos, mySchedIdsRows] = await Promise.all([
    query('SELECT id, updated_at_ms FROM inbound_po_templates'),
    query('SELECT id FROM inbound_schedules')
  ]);
  const myPoMap = new Map(myPos.map(r => [r.id, r]));
  const hasMissingPo = fbPoKeys.some(k => k && !myPoMap.has(k));

  if (!hasMissingPo && cloudCreatePoMs > 0 && lastCreatePoMs > 0 && cloudCreatePoMs <= lastCreatePoMs) {
    console.log('  -> Surat Jalan / Template PO (DB 12) tidak ada perubahan (Dilewati, Bandwidth Saved).');
  } else {
    const validScheduleIds = new Set(mySchedIdsRows.map(r => r.id));

    for (const poId of fbPoKeys) {
      const existing = myPoMap.get(poId);
      let shouldFetch = false;

      if (!existing) {
        shouldFetch = true;
      } else {
        const cloudPoUpdatedMsRaw = await fetchJson(`${CLUSTERS.db12}/oxygen_bekasi/po_templates/${encodeURIComponent(poId)}/updatedAtMs.json`);
        const cloudPoUpdatedMs = Number(cloudPoUpdatedMsRaw) || 0;
        if (cloudPoUpdatedMs > 0 && !shouldSkipByUpdatedAt(existing.updated_at_ms, cloudPoUpdatedMs)) {
          shouldFetch = true;
        }
      }

      if (!shouldFetch) continue;

      const poRaw = await fetchJson(`${CLUSTERS.db12}/oxygen_bekasi/po_templates/${encodeURIComponent(poId)}.json`);
      const po = decryptEnvelope(poRaw, `db12/po_templates/${poId}`);
      if (!po || typeof po !== 'object') continue;

      const resolvedPoId = String(po.id || po.poId || poId).trim();
      if (existing && shouldSkipByUpdatedAt(existing.updated_at_ms, po.updatedAtMs)) {
        continue;
      }

      const rawSchedId = String(po.scheduleId || '').trim();
      const validScheduleId = (rawSchedId && validScheduleIds.has(rawSchedId)) ? rawSchedId : null;

      const rawItems = Array.isArray(po.items)
        ? po.items.filter(Boolean)
        : (po.items && typeof po.items === 'object' ? Object.values(po.items).filter(Boolean) : []);
      const totalSkuLines = parseInt(po.totalSkuLines || po.totalSkus, 10) || rawItems.length;
      const totalQty = parseInt(po.totalQty, 10) || rawItems.reduce((sum, it) => sum + (parseInt(it.qty, 10) || 0), 0);

      const isNew = !existing;

      await withTransaction(async (conn) => {
        await conn.execute(
          `INSERT INTO inbound_po_templates (
            id, schedule_id, nomor_po_asn, nomor_po, nomor_in, tanggal_po, tanggal_kedatangan,
            nama_pt_supplier, nama_brand, warehouse, catatan, input_mode, file_name,
            total_sku_lines, total_qty, created_by, created_by_name, created_by_role,
            updated_by, created_at_ms, updated_at_ms
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            schedule_id = VALUES(schedule_id),
            nomor_po_asn = VALUES(nomor_po_asn),
            nomor_po = VALUES(nomor_po),
            nomor_in = VALUES(nomor_in),
            tanggal_po = VALUES(tanggal_po),
            tanggal_kedatangan = VALUES(tanggal_kedatangan),
            nama_pt_supplier = VALUES(nama_pt_supplier),
            nama_brand = VALUES(nama_brand),
            warehouse = VALUES(warehouse),
            catatan = VALUES(catatan),
            input_mode = VALUES(input_mode),
            file_name = VALUES(file_name),
            total_sku_lines = VALUES(total_sku_lines),
            total_qty = VALUES(total_qty),
            updated_by = VALUES(updated_by),
            updated_at_ms = VALUES(updated_at_ms)`,
          [
            resolvedPoId,
            validScheduleId,
            String(po.nomorPoAsn || po.nomorPo || po.nomorAsn || po.nomorIn || '-').slice(0, 120),
            po.nomorPo ? String(po.nomorPo).slice(0, 120) : null,
            (po.nomorIn || po.nomorAsn) ? String(po.nomorIn || po.nomorAsn).slice(0, 120) : null,
            formatDate(po.tanggalPo || po.tanggalKedatangan),
            formatDate(po.tanggalKedatangan || po.tanggalPo),
            String(po.namaPtSupplier || po.namaSupplier || '-').slice(0, 150),
            String(po.namaBrand || '-').slice(0, 100),
            String(po.warehouse || 'WH BEKASI').slice(0, 50),
            po.catatan || null,
            String(po.inputMode || po.sourceMode || 'MANUAL').trim().toUpperCase().slice(0, 20),
            po.fileName ? String(po.fileName).slice(0, 255) : null,
            totalSkuLines,
            totalQty,
            po.createdBy ? String(po.createdBy).slice(0, 100) : null,
            (po.createdByName || po.createdBy) ? String(po.createdByName || po.createdBy).slice(0, 100) : null,
            po.createdByRole ? String(po.createdByRole).slice(0, 50) : null,
            po.updatedBy ? String(po.updatedBy).slice(0, 100) : null,
            Number(po.createdAtMs) || null,
            Number(po.updatedAtMs) || null
          ]
        );

        await conn.execute('DELETE FROM inbound_po_template_items WHERE po_template_id = ?', [resolvedPoId]);

        for (let idx = 0; idx < rawItems.length; idx++) {
          const it = rawItems[idx];
          const skuCode = String(it.skuProduk || it.kodeSku || it.sku || '').trim();
          if (!skuCode) continue;
          await conn.execute(
            `INSERT INTO inbound_po_template_items (
              po_template_id, \`row_number\`, sku_produk, sku_deskripsi, sku_varian, qty, base_price, tanggal_kadaluarsa
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              resolvedPoId,
              parseInt(it.rowNumber || it.rowNo, 10) || (idx + 1),
              skuCode.slice(0, 100),
              String(it.skuDeskripsi || it.deskripsi || '-').slice(0, 255),
              (it.skuVarian || it.varian) ? String(it.skuVarian || it.varian).slice(0, 100) : null,
              parseInt(it.qty, 10) || 0,
              (it.basePrice !== undefined && it.basePrice !== null && String(it.basePrice).trim() !== '') ? String(it.basePrice).trim().slice(0, 64) : null,
              (it.tanggalKadaluarsa || it.expiredDate) ? String(it.tanggalKadaluarsa || it.expiredDate).trim().slice(0, 32) : null
            ]
          );
        }
      });

      if (isNew) {
        stats.poNew++;
        console.log(`  [+] Surat Jalan / PO Baru: ${resolvedPoId} (${po.nomorPoAsn || '-'} • ${rawItems.length} SKU)`);
      } else {
        stats.poUpdated++;
        console.log(`  [*] Surat Jalan / PO Diperbarui: ${resolvedPoId} (${po.nomorPoAsn || '-'} • ${rawItems.length} SKU)`);
      }
    }
  }

  // ------------------------------------------------------------------
  // 13. UPDATE SYSTEM META SYNC TIMESTAMPS
  // ------------------------------------------------------------------
  const syncModules = [];
  if (meta1) {
    syncModules.push(
      { module: 'GATE_COORDINATOR', ts: Number(meta1.gateUpdatedAt || meta1.queuesUpdatedAt) || 1, id: meta1.lastRecordId || null, act: meta1.lastAction || null },
      { module: 'UNLOADING_COORDINATOR', ts: Number(meta1.unloadingUpdatedAt || meta1.queuesUpdatedAt) || 1, id: null, act: null },
      { module: 'ROLES', ts: Number(meta1.rolesUpdatedAt) || 1, id: null, act: null },
      { module: 'USERS', ts: Number(meta1.usersUpdatedAt) || 1, id: null, act: null },
      { module: 'MASTER_SKU', ts: cloudSkuMs || 1, id: null, act: null },
      { module: 'SCHEDULE_INBOUND', ts: cloudSchedMs || 1, id: null, act: null },
      { module: 'NOTIFICATIONS', ts: cloudNotifMs || Number(meta1.notificationsUpdatedAt) || 1, id: null, act: null },
      { module: 'FU_SELLER', ts: cloudFuMs || 1, id: meta11?.lastRecordId || null, act: meta11?.lastAction || null }
    );
  }
  if (cloudCreatePoMs > 0 || meta12 || stats.poNew > 0 || stats.poUpdated > 0) {
    syncModules.push({
      module: 'CREATE_PO',
      ts: cloudCreatePoMs || 1,
      id: meta12?.lastPoId || null,
      act: meta12?.lastAction || 'SYNC_DB12'
    });
  }

  for (const m of syncModules) {
    await query(
      `INSERT INTO system_meta_sync (module, updated_at_ms, last_record_id, last_action)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         updated_at_ms = GREATEST(updated_at_ms, VALUES(updated_at_ms)),
         last_record_id = COALESCE(VALUES(last_record_id), last_record_id),
         last_action = COALESCE(VALUES(last_action), last_action)`,
      [m.module, m.ts, m.id, m.act]
    );
  }

  console.log('\n======================================================================');
  console.log('HASIL REKAPITULASI SINKRONISASI INKREMENTAL 12-CLUSTER KE MYSQL');
  console.log('======================================================================');
  console.log(`- Inbound Gate        : Baru: ${stats.gateNew} | Diperbarui: ${stats.gateUpdated}`);
  console.log(`- Roles (57 kolom)    : Baru: ${stats.rolesNew} | Diperbarui: ${stats.rolesUpdated}`);
  console.log(`- Pengguna (Users)    : Baru: ${stats.usersNew} | Diperbarui: ${stats.usersUpdated}`);
  console.log(`- Inbound Unloading   : Baru: ${stats.unlNew} | Diperbarui: ${stats.unlUpdated}`);
  console.log(`- Foto Gate           : Baru: ${stats.photosGateNew} | Diperbarui: ${stats.photosGateUpdated}`);
  console.log(`- Foto Unloading      : Baru: ${stats.photosUnlNew} | Diperbarui: ${stats.photosUnlUpdated}`);
  console.log(`- Berita Acara (BA)   : Baru: ${stats.baNew} | Diperbarui: ${stats.baUpdated}`);
  console.log(`- Notifikasi Log      : Baru: ${stats.notifNew}`);
  console.log(`- Master SKU          : Baru: ${stats.skuNew} | Diperbarui: ${stats.skuUpdated}`);
  console.log(`- Inbound Schedule    : Baru: ${stats.schedNew} | Diperbarui: ${stats.schedUpdated}`);
  console.log(`- File PDF Dokumen    : Baru: ${stats.pdfNew} | Diperbarui: ${stats.pdfUpdated}`);
  console.log(`- Kasus FU Seller     : Baru: ${stats.fuNew} | Diperbarui: ${stats.fuUpdated}`);
  console.log(`- Surat Jalan (PO)    : Baru: ${stats.poNew} | Diperbarui: ${stats.poUpdated}`);
  if (stats.deletedCleaned > 0) {
    console.log(`- Data Terhapus Bersih: ${stats.deletedCleaned} record`);
  }
  console.log('======================================================================\n');
  return stats;
}

export async function syncFirebaseToMysql() {
  return await syncAll();
}

export { syncAll };

const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isDirectRun) {
  syncAll().then(async () => {
    await pool.end();
    process.exit(0);
  }).catch(async (err) => {
    console.error('FATAL SYNC ERROR:', err);
    try { await pool.end(); } catch {}
    process.exit(1);
  });
}
