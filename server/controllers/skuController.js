import { query, execute, withTransaction } from '../config/database.js';

export async function getAllSku(req, res) {
  try {
    const { search, limit, offset } = req.query;
    let sql = 'SELECT * FROM master_sku';
    const params = [];

    if (search) {
      sql += ' WHERE kode_sku LIKE ? OR sku_deskripsi LIKE ? OR sku_varian LIKE ?';
      const term = `%${search}%`;
      params.push(term, term, term);
    }

    sql += ' ORDER BY kode_sku ASC';

    if (limit) {
      sql += ' LIMIT ? OFFSET ?';
      params.push(parseInt(limit, 10), parseInt(offset || 0, 10));
    }

    const rows = await query(sql, params);
    const formatted = rows.map(s => ({
      id: s.id,
      sku: s.kode_sku,
      kodeSku: s.kode_sku,
      nama: s.sku_deskripsi,
      namaBarang: s.sku_deskripsi,
      skuDeskripsi: s.sku_deskripsi,
      varian: s.sku_varian || '',
      skuVarian: s.sku_varian || '',
      status: s.status,
      grossWeightGr: Number(s.gross_weight_gr) || 0,
      netWeightGr: Number(s.net_weight_gr) || 0,
      beratGr: Number(s.gross_weight_gr) || 0,
      panjangCm: Number(s.length_cm) || 0,
      lebarCm: Number(s.width_cm) || 0,
      tinggiCm: Number(s.height_cm) || 0,
      lengthCm: Number(s.length_cm) || 0,
      widthCm: Number(s.width_cm) || 0,
      heightCm: Number(s.height_cm) || 0,
      cbmM3: Number(s.cbm_m3) || 0,
      skuRules: s.sku_rules || 'FEFO',
      isFefo: s.sku_rules === 'FEFO',
      deskripsiRules: s.deskripsi_rules || '',
      updatedBy: s.updated_by || '',
      updatedAtMs: Number(s.updated_at_ms) || undefined
    }));

    res.json({ success: true, count: formatted.length, data: formatted });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getSingleSku(req, res) {
  try {
    const { id } = req.params;
    const rows = await query('SELECT * FROM master_sku WHERE id = ? OR kode_sku = ? LIMIT 1', [id, id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'SKU tidak ditemukan' });
    }
    const s = rows[0];
    res.json({
      success: true,
      data: {
        id: s.id,
        sku: s.kode_sku,
        kodeSku: s.kode_sku,
        nama: s.sku_deskripsi,
        namaBarang: s.sku_deskripsi,
        skuDeskripsi: s.sku_deskripsi,
        varian: s.sku_varian || '',
        skuVarian: s.sku_varian || '',
        status: s.status,
        grossWeightGr: Number(s.gross_weight_gr) || 0,
        netWeightGr: Number(s.net_weight_gr) || 0,
        beratGr: Number(s.gross_weight_gr) || 0,
        panjangCm: Number(s.length_cm) || 0,
        lebarCm: Number(s.width_cm) || 0,
        tinggiCm: Number(s.height_cm) || 0,
        cbmM3: Number(s.cbm_m3) || 0,
        skuRules: s.sku_rules || 'FEFO',
        isFefo: s.sku_rules === 'FEFO',
        deskripsiRules: s.deskripsi_rules || '',
        updatedBy: s.updated_by || '',
        updatedAtMs: Number(s.updated_at_ms) || undefined
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function saveSku(req, res) {
  try {
    const s = req.body;
    const skuCode = s.sku || s.kodeSku;
    if (!skuCode) {
      return res.status(400).json({ success: false, message: 'Kode SKU wajib diisi' });
    }
    const id = s.id || skuCode;
    const p = parseFloat(s.panjangCm || s.lengthCm) || 0;
    const l = parseFloat(s.lebarCm || s.widthCm) || 0;
    const t = parseFloat(s.tinggiCm || s.heightCm) || 0;
    const cbm = s.cbmM3 !== undefined ? parseFloat(s.cbmM3) : ((p * l * t) / 1000000);

    await execute(
      `INSERT INTO master_sku (
        id, kode_sku, sku_deskripsi, sku_varian, status, gross_weight_gr,
        net_weight_gr, length_cm, width_cm, height_cm, cbm_m3, sku_rules,
        deskripsi_rules, updated_by, updated_at_ms
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
      ) ON DUPLICATE KEY UPDATE
        kode_sku = VALUES(kode_sku),
        sku_deskripsi = VALUES(sku_deskripsi),
        sku_varian = VALUES(sku_varian),
        status = VALUES(status),
        gross_weight_gr = VALUES(gross_weight_gr),
        net_weight_gr = VALUES(net_weight_gr),
        length_cm = VALUES(length_cm),
        width_cm = VALUES(width_cm),
        height_cm = VALUES(height_cm),
        cbm_m3 = VALUES(cbm_m3),
        sku_rules = VALUES(sku_rules),
        deskripsi_rules = VALUES(deskripsi_rules),
        updated_by = VALUES(updated_by),
        updated_at_ms = VALUES(updated_at_ms)`,
      [
        id,
        skuCode,
        (s.nama || s.namaBarang || s.skuDeskripsi || '-').slice(0, 255),
        s.varian || s.skuVarian || null,
        s.status === 'Inactive' ? 'Inactive' : 'Active',
        parseFloat(s.grossWeightGr || s.beratGr) || 0,
        parseFloat(s.netWeightGr) || 0,
        p,
        l,
        t,
        cbm,
        s.skuRules || (s.isFefo ? 'FEFO' : 'FIFO'),
        s.deskripsiRules || null,
        s.updatedBy || null,
        s.updatedAtMs || Date.now()
      ]
    );

    res.json({ success: true, message: 'SKU berhasil disimpan', id });
  } catch (err) {
    console.error('Error saveSku:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function batchSaveSku(req, res) {
  try {
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Array items SKU wajib diisi' });
    }

    const validItems = items.filter(s => s && (s.sku || s.kodeSku));
    const CHUNK_SIZE = 250;

    await withTransaction(async (conn) => {
      for (let offset = 0; offset < validItems.length; offset += CHUNK_SIZE) {
        const chunk = validItems.slice(offset, offset + CHUNK_SIZE);
        const placeholders = chunk.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
        const flatParams = [];
        const nowMs = Date.now();

        for (const s of chunk) {
          const skuCode = s.sku || s.kodeSku;
          const id = s.id || skuCode;
          const p = parseFloat(s.panjangCm || s.lengthCm) || 0;
          const l = parseFloat(s.lebarCm || s.widthCm) || 0;
          const t = parseFloat(s.tinggiCm || s.heightCm) || 0;
          const cbm = s.cbmM3 !== undefined ? parseFloat(s.cbmM3) : ((p * l * t) / 1000000);

          flatParams.push(
            id,
            skuCode,
            (s.nama || s.namaBarang || s.skuDeskripsi || '-').slice(0, 255),
            s.varian || s.skuVarian || null,
            s.status === 'Inactive' ? 'Inactive' : 'Active',
            parseFloat(s.grossWeightGr || s.beratGr) || 0,
            parseFloat(s.netWeightGr) || 0,
            p,
            l,
            t,
            cbm,
            s.skuRules || (s.isFefo ? 'FEFO' : 'FIFO'),
            s.deskripsiRules || null,
            s.updatedBy || null,
            s.updatedAtMs || nowMs
          );
        }

        await conn.query(
          `INSERT INTO master_sku (
            id, kode_sku, sku_deskripsi, sku_varian, status, gross_weight_gr,
            net_weight_gr, length_cm, width_cm, height_cm, cbm_m3, sku_rules,
            deskripsi_rules, updated_by, updated_at_ms
          ) VALUES ${placeholders}
          ON DUPLICATE KEY UPDATE
            sku_deskripsi = VALUES(sku_deskripsi),
            sku_varian = VALUES(sku_varian),
            status = VALUES(status),
            gross_weight_gr = VALUES(gross_weight_gr),
            net_weight_gr = VALUES(net_weight_gr),
            length_cm = VALUES(length_cm),
            width_cm = VALUES(width_cm),
            height_cm = VALUES(height_cm),
            cbm_m3 = VALUES(cbm_m3),
            sku_rules = VALUES(sku_rules),
            deskripsi_rules = VALUES(deskripsi_rules),
            updated_by = VALUES(updated_by),
            updated_at_ms = VALUES(updated_at_ms)`,
          flatParams
        );
      }
    });

    res.json({ success: true, message: `Berhasil mengimpor ${items.length} SKU` });
  } catch (err) {
    console.error('Error batchSaveSku:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function deleteSku(req, res) {
  try {
    const { id } = req.params;
    await execute('DELETE FROM master_sku WHERE id = ? OR kode_sku = ?', [id, id]);
    res.json({ success: true, message: 'SKU berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}
