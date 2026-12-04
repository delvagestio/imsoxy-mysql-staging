import { query } from '../config/database.js';

// Metadata Domain untuk pengelompokan tabel pada ERD
const TABLE_DOMAINS = {
  inbound_gate: {
    domain: 'Operasional Pos Gerbang',
    color: 'blue',
    icon: 'fa-truck-ramp-box',
    desc: 'Entitas sentral armada inbound saat masuk pos gerbang (Gate-In) hingga checkout (Gate-Out)'
  },
  inbound_unloading: {
    domain: 'Proses Bongkar & QC',
    color: 'indigo',
    icon: 'fa-boxes-packing',
    desc: 'Pencatatan aktivitas bongkar barang, hitungan palet/koli/pcs, petugas QC, & evaluasi SLA'
  },
  daily_queue_sequence: {
    domain: 'Operasional Pos Gerbang',
    color: 'blue',
    icon: 'fa-list-ol',
    desc: 'Sequence lock harian untuk alokasi nomor urut antrian (001, 002...) per tanggal'
  },
  inbound_photos_gate: {
    domain: 'Media & Berkas Digital',
    color: 'sky',
    icon: 'fa-camera',
    desc: 'Storage foto watermark bukti Gate-In (Masuk) dan Gate-Out (Keluar/Tolak)'
  },
  inbound_photos_unloading: {
    domain: 'Media & Berkas Digital',
    color: 'sky',
    icon: 'fa-images',
    desc: 'Storage foto proses bongkar QC: Start Unloading, Finish, Total Barang, dan SJ/DO'
  },
  inbound_pdf_documents: {
    domain: 'Media & Berkas Digital',
    color: 'cyan',
    icon: 'fa-file-pdf',
    desc: 'Arsip berkas digital PDF Surat Jalan, Purchase Order, dan Delivery Order'
  },
  media_objects: {
    domain: 'Media & Berkas Digital',
    color: 'sky',
    icon: 'fa-cloud-arrow-up',
    desc: 'Metadata objek media di object storage (presigned PUT/GET) untuk foto gate dan bongkar'
  },
  ba_documents: {
    domain: 'Berita Acara (BA) Fisik',
    color: 'teal',
    icon: 'fa-file-signature',
    desc: 'Dokumen Berita Acara formal ketidaksesuaian/selisih barang fisik vs surat jalan'
  },
  ba_document_lines: {
    domain: 'Berita Acara (BA) Fisik',
    color: 'teal',
    icon: 'fa-table-list',
    desc: 'Rincian baris SKU, kondisi selisih/rusak, qty surat jalan vs fisik, dan foto kendala'
  },
  ba_document_armada: {
    domain: 'Berita Acara (BA) Fisik',
    color: 'teal',
    icon: 'fa-truck',
    desc: 'Tabel relasi n:m antara dokumen Berita Acara dengan armada inbound pengangkut'
  },
  inbound_followups: {
    domain: 'Follow-Up Kendala Seller',
    color: 'purple',
    icon: 'fa-headset',
    desc: 'Header kasus kendala barang NED, damage, kemasan beda, dll yang memerlukan FU ke seller'
  },
  inbound_followup_submissions: {
    domain: 'Follow-Up Kendala Seller',
    color: 'purple',
    icon: 'fa-comments',
    desc: 'Log multi-submission kasus kendala, tindak lanjut tim operasional, feedback & foto'
  },
  inbound_schedules: {
    domain: 'Perencanaan & Master Data',
    color: 'amber',
    icon: 'fa-calendar-check',
    desc: 'Reservasi jadwal kedatangan inbound supplier, PO, ASN, dan validasi cutoff operasional'
  },
  inbound_asn: {
    domain: 'Perencanaan & Master Data',
    color: 'amber',
    icon: 'fa-file-circle-check',
    desc: 'Dokumen Advance Shipping Notice (ASN) per jadwal inbound, lampiran media_objects, dan jejak pengisi'
  },
  inbound_po_templates: {
    domain: 'Surat Jalan & Template PO',
    color: 'emerald',
    icon: 'fa-file-invoice',
    desc: 'Header dokumen Surat Jalan / Template PO (DB 12), nomor PO/ASN, tanggal, supplier, dan link jadwal'
  },
  inbound_po_template_items: {
    domain: 'Surat Jalan & Template PO',
    color: 'emerald',
    icon: 'fa-list-check',
    desc: 'Rincian baris item SKU, qty, base price, dan tanggal kadaluarsa pada Surat Jalan / Template PO'
  },
  master_sku: {
    domain: 'Perencanaan & Master Data',
    color: 'amber',
    icon: 'fa-barcode',
    desc: 'Katalog SKU aktif gudang, berat, dimensi fisik, FEFO/FIFO, dan auto-kalkulasi CBM (m3)'
  },
  users: {
    domain: 'Keamanan & Autentikasi',
    color: 'slate',
    icon: 'fa-users-gear',
    desc: 'Akun operator sistem gudang, password hash, role hak akses, dan status login'
  },
  roles: {
    domain: 'Keamanan & Autentikasi',
    color: 'slate',
    icon: 'fa-shield-halved',
    desc: 'Definisi Role-Based Access Control (RBAC) dan matriks izin aksi menu aplikasi'
  },
  activity_notifications: {
    domain: 'Sistem & Audit Log',
    color: 'rose',
    icon: 'fa-bell',
    desc: 'Feed audit trail dan log aktivitas seluruh peristiwa operasional gudang secara realtime'
  },
  system_meta_sync: {
    domain: 'Sistem & Audit Log',
    color: 'slate',
    icon: 'fa-arrows-rotate',
    desc: 'Metadata koordinasi sinkronisasi realtime antarmesin dan SSE meta coordinator'
  }
};

