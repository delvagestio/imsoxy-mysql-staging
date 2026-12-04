/**
 * SCRIPT EKSPOR DB 10: PDF SURAT JALAN / PO / DO
 */

import fs from 'fs';
import path from 'path';

const DB10_URL = 'https://ims-oxy-db10-uploadsjpdf-default-rtdb.asia-southeast1.firebasedatabase.app';
const OUTPUT_DIR = path.resolve('migration_sql');

function escapeSql(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return isFinite(val) ? String(val) : 'NULL';
  if (typeof val === 'boolean') return val ? '1' : '0';
  if (typeof val === 'object') val = JSON.stringify(val);
  const str = String(val);
  const escaped = str.replace(/[\0\x08\x09\x1a\n\r"'\\\%]/g, (char) => {
    switch (char) {
      case "\0": return "\\0";
      case "\x08": return "\\b";
      case "\x09": return "\\t";
      case "\x1a": return "\\z";
      case "\n": return "\\n";
      case "\r": return "\\r";
      case "\"": case "'": case "\\": case "%": return "\\" + char;
      default: return char;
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

async function fetchWithTimeout(url, ms = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  console.log('Menarik daftar kunci DB 10 (PDF SJ/PO/DO)...');
  const keysObj = await fetchWithTimeout(`${DB10_URL}/oxygen_bekasi/pdf_sj_do.json?shallow=true`, 15000);
  const keys = keysObj ? Object.keys(keysObj) : [];
  console.log(`Ditemukan ${keys.length} ID record di DB 10.`);

  let sql = `-- SCRIPT MIGRASI 05: STORAGE DOKUMEN PDF (DB 10)
SET FOREIGN_KEY_CHECKS = 0;
START TRANSACTION;

`;

  // Tulis per baris ke file secara append agar memori aman
  const targetFile = path.join(OUTPUT_DIR, '05_data_pdf_dokumen.sql');
  fs.writeFileSync(targetFile, sql, 'utf8');

  let successCount = 0;
  for (let i = 0; i < keys.length; i++) {
    const id = keys[i];
    const p = await fetchWithTimeout(`${DB10_URL}/oxygen_bekasi/pdf_sj_do/${encodeURIComponent(id)}.json`, 15000);
    if (p && (p.pdfSjDoData || p.pdfSjDoFileName)) {
      const line = `INSERT INTO \`inbound_pdf_documents\` (\`inbound_id\`, \`pdf_sj_do_filename\`, \`pdf_sj_do_filesize\`, \`pdf_sj_do_data\`, \`waktu_upload_pdf_sj\`, \`admin_pdf_sj_officer\`, \`no_polisi\`, \`nama_supplier\`, \`tanggal\`) VALUES (${escapeSql(id)}, ${escapeSql(p.pdfSjDoFileName || 'Dokumen_SJ.pdf')}, ${parseInt(p.pdfSjDoFileSize) || 0}, ${escapeSql(p.pdfSjDoData)}, ${escapeDateTime(p.waktuUploadPdfSj)}, ${escapeSql(p.adminPdfSjOfficer)}, ${escapeSql(p.noPolisi)}, ${escapeSql(p.namaSupplier)}, ${escapeDate(p.tanggal)}) ON DUPLICATE KEY UPDATE \`pdf_sj_do_filename\`=VALUES(\`pdf_sj_do_filename\`);\n`;
      fs.appendFileSync(targetFile, line, 'utf8');
      successCount++;
    }
    if ((i + 1) % 10 === 0 || (i + 1) === keys.length) {
      console.log(`[DB 10] Progres: ${i + 1}/${keys.length} (sukses tersimpan: ${successCount})`);
    }
  }

  fs.appendFileSync(targetFile, `COMMIT;\nSET FOREIGN_KEY_CHECKS = 1;\n`, 'utf8');
  console.log(`✅ File 05: migration_sql/05_data_pdf_dokumen.sql berhasil dibuat (${successCount} dokumen PDF)!`);
}

main().catch(console.error);
