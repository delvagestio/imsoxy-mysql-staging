import crypto from 'crypto';
import { query, execute, withTransaction } from '../config/database.js';
import sseHub from '../sse/sseHub.js';
import { formatDateOnly } from '../utils/sqlDate.js';
import { renderPoTemplatePdf } from '../services/poPdfRenderer.js';
import { buildStorageKey, createPresignedGetUrl, deleteObject, getObject, putObject } from '../services/objectStorage.js';
import { validatePoTemplatePayload, resolvePoItemsWithMasterSku } from '../validators/poSchema.js';

function formatPoItemRow(it, idx) {
  const rowNum = Number(it.row_number) || (idx + 1);
  return {
    id: it.id,
    rowNumber: rowNum,
    rowNo: rowNum,
    skuProduk: it.sku_produk || '',
    skuDeskripsi: it.sku_deskripsi || '',
    skuVarian: it.sku_varian || '',
    qty: Number(it.qty) || 0,
    basePrice: it.base_price || '',
    tanggalKadaluarsa: it.tanggal_kadaluarsa || ''
  };
}

function formatPoHeaderRow(h, items = []) {
  const totalSkuLines = Number(h.total_sku_lines) || items.length;
  const totalQty = Number(h.total_qty) || items.reduce((acc, it) => acc + (Number(it.qty) || 0), 0);
  const mode = h.input_mode || 'MANUAL';
  return {
    id: h.id,
    poId: h.id,
    scheduleId: h.schedule_id || '',
    nomorPoAsn: h.nomor_po_asn || '',
    nomorPo: h.nomor_po || h.nomor_po_asn || '',
    nomorIn: h.nomor_in || '',
    nomorAsn: h.nomor_in || '',
    tanggalPo: h.tanggal_po || '',
    tanggalKedatangan: h.tanggal_kedatangan || h.tanggal_po || '',
    namaPtSupplier: h.nama_pt_supplier || '',
    namaBrand: h.nama_brand || '',
    warehouse: h.warehouse || 'WH BEKASI',
    catatan: h.catatan || '',
    inputMode: mode,
    sourceMode: mode,
    fileName: h.file_name || '',
    totalSkuLines,
    totalSkus: totalSkuLines,
    totalQty,
    createdBy: h.created_by || '',
    createdByName: h.created_by_name || h.created_by || '',
    createdByRole: h.created_by_role || '',
    updatedBy: h.updated_by || '',
    createdAtMs: Number(h.created_at_ms) || undefined,
    updatedAtMs: Number(h.updated_at_ms) || undefined,
    createdAt: h.created_at || '',
    updatedAt: h.updated_at || '',
    items
  };
}