// Relasi antar tabel ERD
const TABLE_RELATIONS = [
  {
    id: 'rel_gate_unloading',
    fromTable: 'inbound_gate',
    fromCol: 'id',
    toTable: 'inbound_unloading',
    toCol: 'inbound_id',
    type: '1:1',
    label: 'Proses Bongkar & QC',
    cardinality: 'One to One (1:1)'
  },
  {
    id: 'rel_gate_photos_gate',
    fromTable: 'inbound_gate',
    fromCol: 'id',
    toTable: 'inbound_photos_gate',
    toCol: 'inbound_id',
    type: '1:1',
    label: 'Foto Gate In & Out',
    cardinality: 'One to One (1:1)'
  },
  {
    id: 'rel_gate_photos_unloading',
    fromTable: 'inbound_gate',
    fromCol: 'id',
    toTable: 'inbound_photos_unloading',
    toCol: 'inbound_id',
    type: '1:1',
    label: 'Foto Proses Bongkar 1-4',
    cardinality: 'One to One (1:1)'
  },
  {
    id: 'rel_gate_pdf_docs',
    fromTable: 'inbound_gate',
    fromCol: 'id',
    toTable: 'inbound_pdf_documents',
    toCol: 'inbound_id',
    type: '1:1',
    label: 'File Digital PDF SJ/DO',
    cardinality: 'One to One (1:1)'
  },
  {
    id: 'rel_gate_followups',
    fromTable: 'inbound_gate',
    fromCol: 'id',
    toTable: 'inbound_followups',
    toCol: 'inbound_id',
    type: '1:N',
    label: 'Kasus Kendala Seller',
    cardinality: 'One to Many (1:N)'
  },
  {
    id: 'rel_fu_submissions',
    fromTable: 'inbound_followups',
    fromCol: 'id',
    toTable: 'inbound_followup_submissions',
    toCol: 'fu_header_id',
    type: '1:N',
    label: 'Riwayat Submisi Kendala',
    cardinality: 'One to Many (1:N)'
  },
  {
    id: 'rel_ba_lines',
    fromTable: 'ba_documents',
    fromCol: 'id',
    toTable: 'ba_document_lines',
    toCol: 'ba_document_id',
    type: '1:N',
    label: 'Daftar Baris SKU Selisih',
    cardinality: 'One to Many (1:N)'
  },
  {
    id: 'rel_ba_armada',
    fromTable: 'ba_documents',
    fromCol: 'id',
    toTable: 'ba_document_armada',
    toCol: 'ba_document_id',
    type: '1:N',
    label: 'Armada Terkait Berita Acara',
    cardinality: 'One to Many (1:N)'
  },
  {
    id: 'rel_gate_ba_armada',
    fromTable: 'inbound_gate',
    fromCol: 'id',
    toTable: 'ba_document_armada',
    toCol: 'inbound_id',
    type: '1:N',
    label: 'Link Armada ke Dokumen BA',
    cardinality: 'One to Many (1:N)'
  },
  {
    id: 'rel_schedule_gate',
    fromTable: 'inbound_schedules',
    fromCol: 'id',
    toTable: 'inbound_gate',
    toCol: 'schedule_id',
    type: '1:N',
    label: 'Realisasi Jadwal Kedatangan',
    cardinality: 'One to Many (1:N) [Optional Ref]'
  },
  {
    id: 'rel_sku_ba_lines',
    fromTable: 'master_sku',
    fromCol: 'kode_sku',
    toTable: 'ba_document_lines',
    toCol: 'sku',
    type: '1:N',
    label: 'Katalog Master SKU',
    cardinality: 'One to Many (1:N) [SKU Code Ref]'
  },
  {
    id: 'rel_roles_users',
    fromTable: 'roles',
    fromCol: 'role_name',
    toTable: 'users',
    toCol: 'role',
    type: '1:N',
    label: 'Matriks RBAC Hak Akses',
    cardinality: 'One to Many (1:N)'
  },
  {
    id: 'rel_gate_notifications',
    fromTable: 'inbound_gate',
    fromCol: 'id',
    toTable: 'activity_notifications',
    toCol: 'record_id',
    type: '1:N',
    label: 'Audit Log Armada Terkait',
    cardinality: 'One to Many (1:N) [Audit Ref]'
  },
  {
    id: 'rel_schedule_po_templates',
    fromTable: 'inbound_schedules',
    fromCol: 'id',
    toTable: 'inbound_po_templates',
    toCol: 'schedule_id',
    type: '1:N',
    label: 'Jadwal ke Surat Jalan / PO',
    cardinality: 'One to Many (1:N) [Optional Ref]'
  },
  {
    id: 'rel_po_template_items',
    fromTable: 'inbound_po_templates',
    fromCol: 'id',
    toTable: 'inbound_po_template_items',
    toCol: 'po_template_id',
    type: '1:N',
    label: 'Daftar Item SKU Surat Jalan',
    cardinality: 'One to Many (1:N)'
  },
  {
    id: 'rel_sku_po_items',
    fromTable: 'master_sku',
    fromCol: 'kode_sku',
    toTable: 'inbound_po_template_items',
    toCol: 'sku_produk',
    type: '1:N',
    label: 'Validasi Katalog Master SKU',
    cardinality: 'One to Many (1:N) [SKU Code Ref]'
  }
];

