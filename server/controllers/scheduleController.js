import { query, execute } from '../config/database.js';
import { formatDateSql, formatDateTimeSql } from '../utils/sqlDate.js';

export function normalizeScheduleStatus(rawStatusJadwal, legacyStatus) {
  if (rawStatusJadwal === 'tidak_ada_di_schedule' || rawStatusJadwal === 'ada_di_schedule') {
    return rawStatusJadwal;
  }
  const normalized = String(legacyStatus || '').trim().toLowerCase();
  if (normalized.includes('tidak ada di schedule') || normalized.includes('non-schedule')) {
    return 'tidak_ada_di_schedule';
  }
  return 'ada_di_schedule';
}

export function normalizeAsnStatus(rawAsnStatus, hasAsnRecord) {
  if (hasAsnRecord) return 'sudah_dilampirkan';
  if (rawAsnStatus === 'sudah_dilampirkan') return 'sudah_dilampirkan';
  return 'belum_ada';
}

export function formatScheduleRow(s) {
  const hasAsnRecord = Boolean(s.asn_record_id);
  const statusJadwal = normalizeScheduleStatus(s.status_jadwal, s.status);
  const asnStatus = normalizeAsnStatus(s.asn_status, hasAsnRecord);

  const asn = hasAsnRecord
    ? {
        id: s.asn_record_id,
        scheduleId: s.id,
        nomorAsn: s.asn_nomor || '',
        tanggalAsn: s.asn_tanggal || '',
        mediaObjectId: s.asn_media_object_id ? String(s.asn_media_object_id) : '',
        fileName: s.asn_file_name || '',
        mimeType: s.asn_mime_type || 'application/pdf',
        sizeBytes: Number(s.asn_size_bytes) || 0,
        catatan: s.asn_catatan || undefined,
        filledBy: s.asn_filled_by || '',
        filledByName: s.asn_filled_by_name || s.asn_filled_by || '',
        filledByRole: s.asn_filled_by_role || undefined,
        filledAt: s.asn_filled_at || '',
        updatedAt: s.asn_updated_at || s.asn_filled_at || '',
      }
    : null;

  return {
    id: s.id,
    tanggalKedatangan: s.tanggal_kedatangan,
    tanggalPoRelease: s.tanggal_po_release || '',
    namaPtSupplier: s.nama_pt_supplier,
    namaSupplier: s.nama_pt_supplier,
    namaBrand: s.nama_brand,
    qtyPcs: Number(s.qty_pcs) || 0,
    keterangan: s.keterangan || '',
    warehouse: s.warehouse || 'WH BEKASI',
    status: s.status,
    statusJadwal,
    asnStatus,
    asn,
    nomorIn: s.nomor_in || '',
    listNomorIn: s.list_nomor_in || '',
    nomorPo: s.nomor_po || '',
    listNomorPo: s.list_nomor_po || '',
    rescheduledToDate: s.rescheduled_to_date || '',
    rescheduledFromId: s.rescheduled_from_id || '',
    rescheduledFromDate: s.rescheduled_from_date || '',
    rescheduledAt: s.rescheduled_at || '',
    rescheduledBy: s.rescheduled_by || '',
    inbRecordId: s.inb_record_id || '',
    noAntrian: s.no_antrian || '',
    noPolisi: s.no_polisi || '',
    driver: s.driver || '',
    waktuMasuk: s.waktu_masuk || '',
    waktuStartUnloading: s.waktu_start_unloading || '',
    waktuFinishUnloading: s.waktu_finish_unloading || '',
    waktuUploadSj: s.waktu_upload_sj || '',
    waktuUploadPdfSj: s.waktu_upload_pdf_sj || '',
    hasPdfSjDo: Boolean(s.has_pdf_sj_do),
    pdfSjDoFileName: s.pdf_sj_do_filename || '',
    sjFileName: s.pdf_sj_do_filename || null,
    adminSjOfficer: s.admin_sj_officer || '',
    adminPdfSjOfficer: s.admin_pdf_sj_officer || '',
    qcOfficer: s.qc_officer || '',
    pintuBongkar: s.pintu_bongkar || '',
    totalPcs: s.total_pcs || '',
    totalKoli: s.total_koli || '',
    createdBy: s.created_by || '',
    createdByRole: s.created_by_role || '',
    createdAtMs: Number(s.created_at_ms) || undefined,
    updatedAtMs: Number(s.updated_at_ms) || undefined,
  };
}

const SCHEDULE_WITH_ASN_SELECT = `
  SELECT
    s.*,
    a.id AS asn_record_id,
    a.nomor_asn AS asn_nomor,
    a.tanggal_asn AS asn_tanggal,
    a.media_object_id AS asn_media_object_id,
    a.file_name AS asn_file_name,
    a.mime_type AS asn_mime_type,
    a.size_bytes AS asn_size_bytes,
    a.catatan AS asn_catatan,
    a.filled_by AS asn_filled_by,
    a.filled_by_name AS asn_filled_by_name,
    a.filled_by_role AS asn_filled_by_role,
    a.filled_at AS asn_filled_at,
    a.updated_at AS asn_updated_at
  FROM inbound_schedules s
  LEFT JOIN inbound_asn a ON a.schedule_id = s.id
`;

function isMissingAsnSchemaError(err) {
  return err?.code === 'ER_NO_SUCH_TABLE' || err?.code === 'ER_BAD_FIELD_ERROR';
}

