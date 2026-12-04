import crypto from 'crypto';
import { query, execute } from '../config/database.js';
import { formatDateSql, formatDateTimeSql } from '../utils/sqlDate.js';
import {
  buildStorageKey,
  createPresignedGetUrl,
  createPresignedPutUrl,
  deleteObject,
  getActiveStorageDriver,
  getObject,
  parseDataUrl,
  putObject,
  sanitizeStorageKey,
  verifySignedUrlParams
} from '../services/objectStorage.js';
import { buildContentDispositionHeader } from '../services/documentPreviewService.js';

const GATE_SLOTS = [
  { key: 'fotoMasuk', legacyCol: 'foto_masuk' },
  { key: 'fotoKeluar', legacyCol: 'foto_keluar' }
];

const UNLOADING_SLOTS = [
  { key: 'fotoStartUnloading', aliases: ['fotoStartUnloading', 'foto1'], legacyCol: 'foto_start_unloading' },
  { key: 'fotoFinishUnloading', aliases: ['fotoFinishUnloading', 'foto2'], legacyCol: 'foto_finish_unloading' },
  { key: 'fotoTotalBarang', aliases: ['fotoTotalBarang', 'foto3'], legacyCol: 'foto_barang_unloading' },
  { key: 'fotoSuratJalan', aliases: ['fotoSuratJalan', 'foto4'], legacyCol: 'foto_dokumen_unloading' }
];

async function upsertMediaObjectRow({ refType, refId, slot, storageKey, mime, bytes, checksumSha256, driver, createdBy }) {
  await execute(
    `INSERT INTO media_objects (ref_type, ref_id, slot, storage_key, mime, bytes, checksum_sha256, storage_driver, created_by, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
     ON DUPLICATE KEY UPDATE
       storage_key = VALUES(storage_key),
       mime = VALUES(mime),
       bytes = VALUES(bytes),
       checksum_sha256 = VALUES(checksum_sha256),
       storage_driver = VALUES(storage_driver),
       created_by = COALESCE(VALUES(created_by), created_by),
       deleted_at = NULL`,
    [
      refType,
      refId,
      slot,
      storageKey,
      mime || 'image/jpeg',
      Number(bytes) || 0,
      checksumSha256 || null,
      driver || getActiveStorageDriver(),
      createdBy || null
    ]
  );
}

async function storeSlotDataUrl({ refType, refId, slot, rawValue, createdBy }) {
  const parsed = parseDataUrl(rawValue);
  if (!parsed) return null;

  const storageKey = buildStorageKey(refType, refId, slot, parsed.mime);
  const stored = await putObject(storageKey, parsed.buffer, parsed.mime);
  await upsertMediaObjectRow({
    refType,
    refId,
    slot,
    storageKey: stored.storageKey,
    mime: parsed.mime,
    bytes: stored.bytes,
    checksumSha256: stored.checksumSha256,
    driver: stored.driver,
    createdBy
  });
  return stored;
}

async function resolveMediaSlots({ refType, refId, slotDefs, mode = 'data', legacyQuery }) {
  const rows = await query(
    `SELECT slot, storage_key, mime, bytes, checksum_sha256, storage_driver, created_at
     FROM media_objects
     WHERE ref_type = ? AND ref_id = ? AND deleted_at IS NULL`,
    [refType, refId]
  );

  const bySlot = new Map(rows.map((r) => [r.slot, r]));
  const result = {};
  const mediaObjects = {};
  let missingCount = 0;

  for (const def of slotDefs) {
    const meta = bySlot.get(def.key);
    if (meta) {
      const presigned = createPresignedGetUrl({ storageKey: meta.storage_key });
      mediaObjects[def.key] = {
        storageKey: meta.storage_key,
        mime: meta.mime,
        bytes: Number(meta.bytes) || 0,
        checksumSha256: meta.checksum_sha256 || null,
        driver: meta.storage_driver,
        url: presigned.url,
        expiresAt: presigned.expiresAt
      };
      if (mode === 'url') {
        result[def.key] = presigned.url;
      } else {
        const buf = await getObject(meta.storage_key);
        result[def.key] = buf ? `data:${meta.mime || 'image/jpeg'};base64,${buf.toString('base64')}` : null;
      }
    } else {
      result[def.key] = null;
      missingCount++;
    }
  }

  // Fallback ke tabel legacy jika belum dibackfill ke media_objects
  if (missingCount > 0 && legacyQuery) {
    const legacyRows = await query(legacyQuery, [refId]);
    if (legacyRows.length > 0) {
      const legacy = legacyRows[0];
      for (const def of slotDefs) {
        if (!result[def.key] && legacy[def.legacyCol]) {
          result[def.key] = legacy[def.legacyCol];
        }
      }
    }
  }

  return { data: result, mediaObjects };
}

