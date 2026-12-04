import { query, execute, withTransaction } from '../config/database.js';
import sseHub, { getWibDateStr } from '../sse/sseHub.js';
import { formatDateSql, formatDateTimeSql } from '../utils/sqlDate.js';

export async function getAllGate(req, res) {
  try {
    const rows = await query('SELECT * FROM inbound_gate ORDER BY waktu_masuk DESC');
    const formatted = rows.map(r => ({
      id: r.id,
      noAntrian: r.no_antrian,
      tanggal: r.tanggal,
      noPolisi: r.no_polisi,
      tipeKendaraan: r.tipe_kendaraan,
      namaDriver: r.nama_driver,
      noHpDriver: r.no_hp_driver || '',
      namaSupplier: r.nama_supplier,
      status: r.status,
      waktuMasuk: r.waktu_masuk,
      securityMasuk: r.security_masuk || '',
      waktuKeluar: r.waktu_keluar || '',
      securityKeluar: r.security_keluar || '',
      catatan: r.catatan || '',
      scheduleId: r.schedule_id || '',
      hasFotoMasuk: Boolean(r.has_foto_masuk),
      hasFotoKeluar: Boolean(r.has_foto_keluar),
      createdAtMs: Number(r.created_at_ms) || undefined,
      updatedAtMs: Number(r.updated_at_ms) || undefined
    }));
    res.json({ success: true, data: formatted });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getSingleGate(req, res) {
  try {
    const { id } = req.params;
    const rows = await query('SELECT * FROM inbound_gate WHERE id = ? LIMIT 1', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Record gate tidak ditemukan' });
    }
    const r = rows[0];
    res.json({
      success: true,
      data: {
        id: r.id,
        noAntrian: r.no_antrian,
        tanggal: r.tanggal,
        noPolisi: r.no_polisi,
        tipeKendaraan: r.tipe_kendaraan,
        namaDriver: r.nama_driver,
        noHpDriver: r.no_hp_driver || '',
        namaSupplier: r.nama_supplier,
        status: r.status,
        waktuMasuk: r.waktu_masuk,
        securityMasuk: r.security_masuk || '',
        waktuKeluar: r.waktu_keluar || '',
        securityKeluar: r.security_keluar || '',
        catatan: r.catatan || '',
        scheduleId: r.schedule_id || '',
        hasFotoMasuk: Boolean(r.has_foto_masuk),
        hasFotoKeluar: Boolean(r.has_foto_keluar),
        createdAtMs: Number(r.created_at_ms) || undefined,
        updatedAtMs: Number(r.updated_at_ms) || undefined
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function saveGate(req, res) {
  try {
    const r = req.body;
    if (!r.id) {
      return res.status(400).json({ success: false, message: 'ID record gate wajib diisi' });
    }

    const now = Date.now();
    const updatedAtMs = r.updatedAtMs || now;
    const createdAtMs = r.createdAtMs || now;

    await withTransaction(async (conn) => {
      // 1. Simpan Inbound Gate
      await conn.execute(
        `INSERT INTO inbound_gate (
          id, no_antrian, tanggal, no_polisi, tipe_kendaraan, nama_driver, no_hp_driver,
          nama_supplier, status, waktu_masuk, security_masuk, waktu_keluar, security_keluar,
          catatan, schedule_id, has_foto_masuk, has_foto_keluar, created_at_ms, updated_at_ms
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
        ) ON DUPLICATE KEY UPDATE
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
          updated_at_ms = VALUES(updated_at_ms)`,
        [
          r.id,
          r.noAntrian || '001',
          formatDateSql(r.tanggal) || getWibDateStr(),
          r.noPolisi || '-',
          r.tipeKendaraan || '-',
          r.namaDriver || '-',
          r.noHpDriver || null,
          r.namaSupplier || '-',
          r.status || 'Masuk',
          formatDateTimeSql(r.waktuMasuk),
          r.securityMasuk || null,
          formatDateTimeSql(r.waktuKeluar),
          r.securityKeluar || null,
          r.catatan || null,
          r.scheduleId || null,
          r.hasFotoMasuk ? 1 : 0,
          r.hasFotoKeluar ? 1 : 0,
          createdAtMs,
          updatedAtMs
        ]
      );

      // 2. Update Daily Queue Sequence jika nomor antrian baru
      const cleanDate = formatDateSql(r.tanggal);
      if (cleanDate && r.noAntrian) {
        const seqVal = parseInt(r.noAntrian, 10);
        if (!isNaN(seqVal)) {
          await conn.execute(
            `INSERT INTO daily_queue_sequence (tanggal, last_sequence)
             VALUES (?, ?)
             ON DUPLICATE KEY UPDATE last_sequence = GREATEST(last_sequence, VALUES(last_sequence))`,
            [cleanDate, seqVal]
          );
        }
      }
    });

    const parsedSeq = parseInt(r.noAntrian, 10) || 0;
    // Broadcast SSE realtime ke semua device
    sseHub.broadcast({
      gateUpdatedAt: updatedAtMs,
      maxDailySeqDate: r.tanggal || getWibDateStr(),
      maxDailySeqVal: parsedSeq,
      lastRecordId: r.id,
      lastAction: r.status === 'Keluar' ? 'GATE_OUT' : 'GATE_IN'
    });

    res.json({ success: true, message: 'Data gate berhasil disimpan', id: r.id });
  } catch (err) {
    console.error('Error saveGate:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function deleteGate(req, res) {
  try {
    const { id } = req.params;
    let gateDate = null;
    const existing = await query('SELECT tanggal FROM inbound_gate WHERE id = ? LIMIT 1', [id]);
    if (existing.length > 0) gateDate = existing[0].tanggal;

    await withTransaction(async (conn) => {
      await conn.execute("DELETE FROM media_objects WHERE ref_id = ? AND ref_type IN ('gate_photo', 'unloading_photo')", [id]);
      await conn.execute('DELETE FROM inbound_photos_gate WHERE inbound_id = ?', [id]);
      await conn.execute('DELETE FROM inbound_photos_unloading WHERE inbound_id = ?', [id]);
      await conn.execute('DELETE FROM inbound_unloading WHERE inbound_id = ?', [id]);
      await conn.execute('DELETE FROM inbound_pdf_documents WHERE inbound_id = ?', [id]);
      await conn.execute('DELETE FROM inbound_followup_submissions WHERE fu_header_id = ?', [id]);
      await conn.execute('DELETE FROM inbound_followups WHERE id = ? OR inbound_id = ?', [id, id]);
      await conn.execute('DELETE FROM inbound_gate WHERE id = ?', [id]);
    });

    let newMaxSeq = 0;
    if (gateDate) {
      const maxRows = await query('SELECT MAX(CAST(no_antrian AS UNSIGNED)) as max_seq FROM inbound_gate WHERE tanggal = ?', [gateDate]);
      newMaxSeq = (maxRows.length > 0 && maxRows[0].max_seq != null) ? Number(maxRows[0].max_seq) : 0;
      await execute('INSERT INTO daily_queue_sequence (tanggal, last_sequence) VALUES (?, ?) ON DUPLICATE KEY UPDATE last_sequence = ?', [gateDate, newMaxSeq, newMaxSeq]);
    }

    sseHub.broadcast({
      lastRecordId: id,
      lastAction: 'GATE_DELETE',
      maxDailySeqDate: gateDate || getWibDateStr(),
      maxDailySeqVal: newMaxSeq
    });
    res.json({ success: true, message: 'Data gate dan relasi berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function deleteSequenceDate(req, res) {
  try {
    const { date } = req.params;
    await execute('DELETE FROM daily_queue_sequence WHERE tanggal = ?', [date]);
    res.json({ success: true, message: `Sequence tanggal ${date} berhasil dihapus` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getTodaySequence(req, res) {
  try {
    const today = req.query.date || getWibDateStr();
    const rows = await query('SELECT last_sequence FROM daily_queue_sequence WHERE tanggal = ? LIMIT 1', [today]);
    const gateRows = await query('SELECT MAX(CAST(no_antrian AS UNSIGNED)) as max_seq FROM inbound_gate WHERE tanggal = ?', [today]);
    const actualMaxGate = (gateRows.length > 0 && gateRows[0].max_seq != null) ? Number(gateRows[0].max_seq) : 0;
    let lastSeq = rows.length > 0 ? Number(rows[0].last_sequence) || 0 : 0;

    // Rekonsiliasi sequence jika berbeda dari data riil di inbound_gate
    if (lastSeq !== actualMaxGate) {
      lastSeq = actualMaxGate;
      await execute('INSERT INTO daily_queue_sequence (tanggal, last_sequence) VALUES (?, ?) ON DUPLICATE KEY UPDATE last_sequence = ?', [today, lastSeq, lastSeq]);
    }

    const nextSeq = lastSeq + 1;
    const formatted = String(nextSeq).padStart(3, '0');
    res.json({
      success: true,
      date: today,
      nextSequence: formatted,
      nextSequenceNumber: nextSeq,
      lastSequence: lastSeq
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}
