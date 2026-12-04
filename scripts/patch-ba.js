import fs from 'fs';
import { execSync } from 'child_process';

const DB6_URL = 'https://ims-oxy-db6-inbdtl-default-rtdb.asia-southeast1.firebasedatabase.app';

function queryMysql(sql) {
  try {
    const out = execSync(`"C:\\xampp\\mysql\\bin\\mysql.exe" -u root database_imsoxycom -N -e "${sql}"`).toString();
    return out.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  } catch (err) {
    return [];
  }
}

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

async function patchBa() {
  const fbBa = Object.entries(await fetch(`${DB6_URL}/oxygen_bekasi/ba_documents.json`).then(r => r.json()) || {});
  const myBa = new Set(queryMysql('SELECT id FROM ba_documents;'));
  const missingBa = fbBa.filter(([id]) => !myBa.has(id));
  console.log(`Ditemukan ${missingBa.length} dokumen BA yang belum ada di MySQL:`, missingBa.map(([id]) => id));

  if (missingBa.length === 0) return;

  let sql = `SET FOREIGN_KEY_CHECKS = 0;\nSTART TRANSACTION;\n`;
  for (const [id, ba] of missingBa) {
    if (!ba) continue;
    sql += `INSERT INTO \`ba_documents\` (\`id\`, \`nama_supplier\`, \`tanggal\`, \`tipe_kunjungan\`, \`leader_inbound\`, \`pic_inbound\`, \`schema_version\`, \`created_by\`, \`created_at_ms\`, \`updated_by\`, \`updated_at_ms\`) VALUES (${escapeSql(ba.id || id)}, ${escapeSql(ba.namaSupplier || '-')}, ${escapeDate(ba.tanggal)}, ${escapeSql(ba.tipeKunjungan)}, ${escapeSql(ba.leaderInbound)}, ${escapeSql(Array.isArray(ba.picInbound) ? ba.picInbound.join(', ') : ba.picInbound)}, ${ba.schemaVersion || 2}, ${escapeSql(ba.createdBy)}, ${ba.createdAtMs || 'NULL'}, ${escapeSql(ba.updatedBy)}, ${ba.updatedAtMs || 'NULL'});\n`;

    if (Array.isArray(ba.lines)) {
      for (const l of ba.lines) {
        if (!l) continue;
        sql += `INSERT INTO \`ba_document_lines\` (\`ba_document_id\`, \`no_sj\`, \`sku\`, \`nama_barang\`, \`varian\`, \`qty_pcs\`, \`qty_surat_jalan\`, \`qty_fisik\`, \`selisih\`, \`kondisi_barang\`, \`kategori_tolakan\`, \`keterangan\`, \`foto_barang\`) VALUES (${escapeSql(ba.id || id)}, ${escapeSql(l.noSj || '-')}, ${escapeSql(l.sku || '-')}, ${escapeSql(l.namaBarang || '-')}, ${escapeSql(l.varian)}, ${parseInt(l.qtyPcs) || 0}, ${parseInt(l.qtySuratJalan) || 0}, ${parseInt(l.qtyFisik) || 0}, ${parseInt(l.selisih) || 0}, ${escapeSql(l.kondisiBarang)}, ${escapeSql(l.kategoriTolakan)}, ${escapeSql(l.keterangan)}, ${escapeSql(l.fotoBarang)});\n`;
      }
    }

    if (Array.isArray(ba.armada)) {
      for (const arm of ba.armada) {
        if (!arm) continue;
        sql += `INSERT INTO \`ba_document_armada\` (\`ba_document_id\`, \`inbound_id\`, \`no_antrian\`, \`no_polisi\`, \`nama_driver\`) VALUES (${escapeSql(ba.id || id)}, ${escapeSql(arm.id)}, ${escapeSql(arm.noAntrian)}, ${escapeSql(arm.noPolisi)}, ${escapeSql(arm.namaDriver)});\n`;
      }
    }
  }

  sql += `COMMIT;\nSET FOREIGN_KEY_CHECKS = 1;\n`;
  fs.writeFileSync('migration_sql/patch_ba.sql', sql, 'utf8');
  execSync('"C:\\xampp\\mysql\\bin\\mysql.exe" --max_allowed_packet=500M -u root database_imsoxycom -e "source migration_sql/patch_ba.sql"');
  console.log('✅ Dokumen BA baru berhasil diimpor!');
}

patchBa().catch(console.error);