async function deleteMediaSlots({ refType, refId, legacyTable }) {
  const rows = await query(
    'SELECT storage_key FROM media_objects WHERE ref_type = ? AND ref_id = ?',
    [refType, refId]
  );
  for (const r of rows) {
    await deleteObject(r.storage_key).catch(() => null);
  }
  await execute('DELETE FROM media_objects WHERE ref_type = ? AND ref_id = ?', [refType, refId]);
  if (legacyTable) {
    await execute(`DELETE FROM ${legacyTable} WHERE inbound_id = ?`, [refId]);
  }
}

// ==========================================
// 0. OBJECT STORAGE PRESIGNED URL ENDPOINTS
// ==========================================
export async function presignPutMedia(req, res) {
  try {
    const { refType, refId, slot, mime = 'image/jpeg', bytes = 0 } = req.body || {};
    if (!refType || !refId || !slot) {
      return res.status(400).json({ success: false, message: 'refType, refId, dan slot wajib diisi' });
    }
    const storageKey = buildStorageKey(refType, refId, slot, mime);
    const presign = createPresignedPutUrl({ storageKey, mime, expiresInSeconds: 900 });
    res.json({
      success: true,
      data: {
        ...presign,
        refType,
        refId,
        slot,
        mime,
        bytes: Number(bytes) || 0
      }
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
}

export async function commitMediaObject(req, res) {
  try {
    const { refType, refId, slot, storageKey, mime = 'image/jpeg', bytes = 0, checksumSha256 = null } = req.body || {};
    if (!refType || !refId || !slot || !storageKey) {
      return res.status(400).json({ success: false, message: 'refType, refId, slot, dan storageKey wajib diisi' });
    }
    const safeKey = sanitizeStorageKey(storageKey);
    const createdBy = req.authUser?.username || req.body?.createdBy || null;
    await upsertMediaObjectRow({
      refType,
      refId,
      slot,
      storageKey: safeKey,
      mime,
      bytes,
      checksumSha256,
      driver: getActiveStorageDriver(),
      createdBy
    });
    const presignedGet = createPresignedGetUrl({ storageKey: safeKey });
    res.json({
      success: true,
      data: {
        refType,
        refId,
        slot,
        storageKey: safeKey,
        mime,
        bytes: Number(bytes) || 0,
        checksumSha256,
        url: presignedGet.url,
        expiresAt: presignedGet.expiresAt
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function presignGetMedia(req, res) {
  try {
    const { refType, refId, slot, key } = req.query;
    let row = null;
    if (key) {
      const rows = await query(
        'SELECT storage_key, mime, bytes, checksum_sha256 FROM media_objects WHERE storage_key = ? AND deleted_at IS NULL LIMIT 1',
        [sanitizeStorageKey(key)]
      );
      row = rows[0] || { storage_key: sanitizeStorageKey(key), mime: 'image/jpeg', bytes: 0, checksum_sha256: null };
    } else if (refType && refId && slot) {
      const rows = await query(
        'SELECT storage_key, mime, bytes, checksum_sha256 FROM media_objects WHERE ref_type = ? AND ref_id = ? AND slot = ? AND deleted_at IS NULL LIMIT 1',
        [refType, refId, slot]
      );
      row = rows[0] || null;
    } else {
      return res.status(400).json({ success: false, message: 'Parameter key atau (refType, refId, slot) wajib diisi' });
    }

    if (!row) {
      return res.status(404).json({ success: false, message: 'Media object tidak ditemukan' });
    }

    const presigned = createPresignedGetUrl({ storageKey: row.storage_key });
    res.json({
      success: true,
      data: {
        storageKey: row.storage_key,
        mime: row.mime,
        bytes: Number(row.bytes) || 0,
        checksumSha256: row.checksum_sha256 || null,
        url: presigned.url,
        expiresAt: presigned.expiresAt
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function handleLocalObjectPut(req, res) {
  try {
    const { key, op, expires, sig, mime = 'image/jpeg' } = req.query;
    const check = verifySignedUrlParams({ key, op, expires, sig, mime });
    if (!check.valid || op !== 'put') {
      return res.status(403).json({ success: false, message: check.reason || 'Presigned PUT tidak valid' });
    }

    const bodyBuf = Buffer.isBuffer(req.body)
      ? req.body
      : (typeof req.body === 'string' ? Buffer.from(req.body, 'base64') : Buffer.alloc(0));

    if (!bodyBuf || bodyBuf.length === 0) {
      return res.status(400).json({ success: false, message: 'Payload binary kosong' });
    }

    const contentType = req.headers['content-type'] || mime;
    const stored = await putObject(check.storageKey, bodyBuf, contentType);
    res.json({
      success: true,
      storageKey: stored.storageKey,
      bytes: stored.bytes,
      checksumSha256: stored.checksumSha256
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function handleLocalObjectGet(req, res) {
  try {
    const { key, op, expires, sig } = req.query;
    const check = verifySignedUrlParams({ key, op, expires, sig, mime: '' });
    if (!check.valid || op !== 'get') {
      return res.status(403).json({ success: false, message: check.reason || 'Presigned GET tidak valid' });
    }

    const buf = await getObject(check.storageKey);
    if (!buf) {
      return res.status(404).json({ success: false, message: 'Objek media tidak ditemukan' });
    }

    const metaRows = await query(
      'SELECT mime FROM media_objects WHERE storage_key = ? AND deleted_at IS NULL LIMIT 1',
      [check.storageKey]
    );
    const mime =
      metaRows[0]?.mime ||
      (check.storageKey.endsWith('.pdf')
        ? 'application/pdf'
        : check.storageKey.endsWith('.png')
          ? 'image/png'
          : check.storageKey.endsWith('.webp')
            ? 'image/webp'
            : 'image/jpeg');
    const etag = `"${crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16)}"`;
    const dispositionParam = String(req.query.disposition || '').toLowerCase();
    const rawFilename = String(req.query.filename || '')
      .replace(/[\r\n"]/g, '')
      .replace(/[\\/]/g, '_')
      .trim()
      .slice(0, 180);

    res.setHeader('Content-Type', mime);
    res.setHeader('Content-Length', buf.length);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('ETag', etag);
    if (dispositionParam === 'attachment' || dispositionParam === 'inline') {
      const fallbackName = check.storageKey.split('/').pop() || 'document';
      res.setHeader(
        'Content-Disposition',
        buildContentDispositionHeader(dispositionParam, rawFilename || fallbackName)
      );
    }
    res.send(buf);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ==========================================
// 1. FOTO GATE (Masuk & Keluar) -> Object Storage
// ==========================================
export async function getGatePhotos(req, res) {
  try {
    const { id } = req.params;
    const mode = req.query.mode === 'url' ? 'url' : 'data';
    const { data, mediaObjects } = await resolveMediaSlots({
      refType: 'gate_photo',
      refId: id,
      slotDefs: GATE_SLOTS,
      mode,
      legacyQuery: 'SELECT foto_masuk, foto_keluar FROM inbound_photos_gate WHERE inbound_id = ? LIMIT 1'
    });
    res.json({ success: true, data, mediaObjects });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function saveGatePhotos(req, res) {
  try {
    const { id } = req.params;
    const { fotoMasuk, fotoKeluar } = req.body || {};
    if (!id) {
      return res.status(400).json({ success: false, message: 'ID inbound wajib diisi' });
    }

    const createdBy = req.authUser?.username || null;
    const savedSlots = [];

    if (fotoMasuk) {
      const stored = await storeSlotDataUrl({ refType: 'gate_photo', refId: id, slot: 'fotoMasuk', rawValue: fotoMasuk, createdBy });
      if (stored) savedSlots.push({ slot: 'fotoMasuk', ...stored });
    }
    if (fotoKeluar) {
      const stored = await storeSlotDataUrl({ refType: 'gate_photo', refId: id, slot: 'fotoKeluar', rawValue: fotoKeluar, createdBy });
      if (stored) savedSlots.push({ slot: 'fotoKeluar', ...stored });
    }

    res.json({ success: true, message: 'Foto gate berhasil disimpan ke object storage', id, savedSlots });
  } catch (err) {
    console.error('Error saveGatePhotos:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

// ==========================================
// 2. FOTO UNLOADING (Bongkar QC 1-4) -> Object Storage
// ==========================================
export async function getUnloadingPhotos(req, res) {
  try {
    const { id } = req.params;
    const mode = req.query.mode === 'url' ? 'url' : 'data';
    const { data, mediaObjects } = await resolveMediaSlots({
      refType: 'unloading_photo',
      refId: id,
      slotDefs: UNLOADING_SLOTS,
      mode,
      legacyQuery: 'SELECT foto_start_unloading, foto_finish_unloading, foto_barang_unloading, foto_dokumen_unloading FROM inbound_photos_unloading WHERE inbound_id = ? LIMIT 1'
    });
    res.json({ success: true, data, mediaObjects });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function saveUnloadingPhotos(req, res) {
  try {
    const { id } = req.params;
    const b = req.body || {};
    if (!id) {
      return res.status(400).json({ success: false, message: 'ID inbound wajib diisi' });
    }

    const createdBy = req.authUser?.username || null;
    const savedSlots = [];

    for (const def of UNLOADING_SLOTS) {
      const val = def.aliases.map((a) => b[a]).find((v) => Boolean(v));
      if (val) {
        const stored = await storeSlotDataUrl({ refType: 'unloading_photo', refId: id, slot: def.key, rawValue: val, createdBy });
        if (stored) savedSlots.push({ slot: def.key, ...stored });
      }
    }

    res.json({ success: true, message: 'Foto bongkar berhasil disimpan ke object storage', id, savedSlots });
  } catch (err) {
    console.error('Error saveUnloadingPhotos:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

// ==========================================
// 3. FILE PDF DIGITAL SJ / PO / DO
// ==========================================
export async function getPdfDocument(req, res) {
  try {
    const { id } = req.params;
    const rows = await query('SELECT * FROM inbound_pdf_documents WHERE inbound_id = ? LIMIT 1', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'PDF dokumen tidak ditemukan' });
    }
    const r = rows[0];
    res.json({
      success: true,
      data: {
        id: r.inbound_id,
        inboundId: r.inbound_id,
        pdfSjDoFileName: r.pdf_sj_do_filename,
        pdfSjDoFileSize: Number(r.pdf_sj_do_filesize) || 0,
        pdfSjDoData: r.pdf_sj_do_data,
        waktuUploadPdfSj: r.waktu_upload_pdf_sj,
        adminPdfSjOfficer: r.admin_pdf_sj_officer || '',
        noPolisi: r.no_polisi || '',
        namaSupplier: r.nama_supplier || '',
        tanggal: r.tanggal || ''
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function savePdfDocument(req, res) {
  try {
    const { id } = req.params;
    const b = req.body;
    if (!id) {
      return res.status(400).json({ success: false, message: 'ID inbound wajib diisi' });
    }

    await execute(
      `INSERT INTO inbound_pdf_documents (inbound_id, pdf_sj_do_filename, pdf_sj_do_filesize, pdf_sj_do_data, waktu_upload_pdf_sj, admin_pdf_sj_officer, no_polisi, nama_supplier, tanggal)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         pdf_sj_do_filename = VALUES(pdf_sj_do_filename),
         pdf_sj_do_filesize = VALUES(pdf_sj_do_filesize),
         pdf_sj_do_data = VALUES(pdf_sj_do_data),
         waktu_upload_pdf_sj = VALUES(waktu_upload_pdf_sj),
         admin_pdf_sj_officer = VALUES(admin_pdf_sj_officer),
         no_polisi = VALUES(no_polisi),
         nama_supplier = VALUES(nama_supplier),
         tanggal = VALUES(tanggal)`,
      [
        id,
        b.pdfSjDoFileName || 'Dokumen_SJ.pdf',
        parseInt(b.pdfSjDoFileSize, 10) || 0,
        b.pdfSjDoData,
        formatDateTimeSql(b.waktuUploadPdfSj),
        b.adminPdfSjOfficer || null,
        b.noPolisi || null,
        b.namaSupplier || null,
        formatDateSql(b.tanggal)
      ]
    );

    res.json({ success: true, message: 'PDF dokumen berhasil disimpan', id });
  } catch (err) {
    console.error('Error savePdfDocument:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function deleteGatePhotos(req, res) {
  try {
    const { id } = req.params;
    await deleteMediaSlots({ refType: 'gate_photo', refId: id, legacyTable: 'inbound_photos_gate' });
    res.json({ success: true, message: 'Foto gate berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function deleteUnloadingPhotos(req, res) {
  try {
    const { id } = req.params;
    await deleteMediaSlots({ refType: 'unloading_photo', refId: id, legacyTable: 'inbound_photos_unloading' });
    res.json({ success: true, message: 'Foto unloading berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function deletePdfDocument(req, res) {
  try {
    const { id } = req.params;
    await execute('DELETE FROM inbound_pdf_documents WHERE inbound_id = ?', [id]);
    res.json({ success: true, message: 'PDF dokumen berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}