export async function getAllPoTemplates(req, res) {
  try {
    const headers = await query('SELECT * FROM inbound_po_templates ORDER BY updated_at_ms DESC, created_at DESC');
    if (headers.length === 0) {
      return res.json({ success: true, data: [] });
    }

    const ids = headers.map(h => h.id);
    const itemRows = await query(
      `SELECT * FROM inbound_po_template_items WHERE po_template_id IN (${ids.map(() => '?').join(',')}) ORDER BY \`row_number\` ASC, id ASC`,
      ids
    );

    const itemsByPo = new Map();
    for (const it of itemRows) {
      if (!itemsByPo.has(it.po_template_id)) itemsByPo.set(it.po_template_id, []);
      const list = itemsByPo.get(it.po_template_id);
      list.push(formatPoItemRow(it, list.length));
    }

    const formatted = headers.map(h => formatPoHeaderRow(h, itemsByPo.get(h.id) || []));
    res.json({ success: true, data: formatted });
  } catch (err) {
    console.error('Error getAllPoTemplates:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getSinglePoTemplate(req, res) {
  try {
    const { id } = req.params;
    const headers = await query('SELECT * FROM inbound_po_templates WHERE id = ? LIMIT 1', [id]);
    if (headers.length === 0) {
      return res.status(404).json({ success: false, message: 'Dokumen Template PO / Surat Jalan tidak ditemukan' });
    }
    const itemRows = await query(
      'SELECT * FROM inbound_po_template_items WHERE po_template_id = ? ORDER BY `row_number` ASC, id ASC',
      [id]
    );
    const items = itemRows.map((it, idx) => formatPoItemRow(it, idx));
    res.json({ success: true, data: formatPoHeaderRow(headers[0], items) });
  } catch (err) {
    console.error('Error getSinglePoTemplate:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function savePoTemplate(req, res) {
  try {
    const validation = validatePoTemplatePayload(req.body);
    if (!validation.ok) {
      return res.status(400).json({
        success: false,
        message: validation.message,
        zodIssues: validation.zodIssues,
        missingSkus: []
      });
    }

    const po = validation.po;
    const rawItems = validation.rawItems;
    const id = String(po.id || po.poId || req.params?.id || '').trim() || `PO-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const nomorPoAsn = String(po.nomorPoAsn || po.nomorPo || po.nomorAsn || po.nomorIn || '').trim();
    const namaPtSupplier = String(po.namaPtSupplier || po.namaSupplier || '').trim();
    const namaBrand = String(po.namaBrand || '').trim();

    // Validasi ketat terhadap tabel master_sku
    const candidateSkuCodes = Array.from(new Set(
      rawItems
        .map(it => String(it.skuProduk || it.kodeSku || it.sku || '').trim().toUpperCase())
        .filter(Boolean)
    ));

    const skuMap = new Map();
    if (candidateSkuCodes.length > 0) {
      const skuRows = await query(
        `SELECT id, kode_sku, sku_deskripsi, sku_varian FROM master_sku WHERE kode_sku IN (${candidateSkuCodes.map(() => '?').join(',')})`,
        candidateSkuCodes
      );
      for (const row of skuRows) {
        const key = String(row.kode_sku || '').trim().toUpperCase();
        if (key && !skuMap.has(key)) {
          skuMap.set(key, row);
        }
      }
    }

    const { missingSkus, resolvedItems } = resolvePoItemsWithMasterSku(rawItems, skuMap);

    if (missingSkus.length > 0) {
      return res.status(400).json({
        success: false,
        message: `${missingSkus.length} SKU ditolak karena belum terdaftar atau deskripsi kosong di Master SKU`,
        missingSkus
      });
    }

    // Sanitasi schedule_id terhadap inbound_schedules agar FK tidak pernah error
    let validScheduleId = null;
    const rawSchedId = String(po.scheduleId || po.schedule_id || '').trim();
    if (rawSchedId) {
      const schedRows = await query('SELECT id FROM inbound_schedules WHERE id = ? LIMIT 1', [rawSchedId]);
      if (schedRows.length > 0) {
        validScheduleId = schedRows[0].id;
      }
    }

    const now = Date.now();
    const createdAtMs = Number(po.createdAtMs) || now;
    const updatedAtMs = Number(po.updatedAtMs) || now;
    const totalSkuLines = resolvedItems.length;
    const totalQty = resolvedItems.reduce((sum, it) => sum + (Number(it.qty) || 0), 0);
    const inputMode = String(po.inputMode || po.sourceMode || 'MANUAL').trim().toUpperCase().slice(0, 20);
    const tanggalPo = formatDateOnly(po.tanggalPo || po.tanggalKedatangan);
    const tanggalKedatangan = formatDateOnly(po.tanggalKedatangan || po.tanggalPo);

    await withTransaction(async (conn) => {
      await conn.execute(
        `INSERT INTO inbound_po_templates (
          id, schedule_id, nomor_po_asn, nomor_po, nomor_in, tanggal_po, tanggal_kedatangan,
          nama_pt_supplier, nama_brand, warehouse, catatan, input_mode, file_name,
          total_sku_lines, total_qty, created_by, created_by_name, created_by_role,
          updated_by, created_at_ms, updated_at_ms
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          schedule_id = VALUES(schedule_id),
          nomor_po_asn = VALUES(nomor_po_asn),
          nomor_po = VALUES(nomor_po),
          nomor_in = VALUES(nomor_in),
          tanggal_po = VALUES(tanggal_po),
          tanggal_kedatangan = VALUES(tanggal_kedatangan),
          nama_pt_supplier = VALUES(nama_pt_supplier),
          nama_brand = VALUES(nama_brand),
          warehouse = VALUES(warehouse),
          catatan = VALUES(catatan),
          input_mode = VALUES(input_mode),
          file_name = VALUES(file_name),
          total_sku_lines = VALUES(total_sku_lines),
          total_qty = VALUES(total_qty),
          updated_by = VALUES(updated_by),
          updated_at_ms = VALUES(updated_at_ms)`,
        [
          id.slice(0, 64),
          validScheduleId,
          nomorPoAsn.slice(0, 120),
          (po.nomorPo || nomorPoAsn).toString().slice(0, 120),
          (po.nomorIn || po.nomorAsn) ? String(po.nomorIn || po.nomorAsn).slice(0, 120) : null,
          tanggalPo,
          tanggalKedatangan,
          namaPtSupplier.slice(0, 150),
          namaBrand.slice(0, 100),
          String(po.warehouse || 'WH BEKASI').slice(0, 50),
          po.catatan || null,
          inputMode,
          po.fileName ? String(po.fileName).slice(0, 255) : null,
          totalSkuLines,
          totalQty,
          po.createdBy ? String(po.createdBy).slice(0, 100) : null,
          (po.createdByName || po.createdBy) ? String(po.createdByName || po.createdBy).slice(0, 100) : null,
          po.createdByRole ? String(po.createdByRole).slice(0, 50) : null,
          (po.updatedBy || po.createdBy) ? String(po.updatedBy || po.createdBy).slice(0, 100) : null,
          createdAtMs,
          updatedAtMs
        ]
      );

      await conn.execute('DELETE FROM inbound_po_template_items WHERE po_template_id = ?', [id]);

      const CHUNK_SIZE = 250;
      for (let offset = 0; offset < resolvedItems.length; offset += CHUNK_SIZE) {
        const chunk = resolvedItems.slice(offset, offset + CHUNK_SIZE);
        const placeholders = chunk.map(() => '(?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
        const flatParams = [];
        for (let j = 0; j < chunk.length; j++) {
          const item = chunk[j];
          flatParams.push(
            id,
            offset + j + 1,
            item.skuProduk,
            item.skuDeskripsi,
            item.skuVarian,
            item.qty,
            item.basePrice,
            item.tanggalKadaluarsa
          );
        }
        await conn.query(
          `INSERT INTO inbound_po_template_items (
            po_template_id, \`row_number\`, sku_produk, sku_deskripsi, sku_varian, qty, base_price, tanggal_kadaluarsa
          ) VALUES ${placeholders}`,
          flatParams
        );
      }
    });

    await sseHub.broadcast({
      createPoUpdatedAt: updatedAtMs,
      lastRecordId: id,
      lastAction: 'PO_TEMPLATE_SAVE'
    });

    const savedHeaders = await query('SELECT * FROM inbound_po_templates WHERE id = ? LIMIT 1', [id]);
    const savedItems = await query('SELECT * FROM inbound_po_template_items WHERE po_template_id = ? ORDER BY `row_number` ASC, id ASC', [id]);
    const formatted = savedHeaders.length > 0
      ? formatPoHeaderRow(savedHeaders[0], savedItems.map((it, idx) => formatPoItemRow(it, idx)))
      : { id, poId: id, nomorPoAsn, namaPtSupplier, namaBrand, items: resolvedItems };

    res.json({
      success: true,
      message: 'Dokumen Template PO / Surat Jalan berhasil disimpan',
      id,
      data: formatted
    });
  } catch (err) {
    console.error('Error savePoTemplate:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function deletePoTemplate(req, res) {
  try {
    const { id } = req.params;
    const mediaRows = await query(
      "SELECT storage_key FROM media_objects WHERE ref_type = 'po_template_pdf' AND ref_id = ?",
      [id]
    ).catch(() => []);
    for (const m of mediaRows) {
      await deleteObject(m.storage_key).catch(() => null);
    }

    await withTransaction(async (conn) => {
      await conn.execute("DELETE FROM media_objects WHERE ref_type = 'po_template_pdf' AND ref_id = ?", [id]);
      await conn.execute('DELETE FROM inbound_po_template_items WHERE po_template_id = ?', [id]);
      await conn.execute('DELETE FROM inbound_po_templates WHERE id = ?', [id]);
    });

    await sseHub.broadcast({
      createPoUpdatedAt: Date.now(),
      lastRecordId: id,
      lastAction: 'PO_TEMPLATE_DELETE'
    });

    res.json({ success: true, message: 'Dokumen Template PO / Surat Jalan berhasil dihapus', id });
  } catch (err) {
    console.error('Error deletePoTemplate:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function renderPoPdf(req, res) {
  try {
    const { id } = req.params;
    const headers = await query('SELECT * FROM inbound_po_templates WHERE id = ? LIMIT 1', [id]);
    if (headers.length === 0) {
      return res.status(404).json({ success: false, message: 'Dokumen Template PO / Surat Jalan tidak ditemukan' });
    }
    const itemRows = await query(
      'SELECT * FROM inbound_po_template_items WHERE po_template_id = ? ORDER BY `row_number` ASC, id ASC',
      [id]
    );
    const poRecord = formatPoHeaderRow(headers[0], itemRows.map((it, idx) => formatPoItemRow(it, idx)));
    const rendered = renderPoTemplatePdf(poRecord);

    const storageKey = buildStorageKey('po_template_pdf', id, 'documentPdf', 'application/pdf');
    const stored = await putObject(storageKey, rendered.pdfBuffer, 'application/pdf');
    const createdBy = req.authUser?.username || poRecord.createdBy || null;

    await execute(
      `INSERT INTO media_objects (ref_type, ref_id, slot, storage_key, mime, bytes, checksum_sha256, storage_driver, created_by, deleted_at)
       VALUES ('po_template_pdf', ?, 'documentPdf', ?, 'application/pdf', ?, ?, ?, ?, NULL)
       ON DUPLICATE KEY UPDATE
         storage_key = VALUES(storage_key),
         mime = VALUES(mime),
         bytes = VALUES(bytes),
         checksum_sha256 = VALUES(checksum_sha256),
         storage_driver = VALUES(storage_driver),
         deleted_at = NULL`,
      [id, stored.storageKey, stored.bytes, rendered.documentHash, stored.driver, createdBy]
    );

    const presigned = createPresignedGetUrl({ storageKey: stored.storageKey });

    if (req.query.format === 'json') {
      return res.json({
        success: true,
        data: {
          id,
          fileName: rendered.fileName,
          bytes: stored.bytes,
          contentHash: rendered.contentHash,
          documentHash: rendered.documentHash,
          storageKey: stored.storageKey,
          url: presigned.url,
          expiresAt: presigned.expiresAt
        }
      });
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${rendered.fileName}"`);
    res.setHeader('Content-Length', rendered.pdfBuffer.length);
    res.setHeader('X-Document-Hash', rendered.documentHash);
    res.setHeader('X-Content-Hash', rendered.contentHash);
    res.send(rendered.pdfBuffer);
  } catch (err) {
    console.error('Error renderPoPdf:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function verifyPoPdf(req, res) {
  try {
    const { id } = req.params;
    const rows = await query(
      "SELECT storage_key, bytes, checksum_sha256 FROM media_objects WHERE ref_type = 'po_template_pdf' AND ref_id = ? AND slot = 'documentPdf' AND deleted_at IS NULL LIMIT 1",
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Arsip PDF Template PO belum dirender di server' });
    }
    const meta = rows[0];
    const buf = await getObject(meta.storage_key);
    if (!buf) {
      return res.status(404).json({ success: false, message: 'Berkas PDF tidak ditemukan di object storage' });
    }
    const actualHash = crypto.createHash('sha256').update(buf).digest('hex');
    const verified = actualHash === meta.checksum_sha256 && buf.length === Number(meta.bytes);

    res.json({
      success: true,
      data: {
        id,
        verified,
        documentHash: actualHash,
        expectedHash: meta.checksum_sha256,
        bytes: buf.length,
        storageKey: meta.storage_key
      }
    });
  } catch (err) {
    console.error('Error verifyPoPdf:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}
