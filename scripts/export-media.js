/**
 * SCRIPT EKSPOR MEDIA BESAR: DB 5 (FOTO BONGKAR) & DB 10 (PDF SJ/PO/DO)
 * Menggunakan shallow keys dan concurrent batching agar tidak timeout
 */

import fs from 'fs';
import path from 'path';

const CLUSTERS = {
  db5: 'https://ims-oxy-db5-fotobongkar-default-rtdb.asia-southeast1.firebasedatabase.app',
  db10: 'https://ims-oxy-db10-uploadsjpdf-default-rtdb.asia-southeast1.firebasedatabase.app'
};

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

async function fetchJson(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    return null;
  }
}

async function runPool(items, limit, fn) {
  const results = [];
  const executing = [];
  for (const item of items) {
    const p = Promise.resolve().then(() => fn(item));
    results.push(p);
    if (limit <= items.length) {
      const e = p.then(() => executing.splice(executing.indexOf(e), 1));
      executing.push(e);
      if (executing.length >= limit) {
        await Promise.race(executing);
      }
    }
  }
  return Promise.all(results);
}

async function main() {
  // 1. DB 5: Foto Bongkar QC
  console.log('Menarik daftar kunci DB 5 (Foto Bongkar QC)...');
  const keys5Obj = await fetchJson(`${CLUSTERS.db5}/oxygen_bekasi/photos_unloading.json?shallow=true`);
  const keys5 = keys5Obj ? Object.keys(keys5Obj) : [];
  console.log(`Ditemukan ${keys5.length} ID record di DB 5. Mengunduh secara paralel (batch 6)...`);

  let sql04 = `-- SCRIPT MIGRASI 04: STORAGE FOTO BONGKAR (DB 5)
SET FOREIGN_KEY_CHECKS = 0;
START TRANSACTION;

`;

  let count5 = 0;
  await runPool(keys5, 6, async (id) => {
    const p = await fetchJson(`${CLUSTERS.db5}/oxygen_bekasi/photos_unloading/${encodeURIComponent(id)}.json`);
    count5++;
    if (count5 % 10 === 0 || count5 === keys5.length) {
      console.log(`[DB 5] Progres: ${count5}/${keys5.length} foto bongkar terunduh.`);
    }
    if (p) {
      sql04 += `INSERT INTO \`inbound_photos_unloading\` (\`inbound_id\`, \`foto_start_unloading\`, \`foto_finish_unloading\`, \`foto_barang_unloading\`, \`foto_dokumen_unloading\`) VALUES (${escapeSql(id)}, ${escapeSql(p.fotoStartUnloading)}, ${escapeSql(p.fotoFinishUnloading)}, ${escapeSql(p.fotoBarangUnloading)}, ${escapeSql(p.fotoDokumenUnloading)}) ON DUPLICATE KEY UPDATE \`foto_start_unloading\`=VALUES(\`foto_start_unloading\`);\n`;
    }
  });

  sql04 += `COMMIT;\nSET FOREIGN_KEY_CHECKS = 1;\n`;
  fs.writeFileSync(path.join(OUTPUT_DIR, '04_data_foto_bongkar.sql'), sql04, 'utf8');
  console.log('✅ File 04: migration_sql/04_data_foto_bongkar.sql berhasil dibuat!');

  // 2. DB 10: Dokumen PDF SJ/DO
  console.log('\nMenarik daftar kunci DB 10 (PDF SJ/PO/DO)...');
  const keys10Obj = await fetchJson(`${CLUSTERS.db10}/oxygen_bekasi/pdf_sj_do.json?shallow=true`);
  const keys10 = keys10Obj ? Object.keys(keys10Obj) : [];
  console.log(`Ditemukan ${keys10.length} ID record di DB 10. Mengunduh secara paralel (batch 6)...`);

  let sql05 = `-- SCRIPT MIGRASI 05: STORAGE DOKUMEN PDF (DB 10)
SET FOREIGN_KEY_CHECKS = 0;
START TRANSACTION;

`;

  let count10 = 0;
  await runPool(keys10, 6, async (id) => {
    const p = await fetchJson(`${CLUSTERS.db10}/oxygen_bekasi/pdf_sj_do/${encodeURIComponent(id)}.json`);
    count10++;
    if (count10 % 10 === 0 || count10 === keys10.length) {
      console.log(`[DB 10] Progres: ${count10}/${keys10.length} PDF terunduh.`);
    }
    if (p) {
      sql05 += `INSERT INTO \`inbound_pdf_documents\` (\`inbound_id\`, \`pdf_sj_do_filename\`, \`pdf_sj_do_filesize\`, \`pdf_sj_do_data\`, \`waktu_upload_pdf_sj\`, \`admin_pdf_sj_officer\`, \`no_polisi\`, \`nama_supplier\`, \`tanggal\`) VALUES (${escapeSql(id)}, ${escapeSql(p.pdfSjDoFileName || 'Dokumen_SJ.pdf')}, ${parseInt(p.pdfSjDoFileSize) || 0}, ${escapeSql(p.pdfSjDoData)}, ${escapeDateTime(p.waktuUploadPdfSj)}, ${escapeSql(p.adminPdfSjOfficer)}, ${escapeSql(p.noPolisi)}, ${escapeSql(p.namaSupplier)}, ${escapeDate(p.tanggal)}) ON DUPLICATE KEY UPDATE \`pdf_sj_do_filename\`=VALUES(\`pdf_sj_do_filename\`);\n`;
    }
  });

  sql05 += `COMMIT;\nSET FOREIGN_KEY_CHECKS = 1;\n`;
  fs.writeFileSync(path.join(OUTPUT_DIR, '05_data_pdf_dokumen.sql'), sql05, 'utf8');
  console.log('✅ File 05: migration_sql/05_data_pdf_dokumen.sql berhasil dibuat!');

  console.log('\n🎉 SEMUA FILE MIGRASI SQL LENGKAP SELESAI DIEKSPOR!');
}

main().catch(console.error);
