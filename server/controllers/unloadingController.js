import { query, execute, withTransaction } from '../config/database.js';
import sseHub from '../sse/sseHub.js';
import { formatDateTimeSql } from '../utils/sqlDate.js';

export async function getAllUnloading(req, res) {
  try {
    const rows = await query('SELECT * FROM inbound_unloading');
    const formatted = rows.map(u => ({
      id: u.inbound_id,
      namaBrand: u.nama_brand || '',
      unloadingStatus: u.unloading_status,
      qcOfficer: u.qc_officer || '',
      adminSjOfficer: u.admin_sj_officer || '',
      adminPdfSjOfficer: u.admin_pdf_sj_officer || '',
      totalKoli: Number(u.total_koli) || 0,
      totalPcs: Number(u.total_pcs) || 0,
      totalPalet: Number(u.total_palet) || 0,
      waktuStartUnloading: u.waktu_start_unloading || '',
      waktuFinishUnloading: u.waktu_finish_unloading || '',
      waktuUploadSj: u.waktu_upload_sj || '',
      waktuUploadPdfSj: u.waktu_upload_pdf_sj || '',
      pdfSjDoFileName: u.pdf_sj_do_filename || '',
      pdfSjDoFileSize: Number(u.pdf_sj_do_filesize) || 0,
      alasanLateAntrian: u.alasan_late_antrian || '',
      petugasAlasanAntrian: u.petugas_alasan_antrian || '',
      waktuInputAlasanAntrian: u.waktu_input_alasan_antrian || '',
      alasanDelayBongkar: u.alasan_delay_bongkar || '',
      petugasAlasanBongkar: u.petugas_alasan_bongkar || '',
      waktuInputAlasanBongkar: u.waktu_input_alasan_bongkar || '',
      waktuStartReceive: u.waktu_start_receive || '',
      waktuFinishReceive: u.waktu_finish_receive || '',
      statusSlaReceive: u.status_sla_receive || '',
      alasanDelayReceive: u.alasan_delay_receive || '',
      hasFotoStart: Boolean(u.has_foto_start),
      hasFotoFinish: Boolean(u.has_foto_finish),
      hasFotoBarang: Boolean(u.has_foto_barang),
      hasFotoDokumen: Boolean(u.has_foto_dokumen),
      hasPdfSjDo: Boolean(u.has_pdf_sj_do),
      updatedAtMs: Number(u.updated_at_ms) || undefined
    }));
    res.json({ success: true, data: formatted });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getSingleUnloading(req, res) {
  try {
    const { id } = req.params;
    const rows = await query('SELECT * FROM inbound_unloading WHERE inbound_id = ? LIMIT 1', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Record unloading tidak ditemukan' });
    }
    const u = rows[0];
    res.json({
      success: true,
      data: {
        id: u.inbound_id,
        namaBrand: u.nama_brand || '',
        unloadingStatus: u.unloading_status,
        qcOfficer: u.qc_officer || '',
        adminSjOfficer: u.admin_sj_officer || '',
        adminPdfSjOfficer: u.admin_pdf_sj_officer || '',
        totalKoli: Number(u.total_koli) || 0,
        totalPcs: Number(u.total_pcs) || 0,
        totalPalet: Number(u.total_palet) || 0,
        waktuStartUnloading: u.waktu_start_unloading || '',
        waktuFinishUnloading: u.waktu_finish_unloading || '',
        waktuUploadSj: u.waktu_upload_sj || '',
        waktuUploadPdfSj: u.waktu_upload_pdf_sj || '',
        pdfSjDoFileName: u.pdf_sj_do_filename || '',
        pdfSjDoFileSize: Number(u.pdf_sj_do_filesize) || 0,
        alasanLateAntrian: u.alasan_late_antrian || '',
        petugasAlasanAntrian: u.petugas_alasan_antrian || '',
        waktuInputAlasanAntrian: u.waktu_input_alasan_antrian || '',
        alasanDelayBongkar: u.alasan_delay_bongkar || '',
        petugasAlasanBongkar: u.petugas_alasan_bongkar || '',
        waktuInputAlasanBongkar: u.waktu_input_alasan_bongkar || '',
        waktuStartReceive: u.waktu_start_receive || '',
        waktuFinishReceive: u.waktu_finish_receive || '',
        statusSlaReceive: u.status_sla_receive || '',
        alasanDelayReceive: u.alasan_delay_receive || '',
        hasFotoStart: Boolean(u.has_foto_start),
        hasFotoFinish: Boolean(u.has_foto_finish),
        hasFotoBarang: Boolean(u.has_foto_barang),
        hasFotoDokumen: Boolean(u.has_foto_dokumen),
        hasPdfSjDo: Boolean(u.has_pdf_sj_do),
        updatedAtMs: Number(u.updated_at_ms) || undefined
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function saveUnloading(req, res) {
  try {
    const u = req.body;
    const id = u.id || u.inboundId;
    if (!id) {
      return res.status(400).json({ success: false, message: 'ID inbound wajib diisi' });
    }

    const updatedAtMs = u.updatedAtMs || Date.now();

    await execute(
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
        id,
        u.namaBrand || '-',
        u.unloadingStatus || 'Menunggu Bongkar',
        u.qcOfficer || null,
        u.adminSjOfficer || null,
        u.adminPdfSjOfficer || null,
        parseInt(u.totalKoli, 10) || 0,
        parseInt(u.totalPcs, 10) || 0,
        parseInt(u.totalPalet, 10) || 0,
        formatDateTimeSql(u.waktuStartUnloading),
        formatDateTimeSql(u.waktuFinishUnloading),
        formatDateTimeSql(u.waktuUploadSj),
        formatDateTimeSql(u.waktuUploadPdfSj),
        u.pdfSjDoFileName || null,
        parseInt(u.pdfSjDoFileSize, 10) || 0,
        u.alasanLateAntrian || null,
        u.petugasAlasanAntrian || null,
        formatDateTimeSql(u.waktuInputAlasanAntrian),
        u.alasanDelayBongkar || null,
        u.petugasAlasanBongkar || null,
        formatDateTimeSql(u.waktuInputAlasanBongkar),
        formatDateTimeSql(u.waktuStartReceive),
        formatDateTimeSql(u.waktuFinishReceive),
        u.statusSlaReceive || null,
        u.alasanDelayReceive || null,
        u.hasFotoStart ? 1 : 0,
        u.hasFotoFinish ? 1 : 0,
        u.hasFotoBarang ? 1 : 0,
        u.hasFotoDokumen ? 1 : 0,
        u.hasPdfSjDo ? 1 : 0,
        updatedAtMs
      ]
    );

    sseHub.broadcast({
      unloadingUpdatedAt: updatedAtMs,
      lastRecordId: id,
      lastAction: 'UNLOADING_UPDATE'
    });

    res.json({ success: true, message: 'Data unloading berhasil disimpan', id });
  } catch (err) {
    console.error('Error saveUnloading:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function deleteUnloading(req, res) {
  try {
    const { id } = req.params;
    await withTransaction(async (conn) => {
      await conn.execute("DELETE FROM media_objects WHERE ref_id = ? AND ref_type = 'unloading_photo'", [id]);
      await conn.execute('DELETE FROM inbound_photos_unloading WHERE inbound_id = ?', [id]);
      await conn.execute('DELETE FROM inbound_unloading WHERE inbound_id = ?', [id]);
    });
    sseHub.broadcast({ lastRecordId: id, lastAction: 'UNLOADING_DELETE' });
    res.json({ success: true, message: 'Data unloading dan foto berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}
