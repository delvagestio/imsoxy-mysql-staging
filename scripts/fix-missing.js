import { execSync } from 'child_process';

const CLUSTERS = {
  db2: 'https://ims-oxy-db2-auth-default-rtdb.asia-southeast1.firebasedatabase.app',
  db6: 'https://ims-oxy-db6-inbdtl-default-rtdb.asia-southeast1.firebasedatabase.app',
  db10: 'https://ims-oxy-db10-uploadsjpdf-default-rtdb.asia-southeast1.firebasedatabase.app'
};

function queryMysql(sql) {
  try {
    const out = execSync(`"C:\\xampp\\mysql\\bin\\mysql.exe" -u root database_imsoxycom -N -e "${sql}"`).toString();
    return out.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  } catch (err) {
    return [];
  }
}

function runMysql(sql) {
  execSync(`"C:\\xampp\\mysql\\bin\\mysql.exe" -u root database_imsoxycom -e "${sql}"`);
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

async function fix() {
  console.log('=== MEMERIKSA DAN MENAMBAHKAN DATA YANG KURANG ===');

  // 1. Users
  const fbUsers = Object.values(await fetch(`${CLUSTERS.db2}/oxygen_bekasi/users.json`).then(r => r.json()) || {});
  const myUsers = new Set(queryMysql('SELECT username FROM users;'));
  const missingUsers = fbUsers.filter(u => u && !myUsers.has(u.username));
  console.log(`Ditemukan ${missingUsers.length} user belum ada di MySQL:`, missingUsers.map(u => u.username));

  for (const u of missingUsers) {
    const q = `INSERT INTO \`users\` (\`username\`, \`password\`, \`full_name\`, \`role\`, \`email\`, \`phone\`, \`birth_date\`, \`gender\`, \`department\`, \`is_active\`) VALUES (${escapeSql(u.username)}, ${escapeSql(u.password || '123456')}, ${escapeSql(u.fullName || u.username)}, ${escapeSql(u.role || 'Superuser')}, ${escapeSql(u.email)}, ${escapeSql(u.phone)}, ${escapeDate(u.birthDate)}, ${escapeSql(u.gender)}, ${escapeSql(u.department)}, ${u.isActive !== false ? 1 : 0}) ON DUPLICATE KEY UPDATE \`full_name\`=VALUES(\`full_name\`), \`role\`=VALUES(\`role\`);`;
    runMysql(q);
    console.log(`-> Ditambahkan user: ${u.username} (${u.fullName})`);
  }

  // 2. BA Documents
  const fbBa = Object.entries(await fetch(`${CLUSTERS.db6}/oxygen_bekasi/ba_documents.json`).then(r => r.json()) || {});
  const myBa = new Set(queryMysql('SELECT id FROM ba_documents;'));
  const missingBa = fbBa.filter(([id]) => !myBa.has(id));
  console.log(`\nDitemukan ${missingBa.length} dokumen BA belum ada di MySQL:`, missingBa.map(([id]) => id));

  for (const [id, ba] of missingBa) {
    if (!ba) continue;
    const qDoc = `INSERT INTO \`ba_documents\` (\`id\`, \`nama_supplier\`, \`tanggal\`, \`tipe_kunjungan\`, \`leader_inbound\`, \`pic_inbound\`, \`schema_version\`, \`created_by\`, \`created_at_ms\`, \`updated_by\`, \`updated_at_ms\`) VALUES (${escapeSql(ba.id || id)}, ${escapeSql(ba.namaSupplier || '-')}, ${escapeDate(ba.tanggal)}, ${escapeSql(ba.tipeKunjungan)}, ${escapeSql(ba.leaderInbound)}, ${escapeSql(Array.isArray(ba.picInbound) ? ba.picInbound.join(', ') : ba.picInbound)}, ${ba.schemaVersion || 2}, ${escapeSql(ba.createdBy)}, ${ba.createdAtMs || 'NULL'}, ${escapeSql(ba.updatedBy)}, ${ba.updatedAtMs || 'NULL'});`;
    runMysql(qDoc);
    console.log(`-> Ditambahkan BA Document: ${id} (${ba.namaSupplier} - ${ba.tanggal})`);

    if (Array.isArray(ba.lines)) {
      for (const l of ba.lines) {
        if (!l) continue;
        const qLine = `INSERT INTO \`ba_document_lines\` (\`ba_document_id\`, \`no_sj\`, \`sku\`, \`nama_barang\`, \`varian\`, \`qty_pcs\`, \`qty_surat_jalan\`, \`qty_fisik\`, \`selisih\`, \`kondisi_barang\`, \`kategori_tolakan\`, \`keterangan\`, \`foto_barang\`) VALUES (${escapeSql(ba.id || id)}, ${escapeSql(l.noSj || '-')}, ${escapeSql(l.sku || '-')}, ${escapeSql(l.namaBarang || '-')}, ${escapeSql(l.varian)}, ${parseInt(l.qtyPcs) || 0}, ${parseInt(l.qtySuratJalan) || 0}, ${parseInt(l.qtyFisik) || 0}, ${parseInt(l.selisih) || 0}, ${escapeSql(l.kondisiBarang)}, ${escapeSql(l.kategoriTolakan)}, ${escapeSql(l.keterangan)}, ${escapeSql(l.fotoBarang)});`;
        runMysql(qLine);
      }
    }

    if (Array.isArray(ba.armada)) {
      for (const arm of ba.armada) {
        if (!arm) continue;
        const qArm = `INSERT INTO \`ba_document_armada\` (\`ba_document_id\`, \`inbound_id\`, \`no_antrian\`, \`no_polisi\`, \`nama_driver\`) VALUES (${escapeSql(ba.id || id)}, ${escapeSql(arm.id)}, ${escapeSql(arm.noAntrian)}, ${escapeSql(arm.noPolisi)}, ${escapeSql(arm.namaDriver)});`;
        runMysql(qArm);
      }
    }
  }

  // 3. Cek DB 10 PDF (81 keys vs 69 records)
  const fbPdf = Object.entries(await fetch(`${CLUSTERS.db10}/oxygen_bekasi/pdf_sj_do.json`).then(r => r.json()) || {});
  const myPdf = new Set(queryMysql('SELECT inbound_id FROM inbound_pdf_documents;'));
  const missingPdf = fbPdf.filter(([id, d]) => !myPdf.has(id));
  console.log(`\nCek ${missingPdf.length} sisa ID PDF di DB 10:`);
  for (const [id, d] of missingPdf) {
    console.log(`  ID: ${id} -> Ada data PDF? ${Boolean(d && d.pdfSjDoData)} | Filename: ${d?.pdfSjDoFileName || 'KOSONG'}`);
    if (d && (d.pdfSjDoData || d.pdfSjDoFileName)) {
      const qPdf = `INSERT INTO \`inbound_pdf_documents\` (\`inbound_id\`, \`pdf_sj_do_filename\`, \`pdf_sj_do_filesize\`, \`pdf_sj_do_data\`, \`waktu_upload_pdf_sj\`, \`admin_pdf_sj_officer\`, \`no_polisi\`, \`nama_supplier\`, \`tanggal\`) VALUES (${escapeSql(id)}, ${escapeSql(d.pdfSjDoFileName || 'Dokumen_SJ.pdf')}, ${parseInt(d.pdfSjDoFileSize) || 0}, ${escapeSql(d.pdfSjDoData)}, ${escapeDateTime(d.waktuUploadPdfSj)}, ${escapeSql(d.adminPdfSjOfficer)}, ${escapeSql(d.noPolisi)}, ${escapeSql(d.namaSupplier)}, ${escapeDate(d.tanggal)}) ON DUPLICATE KEY UPDATE \`pdf_sj_do_filename\`=VALUES(\`pdf_sj_do_filename\`);`;
      runMysql(qPdf);
      console.log(`  -> Berhasil ditambahkan ke MySQL!`);
    }
  }

  console.log('\n=== SELESAI SINKRONISASI AKHIR ===');
}

fix();
