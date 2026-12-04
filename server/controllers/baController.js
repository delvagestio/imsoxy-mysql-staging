import { query, execute, withTransaction } from '../config/database.js';
import { formatDateSql } from '../utils/sqlDate.js';

export async function getAllBa(req, res) {
  try {
    const docs = await query('SELECT * FROM ba_documents ORDER BY tanggal DESC, created_at_ms DESC');
    if (docs.length === 0) {
      return res.json({ success: true, data: [] });
    }

    const docIds = docs.map(d => d.id);
    const [lines, armada] = await Promise.all([
      query(`SELECT * FROM ba_document_lines WHERE ba_document_id IN (${docIds.map(() => '?').join(',')})`, docIds),
      query(`SELECT * FROM ba_document_armada WHERE ba_document_id IN (${docIds.map(() => '?').join(',')})`, docIds)
    ]);

    const linesByDoc = new Map();
    for (const l of lines) {
      if (!linesByDoc.has(l.ba_document_id)) linesByDoc.set(l.ba_document_id, []);
      linesByDoc.get(l.ba_document_id).push({
        noSj: l.no_sj,
        sku: l.sku,
        namaBarang: l.nama_barang,
        varian: l.varian || '',
        qtyPcs: Number(l.qty_pcs) || 0,
        qtySuratJalan: Number(l.qty_surat_jalan) || 0,
        qtyFisik: Number(l.qty_fisik) || 0,
        selisih: Number(l.selisih) || 0,
        kondisiBarang: l.kondisi_barang || '',
        kategoriTolakan: l.kategori_tolakan || '',
        keterangan: l.keterangan || '',
        fotoBarang: l.foto_barang || ''
      });
    }

    const armadaByDoc = new Map();
    for (const a of armada) {
      if (!armadaByDoc.has(a.ba_document_id)) armadaByDoc.set(a.ba_document_id, []);
      armadaByDoc.get(a.ba_document_id).push({
        id: a.inbound_id,
        noAntrian: a.no_antrian,
        noPolisi: a.no_polisi,
        namaDriver: a.nama_driver
      });
    }

    const formatted = docs.map(d => ({
      id: d.id,
      namaSupplier: d.nama_supplier,
      tanggal: d.tanggal,
      tipeKunjungan: d.tipe_kunjungan,
      leaderInbound: d.leader_inbound || '',
      picInbound: d.pic_inbound ? d.pic_inbound.split(',').map(s => s.trim()) : [],
      schemaVersion: d.schema_version || 2,
      createdBy: d.created_by || '',
      createdAtMs: Number(d.created_at_ms) || undefined,
      updatedBy: d.updated_by || '',
      updatedAtMs: Number(d.updated_at_ms) || undefined,
      lines: linesByDoc.get(d.id) || [],
      armada: armadaByDoc.get(d.id) || []
    }));

    res.json({ success: true, data: formatted });
  } catch (err) {
    console.error('Error getAllBa:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getSingleBa(req, res) {
  try {
    const { id } = req.params;
    const docs = await query('SELECT * FROM ba_documents WHERE id = ? LIMIT 1', [id]);
    if (docs.length === 0) {
      return res.status(404).json({ success: false, message: 'Dokumen BA tidak ditemukan' });
    }
    const d = docs[0];
    const [lines, armada] = await Promise.all([
      query('SELECT * FROM ba_document_lines WHERE ba_document_id = ?', [id]),
      query('SELECT * FROM ba_document_armada WHERE ba_document_id = ?', [id])
    ]);

    res.json({
      success: true,
      data: {
        id: d.id,
        namaSupplier: d.nama_supplier,
        tanggal: d.tanggal,
        tipeKunjungan: d.tipe_kunjungan,
        leaderInbound: d.leader_inbound || '',
        picInbound: d.pic_inbound ? d.pic_inbound.split(',').map(s => s.trim()) : [],
        schemaVersion: d.schema_version || 2,
        createdBy: d.created_by || '',
        createdAtMs: Number(d.created_at_ms) || undefined,
        updatedBy: d.updated_by || '',
        updatedAtMs: Number(d.updated_at_ms) || undefined,
        lines: lines.map(l => ({
          noSj: l.no_sj,
          sku: l.sku,
          namaBarang: l.nama_barang,
          varian: l.varian || '',
          qtyPcs: Number(l.qty_pcs) || 0,
          qtySuratJalan: Number(l.qty_surat_jalan) || 0,
          qtyFisik: Number(l.qty_fisik) || 0,
          selisih: Number(l.selisih) || 0,
          kondisiBarang: l.kondisi_barang || '',
          kategoriTolakan: l.kategori_tolakan || '',
          keterangan: l.keterangan || '',
          fotoBarang: l.foto_barang || ''
        })),
        armada: armada.map(a => ({
          id: a.inbound_id,
          noAntrian: a.no_antrian,
          noPolisi: a.no_polisi,
          namaDriver: a.nama_driver
        }))
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function saveBa(req, res) {
  try {
    const ba = req.body;
    if (!ba.id) {
      return res.status(400).json({ success: false, message: 'ID Dokumen BA wajib diisi' });
    }

    const now = Date.now();
    const createdAtMs = ba.createdAtMs || now;
    const updatedAtMs = ba.updatedAtMs || now;

    await withTransaction(async (conn) => {
      // 1. Simpan Header Dokumen
      await conn.execute(
        `INSERT INTO ba_documents (
          id, nama_supplier, tanggal, tipe_kunjungan, leader_inbound, pic_inbound,
          schema_version, created_by, created_at_ms, updated_by, updated_at_ms
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
        ) ON DUPLICATE KEY UPDATE
          nama_supplier = VALUES(nama_supplier),
          tanggal = VALUES(tanggal),
          tipe_kunjungan = VALUES(tipe_kunjungan),
          leader_inbound = VALUES(leader_inbound),
          pic_inbound = VALUES(pic_inbound),
          schema_version = VALUES(schema_version),
          updated_by = VALUES(updated_by),
          updated_at_ms = VALUES(updated_at_ms)`,
        [
          ba.id,
          ba.namaSupplier || '-',
          formatDateSql(ba.tanggal) || ba.tanggal,
          ba.tipeKunjungan || 'Inbound Normal',
          ba.leaderInbound || null,
          Array.isArray(ba.picInbound) ? ba.picInbound.join(', ') : ba.picInbound || null,
          ba.schemaVersion || 2,
          ba.createdBy || null,
          createdAtMs,
          ba.updatedBy || null,
          updatedAtMs
        ]
      );

      // 2. Refresh Lines (Chunked multi-row batch insert)
      await conn.execute('DELETE FROM ba_document_lines WHERE ba_document_id = ?', [ba.id]);
      const validLines = Array.isArray(ba.lines) ? ba.lines.filter(Boolean) : [];
      const LINE_CHUNK_SIZE = 250;
      for (let offset = 0; offset < validLines.length; offset += LINE_CHUNK_SIZE) {
        const chunk = validLines.slice(offset, offset + LINE_CHUNK_SIZE);
        const placeholders = chunk.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
        const flatParams = [];
        for (const l of chunk) {
          flatParams.push(
            ba.id,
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
            l.fotoBarang || null
          );
        }
        await conn.query(
          `INSERT INTO ba_document_lines (
            ba_document_id, no_sj, sku, nama_barang, varian, qty_pcs,
            qty_surat_jalan, qty_fisik, selisih, kondisi_barang, kategori_tolakan,
            keterangan, foto_barang
          ) VALUES ${placeholders}`,
          flatParams
        );
      }

      // 3. Refresh Armada (Chunked multi-row batch insert)
      await conn.execute('DELETE FROM ba_document_armada WHERE ba_document_id = ?', [ba.id]);
      const validArmada = Array.isArray(ba.armada) ? ba.armada.filter(Boolean) : [];
      const ARMADA_CHUNK_SIZE = 250;
      for (let offset = 0; offset < validArmada.length; offset += ARMADA_CHUNK_SIZE) {
        const chunk = validArmada.slice(offset, offset + ARMADA_CHUNK_SIZE);
        const placeholders = chunk.map(() => '(?, ?, ?, ?, ?)').join(', ');
        const flatParams = [];
        for (const arm of chunk) {
          flatParams.push(
            ba.id,
            arm.id || null,
            arm.noAntrian || null,
            arm.noPolisi || null,
            arm.namaDriver || null
          );
        }
        await conn.query(
          `INSERT INTO ba_document_armada (ba_document_id, inbound_id, no_antrian, no_polisi, nama_driver)
           VALUES ${placeholders}`,
          flatParams
        );
      }
    });

    res.json({ success: true, message: 'Dokumen BA berhasil disimpan', id: ba.id });
  } catch (err) {
    console.error('Error saveBa:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function deleteBa(req, res) {
  try {
    const { id } = req.params;
    await withTransaction(async (conn) => {
      await conn.execute('DELETE FROM ba_document_lines WHERE ba_document_id = ?', [id]);
      await conn.execute('DELETE FROM ba_document_armada WHERE ba_document_id = ?', [id]);
      await conn.execute('DELETE FROM ba_documents WHERE id = ?', [id]);
    });
    res.json({ success: true, message: 'Dokumen BA berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}