export async function getDatabaseSchema(req, res) {
  try {
    const dbName = process.env.DB_NAME || 'database_imsoxycom';

    // 1. Ambil informasi tabel
    const tableRows = await query(`
      SELECT 
        table_name, 
        table_rows, 
        data_length, 
        index_length, 
        engine, 
        table_collation,
        create_time, 
        update_time
      FROM information_schema.tables 
      WHERE table_schema = ?
      ORDER BY table_name ASC
    `, [dbName]);

    // 2. Ambil informasi kolom
    const colRows = await query(`
      SELECT 
        table_name, 
        column_name, 
        data_type, 
        column_type, 
        column_key, 
        is_nullable, 
        column_default, 
        extra
      FROM information_schema.columns 
      WHERE table_schema = ?
      ORDER BY table_name ASC, ordinal_position ASC
    `, [dbName]);

    // Kelompokkan kolom per tabel
    const colsByTable = {};
    for (const c of colRows) {
      if (!colsByTable[c.table_name]) colsByTable[c.table_name] = [];
      colsByTable[c.table_name].push({
        name: c.column_name,
        type: c.data_type.toUpperCase(),
        fullType: c.column_type,
        isPk: c.column_key === 'PRI',
        isFk: c.column_key === 'MUL',
        key: c.column_key,
        nullable: c.is_nullable === 'YES',
        defaultValue: c.column_default,
        extra: c.extra || ''
      });
    }

    // Susun struktur entitas lengkap
    let totalRecords = 0;
    let totalDataBytes = 0;

    const tables = tableRows.map(t => {
      const meta = TABLE_DOMAINS[t.table_name] || {
        domain: 'Umum',
        color: 'slate',
        icon: 'fa-table',
        desc: 'Tabel database'
      };

      const rowCount = Number(t.table_rows) || 0;
      const dataBytes = Number(t.data_length) || 0;
      totalRecords += rowCount;
      totalDataBytes += dataBytes;

      const cols = colsByTable[t.table_name] || [];
      const primaryKey = cols.find(c => c.isPk)?.name || '-';

      return {
        name: t.table_name,
        domain: meta.domain,
        color: meta.color,
        icon: meta.icon,
        description: meta.desc,
        primaryKey,
        rowCount,
        dataLengthBytes: dataBytes,
        dataLengthFormatted: formatBytes(dataBytes),
        engine: t.engine || 'InnoDB',
        collation: t.table_collation || 'utf8mb4_unicode_ci',
        columns: cols,
        columnCount: cols.length
      };
    });

    res.json({
      success: true,
      database: dbName,
      status: 'ONLINE',
      summary: {
        totalTables: tables.length,
        totalRecords,
        totalDataBytes,
        totalDataFormatted: formatBytes(totalDataBytes),
        serverHost: process.env.DB_HOST || '127.0.0.1',
        serverPort: process.env.DB_PORT || 3306,
        connectionLimit: process.env.DB_CONNECTION_LIMIT || 20
      },
      tables,
      relations: TABLE_RELATIONS
    });
  } catch (err) {
    console.error('Error getDatabaseSchema:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getTableDataPreview(req, res) {
  try {
    const { tableName } = req.params;
    const limit = Math.min(parseInt(req.query.limit || '15', 10), 50);

    // Proteksi SQL injection: pastikan tableName ada di whitelist tabel valid
    const dbName = process.env.DB_NAME || 'database_imsoxycom';
    const check = await query(`
      SELECT table_name FROM information_schema.tables 
      WHERE table_schema = ? AND table_name = ?
    `, [dbName, tableName]);

    if (check.length === 0) {
      return res.status(404).json({ success: false, message: `Tabel '${tableName}' tidak ditemukan` });
    }

    // Ambil data sample preview
    const rows = await query(`SELECT * FROM \`${tableName}\` LIMIT ?`, [limit]);

    // Potong string panjang base64 jika ada kolom foto/pdf agar payload respons tetap ringkas
    const sanitizedRows = rows.map(r => {
      const copy = { ...r };
      for (const [k, v] of Object.entries(copy)) {
        if (typeof v === 'string' && v.length > 200 && (v.startsWith('data:image') || v.startsWith('data:application/pdf') || v.startsWith('/9j/'))) {
          copy[k] = `[BASE64_MEDIA_DATA: ${v.length} bytes]`;
        }
      }
      return copy;
    });

    res.json({
      success: true,
      tableName,
      rowCount: rows.length,
      data: sanitizedRows
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