export async function getAllSchedules(req, res) {
  try {
    const statusJadwalFilter = String(req.query?.statusJadwal || '').trim();
    const asnStatusFilter = String(req.query?.asnStatus || '').trim();
    const tanggalFilter = String(req.query?.tanggal || '').trim();
    const qFilter = String(req.query?.q || '').trim().toLowerCase();

    let rows;
    try {
      rows = await query(
        `${SCHEDULE_WITH_ASN_SELECT} ORDER BY s.tanggal_kedatangan ASC, s.created_at_ms DESC`
      );
    } catch (err) {
      if (!isMissingAsnSchemaError(err)) throw err;
      rows = await query(
        'SELECT * FROM inbound_schedules ORDER BY tanggal_kedatangan ASC, created_at_ms DESC'
      );
    }

    let formatted = rows.map(formatScheduleRow);

    if (
      statusJadwalFilter === 'ada_di_schedule' ||
      statusJadwalFilter === 'tidak_ada_di_schedule'
    ) {
      formatted = formatted.filter((row) => row.statusJadwal === statusJadwalFilter);
    }

    if (asnStatusFilter === 'belum_ada' || asnStatusFilter === 'sudah_dilampirkan') {
      formatted = formatted.filter((row) => row.asnStatus === asnStatusFilter);
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(tanggalFilter)) {
      formatted = formatted.filter((row) => String(row.tanggalKedatangan || '').startsWith(tanggalFilter));
    }

    if (qFilter) {
      formatted = formatted.filter((row) => {
        const haystack = [
          row.nomorPo,
          row.nomorIn,
          row.namaPtSupplier,
          row.noPolisi,
          row.asn?.nomorAsn || '',
          row.asn?.filledByName || '',
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(qFilter);
      });
    }

    res.json({ success: true, data: formatted });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getSingleSchedule(req, res) {
  try {
    const { id } = req.params;
    let rows;
    try {
      rows = await query(`${SCHEDULE_WITH_ASN_SELECT} WHERE s.id = ? LIMIT 1`, [id]);
    } catch (err) {
      if (!isMissingAsnSchemaError(err)) throw err;
      rows = await query('SELECT * FROM inbound_schedules WHERE id = ? LIMIT 1', [id]);
    }

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Jadwal inbound tidak ditemukan' });
    }

    res.json({
      success: true,
      data: formatScheduleRow(rows[0]),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

function formatToJsonString(val) {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'string') {
    try {
      JSON.parse(val);
      return val;
    } catch (e) {
      const arr = val.split(',').map(s => s.trim()).filter(Boolean);
      return JSON.stringify(arr);
    }
  }
  if (Array.isArray(val) || typeof val === 'object') {
    return JSON.stringify(val);
  }
  return JSON.stringify([String(val)]);
}

export async function saveSchedule(req, res) {
  try {
    const s = req.body;
    if (!s.id) {
      return res.status(400).json({ success: false, message: 'ID jadwal wajib diisi' });
    }

    const now = Date.now();
    const createdAtMs = s.createdAtMs || now;
    const updatedAtMs = s.updatedAtMs || now;

    const listNomorIn = formatToJsonString(s.listNomorIn || s.nomorIn || s.nomorAsn);
    const listNomorPo = formatToJsonString(s.listNomorPo || s.nomorPo);

    await execute(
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
        tanggal_po_release = VALUES(tanggal_po_release),
        nama_pt_supplier = VALUES(nama_pt_supplier),
        nama_brand = VALUES(nama_brand),
        qty_pcs = VALUES(qty_pcs),
        keterangan = VALUES(keterangan),
        warehouse = VALUES(warehouse),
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
        s.id,
        formatDateSql(s.tanggalKedatangan) || s.tanggalKedatangan,
        formatDateSql(s.tanggalPoRelease),
        s.namaPtSupplier || '-',
        s.namaBrand || '-',
        parseInt(s.qtyPcs, 10) || 0,
        s.keterangan || null,
        s.warehouse || 'WH BEKASI',
        s.status || 'Belum Datang',
        s.nomorIn || s.nomorAsn || null,
        listNomorIn,
        s.nomorPo || null,
        listNomorPo,
        formatDateSql(s.rescheduledToDate),
        s.rescheduledFromId || null,
        formatDateSql(s.rescheduledFromDate),
        formatDateTimeSql(s.rescheduledAt),
        s.rescheduledBy || null,
        s.inbRecordId || null,
        s.noAntrian || null,
        s.noPolisi || null,
        s.driver || null,
        formatDateTimeSql(s.waktuMasuk),
        formatDateTimeSql(s.waktuStartUnloading),
        formatDateTimeSql(s.waktuFinishUnloading),
        formatDateTimeSql(s.waktuUploadSj),
        formatDateTimeSql(s.waktuUploadPdfSj),
        s.hasPdfSjDo ? 1 : 0,
        s.pdfSjDoFileName || null,
        s.adminSjOfficer || null,
        s.adminPdfSjOfficer || null,
        s.qcOfficer || null,
        s.pintuBongkar || null,
        s.totalPcs || null,
        s.totalKoli || null,
        s.createdBy || null,
        s.createdByRole || null,
        createdAtMs,
        updatedAtMs
      ]
    );

    res.json({ success: true, message: 'Jadwal inbound berhasil disimpan', id: s.id });
  } catch (err) {
    console.error('Error saveSchedule:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function deleteSchedule(req, res) {
  try {
    const { id } = req.params;
    await execute('DELETE FROM inbound_schedules WHERE id = ?', [id]);
    res.json({ success: true, message: 'Jadwal inbound berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}
