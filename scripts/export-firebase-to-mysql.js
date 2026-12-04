/**
 * SCRIPT EKSPOR & MIGRASI DATA DARI 11-CLUSTER FIREBASE RTDB KE MYSQL
 * Inbound Management System - Oxygen Commerce Warehouse Bekasi
 */

import fs from 'fs';
import path from 'path';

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
  db11: 'https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app'
};

const OUTPUT_DIR = path.resolve('migration_sql');
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// Helper SQL Escaping
function escapeSql(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return isFinite(val) ? String(val) : 'NULL';
  if (typeof val === 'boolean') return val ? '1' : '0';
  if (typeof val === 'object') {
    val = JSON.stringify(val);
  }
  const str = String(val);
  const escaped = str
    .replace(/[\0\x08\x09\x1a\n\r"'\\\%]/g, (char) => {
      switch (char) {
        case "\0": return "\\0";
        case "\x08": return "\\b";
        case "\x09": return "\\t";
        case "\x1a": return "\\z";
        case "\n": return "\\n";
        case "\r": return "\\r";
        case "\"": case "'": case "\\": case "%":
          return "\\" + char;
        default:
          return char;
      }
    });
  return `'${escaped}'`;
}

function escapeDate(val) {
  if (!val) return 'NULL';
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return `'${s}'`;
  const d = new Date(s);
  if (isNaN(d.getTime())) return 'NULL';
  return `'${d.toISOString().slice(0, 10)}'`;
}

function escapeDateTime(val) {
  if (!val) return 'NULL';
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(s)) {
    return `'${s.length === 16 ? s + ':00' : s}'`;
  }
  const d = new Date(s);
  if (isNaN(d.getTime())) return 'NULL';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `'${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}'`;
}

async function fetchJson(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.error(`Fetch error ${url}:`, err.message);
    return null;
  }
}

async function main() {
  console.log('=== MEMULAI PENARIKAN DATA DARI 11-CLUSTER FIREBASE ===');

  // -------------------------------------------------------------
  // 1. FILE 01: DATA OPERASIONAL & MASTER TEKS (DB1, DB2, DB3, DB6, DB7, DB9, DB11)
  // -------------------------------------------------------------
  console.log('\n[1/5] Menarik DB 1 (Gate & Sequence)...');
  const [meta1, queuesGateRaw] = await Promise.all([
    fetchJson(`${CLUSTERS.db1}/oxygen_bekasi/meta.json`),
    fetchJson(`${CLUSTERS.db1}/oxygen_bekasi/queues_gate.json`)
  ]);

  let sql01 = `-- SCRIPT MIGRASI 01: DATA OPERASIONAL & INTI
-- Inbound Management System (Oxygen Commerce Warehouse Bekasi)
-- Generated at: ${new Date().toISOString()}

SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;

`;

  // DB 1: daily_queue_sequence
  if (meta1 && meta1.maxDailySeqDate) {
    sql01 += `-- Engine Daily Queue Sequence\n`;
    sql01 += `INSERT INTO \`daily_queue_sequence\` (\`tanggal\`, \`last_sequence\`) VALUES (${escapeDate(meta1.maxDailySeqDate)}, ${meta1.maxDailySeqVal || 0}) ON DUPLICATE KEY UPDATE \`last_sequence\`=VALUES(\`last_sequence\`);\n\n`;
  }

  // DB 1: system_meta_sync
  if (meta1) {
    sql01 += `-- System Coordinator Meta Sync\n`;
    sql01 += `INSERT INTO \`system_meta_sync\` (\`module\`, \`updated_at_ms\`, \`last_record_id\`, \`last_action\`) VALUES ('GATE_COORDINATOR', ${meta1.gateUpdatedAt || 0}, ${escapeSql(meta1.lastRecordId)}, ${escapeSql(meta1.lastAction)}) ON DUPLICATE KEY UPDATE \`updated_at_ms\`=VALUES(\`updated_at_ms\`);\n\n`;
  }

  // DB 1: inbound_gate
  const queuesGate = queuesGateRaw ? Object.values(queuesGateRaw) : [];
  console.log(`-> Ditemukan ${queuesGate.length} baris data gate.`);
  if (queuesGate.length > 0) {
    sql01 += `-- Data Inbound Gate (${queuesGate.length} records)\n`;
    for (const r of queuesGate) {
      if (!r || !r.id) continue;
      sql01 += `INSERT INTO \`inbound_gate\` (\`id\`, \`no_antrian\`, \`tanggal\`, \`no_polisi\`, \`tipe_kendaraan\`, \`nama_driver\`, \`no_hp_driver\`, \`nama_supplier\`, \`status\`, \`waktu_masuk\`, \`security_masuk\`, \`waktu_keluar\`, \`security_keluar\`, \`catatan\`, \`schedule_id\`, \`has_foto_masuk\`, \`has_foto_keluar\`, \`created_at_ms\`, \`updated_at_ms\`) VALUES (${escapeSql(r.id)}, ${escapeSql(r.noAntrian || '001')}, ${escapeDate(r.tanggal)}, ${escapeSql(r.noPolisi || '-')}, ${escapeSql(r.tipeKendaraan || '-')}, ${escapeSql(r.namaDriver || '-')}, ${escapeSql(r.noHpDriver)}, ${escapeSql(r.namaSupplier || '-')}, ${escapeSql(r.status || 'Masuk')}, ${escapeDateTime(r.waktuMasuk)}, ${escapeSql(r.securityMasuk)}, ${escapeDateTime(r.waktuKeluar)}, ${escapeSql(r.securityKeluar)}, ${escapeSql(r.catatan)}, ${escapeSql(r.scheduleId)}, ${r.hasFotoMasuk ? 1 : 0}, ${r.hasFotoKeluar ? 1 : 0}, ${r.createdAtMs || 'NULL'}, ${r.updatedAtMs || 'NULL'}) ON DUPLICATE KEY UPDATE \`status\`=VALUES(\`status\`), \`updated_at_ms\`=VALUES(\`updated_at_ms\`);\n`;
    }
    sql01 += `\n`;
  }

  // DB 2: roles & users
  console.log('[2/5] Menarik DB 2 (Roles & Users)...');
  const [rolesRaw, usersRaw] = await Promise.all([
    fetchJson(`${CLUSTERS.db2}/oxygen_bekasi/roles.json`),
    fetchJson(`${CLUSTERS.db2}/oxygen_bekasi/users.json`)
  ]);

  const roles = rolesRaw ? (Array.isArray(rolesRaw) ? rolesRaw : Object.values(rolesRaw)) : [];
  console.log(`-> Ditemukan ${roles.length} roles.`);
  if (roles.length > 0) {
    sql01 += `-- Data Roles (${roles.length} records)\n`;
    for (const ro of roles) {
      if (!ro || !ro.roleName) continue;
      sql01 += `INSERT INTO \`roles\` (\`role_name\`, \`is_system\`, \`can_verify_ba_inbound\`, \`can_receive_gate_in_speaker_alert\`, \`can_input_inbound\`, \`can_view_pending\`, \`can_edit_active_vehicle\`, \`can_edit_active_vehicle_photo\`, \`can_delete_active_vehicle\`, \`can_view_unloading\`, \`can_input_qc_photos\`, \`can_process_unloading\`, \`can_input_qc_brand_palet\`, \`can_input_admin_pcs_koli\`, \`can_input_sj_do\`, \`can_upload_pdf_sj_do\`, \`can_action_fu_seller\`, \`can_input_sla_reason\`, \`can_export_pdf\`, \`can_export_csv\`, \`can_view_monitoring\`, \`can_view_monitor_metrics\`, \`can_delete_inbound_data\`, \`can_manage_ba_inbound\`, \`can_manage_ba_tolakan\`, \`can_manage_users\`, \`can_manage_roles\`, \`can_manage_cloud_db\`, \`can_force_db_2ways\`, \`can_manage_master_sku\`, \`can_input_schedule_inbound\`, \`can_view_schedule_inbound\`, \`can_edit_schedule_inbound\`, \`can_delete_schedule_inbound\`, \`can_reschedule_inbound\`) VALUES (${escapeSql(ro.roleName)}, ${ro.isSystem ? 1 : 0}, ${ro.canVerifyBaInbound ? 1 : 0}, ${ro.canReceiveGateInSpeakerAlert ? 1 : 0}, ${ro.canInputInbound ? 1 : 0}, ${ro.canViewPending ? 1 : 0}, ${ro.canEditActiveVehicle ? 1 : 0}, ${ro.canEditActiveVehiclePhoto ? 1 : 0}, ${ro.canDeleteActiveVehicle ? 1 : 0}, ${ro.canViewUnloading ? 1 : 0}, ${ro.canInputQcPhotos ? 1 : 0}, ${ro.canProcessUnloading ? 1 : 0}, ${ro.canInputQcBrandPalet ? 1 : 0}, ${ro.canInputAdminPcsKoli ? 1 : 0}, ${ro.canInputSjDo ? 1 : 0}, ${ro.canUploadPdfSjDo ? 1 : 0}, ${ro.canActionFuSeller ? 1 : 0}, ${ro.canInputSlaReason ? 1 : 0}, ${ro.canExportPdf ? 1 : 0}, ${ro.canExportCsv ? 1 : 0}, ${ro.canViewMonitoring ? 1 : 0}, ${ro.canViewMonitorMetrics ? 1 : 0}, ${ro.canDeleteInboundData ? 1 : 0}, ${ro.canManageBaInbound ? 1 : 0}, ${ro.canManageBaTolakan ? 1 : 0}, ${ro.canManageUsers ? 1 : 0}, ${ro.canManageRoles ? 1 : 0}, ${ro.canManageCloudDb ? 1 : 0}, ${ro.canForceDb2Ways ? 1 : 0}, ${ro.canManageMasterSku ? 1 : 0}, ${ro.canInputScheduleInbound ? 1 : 0}, ${ro.canViewScheduleInbound ? 1 : 0}, ${ro.canEditScheduleInbound ? 1 : 0}, ${ro.canDeleteScheduleInbound ? 1 : 0}, ${ro.canRescheduleInbound ? 1 : 0}) ON DUPLICATE KEY UPDATE \`is_system\`=VALUES(\`is_system\`);\n`;
    }
    sql01 += `\n`;
  }

  const users = usersRaw ? (Array.isArray(usersRaw) ? usersRaw : Object.values(usersRaw)) : [];
  console.log(`-> Ditemukan ${users.length} users.`);
  if (users.length > 0) {
    sql01 += `-- Data Users (${users.length} records)\n`;
    for (const u of users) {
      if (!u || !u.username) continue;
      sql01 += `INSERT INTO \`users\` (\`username\`, \`password\`, \`full_name\`, \`role\`, \`email\`, \`phone\`, \`birth_date\`, \`gender\`, \`department\`, \`is_active\`) VALUES (${escapeSql(u.username)}, ${escapeSql(u.password || '123456')}, ${escapeSql(u.fullName || u.username)}, ${escapeSql(u.role || 'Superuser')}, ${escapeSql(u.email)}, ${escapeSql(u.phone)}, ${escapeDate(u.birthDate)}, ${escapeSql(u.gender)}, ${escapeSql(u.department)}, ${u.isActive !== false ? 1 : 0}) ON DUPLICATE KEY UPDATE \`full_name\`=VALUES(\`full_name\`), \`role\`=VALUES(\`role\`);\n`;
    }
    sql01 += `\n`;
  }

  // DB 3: inbound_unloading
  console.log('[3/5] Menarik DB 3 (Unloading Progress)...');
  const unlRaw = await fetchJson(`${CLUSTERS.db3}/oxygen_bekasi/queues_unloading.json`);
  const unlList = unlRaw ? Object.values(unlRaw) : [];
  console.log(`-> Ditemukan ${unlList.length} baris data unloading.`);
  if (unlList.length > 0) {
    sql01 += `-- Data Inbound Unloading (${unlList.length} records)\n`;
    for (const u of unlList) {
      if (!u || !u.id) continue;
      sql01 += `INSERT INTO \`inbound_unloading\` (\`inbound_id\`, \`nama_brand\`, \`unloading_status\`, \`qc_officer\`, \`admin_sj_officer\`, \`admin_pdf_sj_officer\`, \`total_koli\`, \`total_pcs\`, \`total_palet\`, \`waktu_start_unloading\`, \`waktu_finish_unloading\`, \`waktu_upload_sj\`, \`waktu_upload_pdf_sj\`, \`pdf_sj_do_filename\`, \`pdf_sj_do_filesize\`, \`alasan_late_antrian\`, \`petugas_alasan_antrian\`, \`waktu_input_alasan_antrian\`, \`alasan_delay_bongkar\`, \`petugas_alasan_bongkar\`, \`waktu_input_alasan_bongkar\`, \`waktu_start_receive\`, \`waktu_finish_receive\`, \`status_sla_receive\`, \`alasan_delay_receive\`, \`has_foto_start\`, \`has_foto_finish\`, \`has_foto_barang\`, \`has_foto_dokumen\`, \`has_pdf_sj_do\`, \`updated_at_ms\`) VALUES (${escapeSql(u.id)}, ${escapeSql(u.namaBrand || '-')}, ${escapeSql(u.unloadingStatus || 'Menunggu Bongkar')}, ${escapeSql(u.qcOfficer)}, ${escapeSql(u.adminSjOfficer)}, ${escapeSql(u.adminPdfSjOfficer)}, ${parseInt(u.totalKoli) || 0}, ${parseInt(u.totalPcs) || 0}, ${parseInt(u.totalPalet) || 0}, ${escapeDateTime(u.waktuStartUnloading)}, ${escapeDateTime(u.waktuFinishUnloading)}, ${escapeDateTime(u.waktuUploadSj)}, ${escapeDateTime(u.waktuUploadPdfSj)}, ${escapeSql(u.pdfSjDoFileName)}, ${parseInt(u.pdfSjDoFileSize) || 0}, ${escapeSql(u.alasanLateAntrian)}, ${escapeSql(u.petugasAlasanAntrian)}, ${escapeDateTime(u.waktuInputAlasanAntrian)}, ${escapeSql(u.alasanDelayBongkar)}, ${escapeSql(u.petugasAlasanBongkar)}, ${escapeDateTime(u.waktuInputAlasanBongkar)}, ${escapeDateTime(u.waktuStartReceive)}, ${escapeDateTime(u.waktuFinishReceive)}, ${escapeSql(u.statusSlaReceive)}, ${escapeSql(u.alasanDelayReceive)}, ${u.hasFotoStart ? 1 : 0}, ${u.hasFotoFinish ? 1 : 0}, ${u.hasFotoBarang ? 1 : 0}, ${u.hasFotoDokumen ? 1 : 0}, ${u.hasPdfSjDo ? 1 : 0}, ${u.updatedAtMs || 'NULL'}) ON DUPLICATE KEY UPDATE \`unloading_status\`=VALUES(\`unloading_status\`), \`updated_at_ms\`=VALUES(\`updated_at_ms\`);\n`;
    }
    sql01 += `\n`;
  }

  // DB 6: ba_documents, ba_document_lines, ba_document_armada
  console.log('[4/5] Menarik DB 6 (Berita Acara Inbound)...');
  const baRaw = await fetchJson(`${CLUSTERS.db6}/oxygen_bekasi/ba_documents.json`);
  const baList = baRaw ? (Array.isArray(baRaw) ? baRaw : Object.values(baRaw)) : [];
  console.log(`-> Ditemukan ${baList.length} dokumen BA.`);
  if (baList.length > 0) {
    sql01 += `-- Data Dokumen Berita Acara (BA) Inbound\n`;
    for (const ba of baList) {
      if (!ba || !ba.id) continue;
      sql01 += `INSERT INTO \`ba_documents\` (\`id\`, \`nama_supplier\`, \`tanggal\`, \`tipe_kunjungan\`, \`leader_inbound\`, \`pic_inbound\`, \`schema_version\`, \`created_by\`, \`created_at_ms\`, \`updated_by\`, \`updated_at_ms\`) VALUES (${escapeSql(ba.id)}, ${escapeSql(ba.namaSupplier || '-')}, ${escapeDate(ba.tanggal)}, ${escapeSql(ba.tipeKunjungan)}, ${escapeSql(ba.leaderInbound)}, ${escapeSql(Array.isArray(ba.picInbound) ? ba.picInbound.join(', ') : ba.picInbound)}, ${ba.schemaVersion || 2}, ${escapeSql(ba.createdBy)}, ${ba.createdAtMs || 'NULL'}, ${escapeSql(ba.updatedBy)}, ${ba.updatedAtMs || 'NULL'}) ON DUPLICATE KEY UPDATE \`nama_supplier\`=VALUES(\`nama_supplier\`);\n`;

      if (Array.isArray(ba.lines)) {
        for (const l of ba.lines) {
          if (!l) continue;
          sql01 += `INSERT INTO \`ba_document_lines\` (\`ba_document_id\`, \`no_sj\`, \`sku\`, \`nama_barang\`, \`varian\`, \`qty_pcs\`, \`qty_surat_jalan\`, \`qty_fisik\`, \`selisih\`, \`kondisi_barang\`, \`kategori_tolakan\`, \`keterangan\`, \`foto_barang\`) VALUES (${escapeSql(ba.id)}, ${escapeSql(l.noSj || '-')}, ${escapeSql(l.sku || '-')}, ${escapeSql(l.namaBarang || '-')}, ${escapeSql(l.varian)}, ${parseInt(l.qtyPcs) || 0}, ${parseInt(l.qtySuratJalan) || 0}, ${parseInt(l.qtyFisik) || 0}, ${parseInt(l.selisih) || 0}, ${escapeSql(l.kondisiBarang)}, ${escapeSql(l.kategoriTolakan)}, ${escapeSql(l.keterangan)}, ${escapeSql(l.fotoBarang)});\n`;
        }
      }

      if (Array.isArray(ba.armada)) {
        for (const arm of ba.armada) {
          if (!arm) continue;
          sql01 += `INSERT INTO \`ba_document_armada\` (\`ba_document_id\`, \`inbound_id\`, \`no_antrian\`, \`no_polisi\`, \`nama_driver\`) VALUES (${escapeSql(ba.id)}, ${escapeSql(arm.id)}, ${escapeSql(arm.noAntrian)}, ${escapeSql(arm.noPolisi)}, ${escapeSql(arm.namaDriver)});\n`;
        }
      }
    }
    sql01 += `\n`;
  }

  // DB 7: activity_notifications
  console.log('[5/5] Menarik DB 7 (Notifikasi & Log Aktivitas)...');
  const notifRaw = await fetchJson(`${CLUSTERS.db7}/oxygen_bekasi/notifications.json`);
  const notifList = notifRaw ? Object.values(notifRaw) : [];
  console.log(`-> Ditemukan ${notifList.length} log notifikasi.`);
  if (notifList.length > 0) {
    sql01 += `-- Data Log Notifikasi (${notifList.length} records)\n`;
    for (const n of notifList) {
      if (!n || !n.id) continue;
      sql01 += `INSERT INTO \`activity_notifications\` (\`id\`, \`type\`, \`title\`, \`message\`, \`actor\`, \`record_id\`, \`icon\`, \`badge_class\`, \`created_at\`) VALUES (${escapeSql(n.id)}, ${escapeSql(n.type || 'ACTIVITY')}, ${escapeSql(n.title || 'Aktivitas')}, ${escapeSql(n.message || '-')}, ${escapeSql(n.actor || 'Sistem')}, ${escapeSql(n.recordId)}, ${escapeSql(n.icon || 'fa-bell')}, ${escapeSql(n.badgeClass || 'bg-sky-100 text-sky-800')}, ${escapeDateTime(n.time || n.created_at)}) ON DUPLICATE KEY UPDATE \`title\`=VALUES(\`title\`);\n`;
    }
    sql01 += `\n`;
  }

  // DB 9: inbound_schedules
  console.log('Menarik DB 9 (Schedule Inbound Seller)...');
  const schedRaw = await fetchJson(`${CLUSTERS.db9}/oxygen_bekasi/schedule_inbound.json`);
  const schedList = schedRaw ? Object.values(schedRaw) : [];
  console.log(`-> Ditemukan ${schedList.length} jadwal inbound.`);
  if (schedList.length > 0) {
    sql01 += `-- Data Schedule Inbound (${schedList.length} records)\n`;
    for (const sc of schedList) {
      if (!sc || !sc.id) continue;
      sql01 += `INSERT INTO \`inbound_schedules\` (\`id\`, \`tanggal_kedatangan\`, \`tanggal_po_release\`, \`nama_pt_supplier\`, \`nama_brand\`, \`qty_pcs\`, \`keterangan\`, \`warehouse\`, \`status\`, \`nomor_in\`, \`list_nomor_in\`, \`nomor_po\`, \`list_nomor_po\`, \`rescheduled_to_date\`, \`rescheduled_from_id\`, \`rescheduled_from_date\`, \`rescheduled_at\`, \`rescheduled_by\`, \`inb_record_id\`, \`no_antrian\`, \`no_polisi\`, \`driver\`, \`waktu_masuk\`, \`waktu_start_unloading\`, \`waktu_finish_unloading\`, \`waktu_upload_sj\`, \`waktu_upload_pdf_sj\`, \`has_pdf_sj_do\`, \`pdf_sj_do_filename\`, \`admin_sj_officer\`, \`admin_pdf_sj_officer\`, \`qc_officer\`, \`pintu_bongkar\`, \`total_pcs\`, \`total_koli\`, \`created_by\`, \`created_by_role\`, \`created_at_ms\`, \`updated_at_ms\`) VALUES (${escapeSql(sc.id)}, ${escapeDate(sc.tanggalKedatangan)}, ${escapeDate(sc.tanggalPoRelease)}, ${escapeSql(sc.namaPtSupplier || '-')}, ${escapeSql(sc.namaBrand || '-')}, ${parseInt(sc.qtyPcs) || 0}, ${escapeSql(sc.keterangan)}, ${escapeSql(sc.warehouse || 'WH BEKASI')}, ${escapeSql(sc.status || 'Belum Datang')}, ${escapeSql(sc.nomorIn || sc.nomorAsn)}, ${escapeSql(sc.listNomorIn)}, ${escapeSql(sc.nomorPo)}, ${escapeSql(sc.listNomorPo)}, ${escapeDate(sc.rescheduledToDate)}, ${escapeSql(sc.rescheduledFromId)}, ${escapeDate(sc.rescheduledFromDate)}, ${escapeSql(sc.rescheduledAt)}, ${escapeSql(sc.rescheduledBy)}, ${escapeSql(sc.inbRecordId)}, ${escapeSql(sc.noAntrian)}, ${escapeSql(sc.noPolisi)}, ${escapeSql(sc.driver)}, ${escapeSql(sc.waktuMasuk)}, ${escapeSql(sc.waktuStartUnloading)}, ${escapeSql(sc.waktuFinishUnloading)}, ${escapeSql(sc.waktuUploadSj)}, ${escapeSql(sc.waktuUploadPdfSj)}, ${sc.hasPdfSjDo ? 1 : 0}, ${escapeSql(sc.pdfSjDoFileName)}, ${escapeSql(sc.adminSjOfficer)}, ${escapeSql(sc.adminPdfSjOfficer)}, ${escapeSql(sc.qcOfficer)}, ${escapeSql(sc.pintuBongkar)}, ${escapeSql(sc.totalPcs)}, ${escapeSql(sc.totalKoli)}, ${escapeSql(sc.createdBy)}, ${escapeSql(sc.createdByRole)}, ${sc.createdAtMs || 'NULL'}, ${sc.updatedAtMs || 'NULL'}) ON DUPLICATE KEY UPDATE \`status\`=VALUES(\`status\`);\n`;
    }
    sql01 += `\n`;
  }

  // DB 11: inbound_followups & submissions
  console.log('Menarik DB 11 (Follow-Up Seller Kendala)...');
  const fuRaw = await fetchJson(`${CLUSTERS.db11}/oxygen_bekasi/fu_seller.json`);
  const fuList = fuRaw ? Object.values(fuRaw) : [];
  console.log(`-> Ditemukan ${fuList.length} kasus FU Seller.`);
  if (fuList.length > 0) {
    sql01 += `-- Data Kasus Follow-Up (FU) Seller\n`;
    for (const fu of fuList) {
      if (!fu || !fu.id) continue;
      sql01 += `INSERT INTO \`inbound_followups\` (\`id\`, \`inbound_id\`, \`no_polisi\`, \`nama_supplier\`, \`tanggal\`, \`status_fu_seller\`, \`kolom_fu_seller\`, \`catatan_fu_seller\`, \`waktu_fu_seller\`, \`petugas_fu_seller\`, \`waktu_done_feedback\`, \`catatan_done_feedback\`, \`petugas_done_feedback\`, \`updated_at_ms\`) VALUES (${escapeSql(fu.id)}, ${escapeSql(fu.recordId || fu.id)}, ${escapeSql(fu.noPolisi)}, ${escapeSql(fu.namaSupplier)}, ${escapeDate(fu.tanggal)}, ${escapeSql(fu.statusFuSeller || 'PENDING')}, ${escapeSql(fu.kolomFuSeller)}, ${escapeSql(fu.catatanFuSeller)}, ${escapeDateTime(fu.waktuFuSeller)}, ${escapeSql(fu.petugasFuSeller)}, ${escapeDateTime(fu.waktuDoneFeedback)}, ${escapeSql(fu.catatanDoneFeedback)}, ${escapeSql(fu.petugasDoneFeedback)}, ${fu.updatedAtMs || 'NULL'}) ON DUPLICATE KEY UPDATE \`status_fu_seller\`=VALUES(\`status_fu_seller\`);\n`;

      if (fu.fuSellerCase && Array.isArray(fu.fuSellerCase.submissions)) {
        for (const s of fu.fuSellerCase.submissions) {
          if (!s) continue;
          sql01 += `INSERT INTO \`inbound_followup_submissions\` (\`id\`, \`fu_header_id\`, \`waktu\`, \`pengirim\`, \`kolom\`, \`catatan\`, \`is_done\`, \`waktu_done_feedback\`, \`petugas_done_feedback\`, \`catatan_done_feedback\`, \`has_foto\`, \`foto_count\`) VALUES (${escapeSql(s.id || `SUB-${Date.now()}`)}, ${escapeSql(fu.id)}, ${escapeDateTime(s.waktu)}, ${escapeSql(s.pengirim)}, ${escapeSql(s.kolom)}, ${escapeSql(s.catatan)}, ${s.isDone ? 1 : 0}, ${escapeDateTime(s.waktuDoneFeedback)}, ${escapeSql(s.petugasDoneFeedback)}, ${escapeSql(s.catatanDoneFeedback)}, ${s.hasFoto ? 1 : 0}, ${s.fotoCount || 0}) ON DUPLICATE KEY UPDATE \`is_done\`=VALUES(\`is_done\`);\n`;
        }
      }
    }
    sql01 += `\n`;
  }

  sql01 += `COMMIT;\nSET FOREIGN_KEY_CHECKS = 1;\n`;
  fs.writeFileSync(path.join(OUTPUT_DIR, '01_data_operasional_dan_master.sql'), sql01, 'utf8');
  console.log('✅ File 01: migration_sql/01_data_operasional_dan_master.sql berhasil dibuat!');

  // -------------------------------------------------------------
  // 2. FILE 02: MASTER SKU GUDANG (DB 8 - 8421 rows)
  // -------------------------------------------------------------
  console.log('\n[2/5] Menarik DB 8 (Master SKU Gudang)...');
  const skuRaw = await fetchJson(`${CLUSTERS.db8}/oxygen_bekasi/master_sku.json`);
  const skuList = skuRaw ? Object.values(skuRaw) : [];
  console.log(`-> Ditemukan ${skuList.length} master SKU.`);

  let sql02 = `-- SCRIPT MIGRASI 02: MASTER SKU GUDANG (DB 8)
-- Inbound Management System (Oxygen Commerce Warehouse Bekasi)
SET FOREIGN_KEY_CHECKS = 0;
START TRANSACTION;

`;
  if (skuList.length > 0) {
    for (const sk of skuList) {
      if (!sk || !sk.kodeSku) continue;
      const id = sk.id || `${sk.kodeSku}__${(sk.skuDeskripsi || '').slice(0, 30)}`;
      sql02 += `INSERT INTO \`master_sku\` (\`id\`, \`kode_sku\`, \`sku_deskripsi\`, \`sku_varian\`, \`status\`, \`gross_weight_gr\`, \`net_weight_gr\`, \`length_cm\`, \`width_cm\`, \`height_cm\`, \`cbm_m3\`, \`sku_rules\`, \`deskripsi_rules\`, \`updated_by\`, \`updated_at_ms\`) VALUES (${escapeSql(id)}, ${escapeSql(sk.kodeSku)}, ${escapeSql(sk.skuDeskripsi || '-')}, ${escapeSql(sk.skuVarian)}, ${escapeSql(sk.status || 'Active')}, ${parseFloat(sk.grossWeightGr) || 0}, ${parseFloat(sk.netWeightGr) || 0}, ${parseFloat(sk.lengthCm) || 0}, ${parseFloat(sk.widthCm) || 0}, ${parseFloat(sk.heightCm) || 0}, ${parseFloat(sk.cbmM3) || 0}, ${escapeSql(sk.skuRules || 'FEFO')}, ${escapeSql(sk.deskripsiRules || 'First Expired First Out')}, ${escapeSql(sk.updatedBy)}, ${sk.updatedAtMs || 'NULL'}) ON DUPLICATE KEY UPDATE \`sku_deskripsi\`=VALUES(\`sku_deskripsi\`), \`cbm_m3\`=VALUES(\`cbm_m3\`);\n`;
    }
  }
  sql02 += `COMMIT;\nSET FOREIGN_KEY_CHECKS = 1;\n`;
  fs.writeFileSync(path.join(OUTPUT_DIR, '02_data_master_sku.sql'), sql02, 'utf8');
  console.log('✅ File 02: migration_sql/02_data_master_sku.sql berhasil dibuat!');

  // -------------------------------------------------------------
  // 3. FILE 03: FOTO GATE-IN & GATE-OUT (DB 4)
  // -------------------------------------------------------------
  console.log('\n[3/5] Menarik DB 4 (Foto Gate In/Out)...');
  const photosGateRaw = await fetchJson(`${CLUSTERS.db4}/oxygen_bekasi/photos_gate.json`);
  const photosGateList = photosGateRaw ? Object.entries(photosGateRaw) : [];
  console.log(`-> Ditemukan ${photosGateList.length} entri foto gate.`);

  let sql03 = `-- SCRIPT MIGRASI 03: STORAGE FOTO GATE (DB 4)
SET FOREIGN_KEY_CHECKS = 0;
START TRANSACTION;

`;
  for (const [id, p] of photosGateList) {
    if (!p) continue;
    sql03 += `INSERT INTO \`inbound_photos_gate\` (\`inbound_id\`, \`foto_masuk\`, \`foto_keluar\`) VALUES (${escapeSql(id)}, ${escapeSql(p.fotoMasuk)}, ${escapeSql(p.fotoKeluar)}) ON DUPLICATE KEY UPDATE \`foto_masuk\`=VALUES(\`foto_masuk\`), \`foto_keluar\`=VALUES(\`foto_keluar\`);\n`;
  }
  sql03 += `COMMIT;\nSET FOREIGN_KEY_CHECKS = 1;\n`;
  fs.writeFileSync(path.join(OUTPUT_DIR, '03_data_foto_gate.sql'), sql03, 'utf8');
  console.log('✅ File 03: migration_sql/03_data_foto_gate.sql berhasil dibuat!');

  // -------------------------------------------------------------
  // 4. FILE 04: FOTO PROSES BONGKAR QC (DB 5)
  // -------------------------------------------------------------
  console.log('\n[4/5] Menarik DB 5 (Foto Bongkar QC)...');
  const photosUnlRaw = await fetchJson(`${CLUSTERS.db5}/oxygen_bekasi/photos_unloading.json`);
  const photosUnlList = photosUnlRaw ? Object.entries(photosUnlRaw) : [];
  console.log(`-> Ditemukan ${photosUnlList.length} entri foto bongkar.`);

  let sql04 = `-- SCRIPT MIGRASI 04: STORAGE FOTO BONGKAR (DB 5)
SET FOREIGN_KEY_CHECKS = 0;
START TRANSACTION;

`;
  for (const [id, p] of photosUnlList) {
    if (!p) continue;
    sql04 += `INSERT INTO \`inbound_photos_unloading\` (\`inbound_id\`, \`foto_start_unloading\`, \`foto_finish_unloading\`, \`foto_barang_unloading\`, \`foto_dokumen_unloading\`) VALUES (${escapeSql(id)}, ${escapeSql(p.fotoStartUnloading)}, ${escapeSql(p.fotoFinishUnloading)}, ${escapeSql(p.fotoBarangUnloading)}, ${escapeSql(p.fotoDokumenUnloading)}) ON DUPLICATE KEY UPDATE \`foto_start_unloading\`=VALUES(\`foto_start_unloading\`);\n`;
  }
  sql04 += `COMMIT;\nSET FOREIGN_KEY_CHECKS = 1;\n`;
  fs.writeFileSync(path.join(OUTPUT_DIR, '04_data_foto_bongkar.sql'), sql04, 'utf8');
  console.log('✅ File 04: migration_sql/04_data_foto_bongkar.sql berhasil dibuat!');

  // -------------------------------------------------------------
  // 5. FILE 05: DOKUMEN PDF SJ / PO / DO (DB 10)
  // -------------------------------------------------------------
  console.log('\n[5/5] Menarik DB 10 (PDF SJ/PO/DO)...');
  const pdfRaw = await fetchJson(`${CLUSTERS.db10}/oxygen_bekasi/pdf_sj_do.json`);
  const pdfList = pdfRaw ? Object.entries(pdfRaw) : [];
  console.log(`-> Ditemukan ${pdfList.length} file PDF SJ/DO.`);

  let sql05 = `-- SCRIPT MIGRASI 05: STORAGE DOKUMEN PDF (DB 10)
SET FOREIGN_KEY_CHECKS = 0;
START TRANSACTION;

`;
  for (const [id, p] of pdfList) {
    if (!p) continue;
    sql05 += `INSERT INTO \`inbound_pdf_documents\` (\`inbound_id\`, \`pdf_sj_do_filename\`, \`pdf_sj_do_filesize\`, \`pdf_sj_do_data\`, \`waktu_upload_pdf_sj\`, \`admin_pdf_sj_officer\`, \`no_polisi\`, \`nama_supplier\`, \`tanggal\`) VALUES (${escapeSql(id)}, ${escapeSql(p.pdfSjDoFileName || 'Dokumen_SJ.pdf')}, ${parseInt(p.pdfSjDoFileSize) || 0}, ${escapeSql(p.pdfSjDoData)}, ${escapeDateTime(p.waktuUploadPdfSj)}, ${escapeSql(p.adminPdfSjOfficer)}, ${escapeSql(p.noPolisi)}, ${escapeSql(p.namaSupplier)}, ${escapeDate(p.tanggal)}) ON DUPLICATE KEY UPDATE \`pdf_sj_do_filename\`=VALUES(\`pdf_sj_do_filename\`);\n`;
  }
  sql05 += `COMMIT;\nSET FOREIGN_KEY_CHECKS = 1;\n`;
  fs.writeFileSync(path.join(OUTPUT_DIR, '05_data_pdf_dokumen.sql'), sql05, 'utf8');
  console.log('✅ File 05: migration_sql/05_data_pdf_dokumen.sql berhasil dibuat!');

  console.log('\n🎉 SELURUH DATA DARI 11 DATABASE FIREBASE BERHASIL DIEKSPOR KE FOLDER `migration_sql/`!');
}

main().catch(console.error);
