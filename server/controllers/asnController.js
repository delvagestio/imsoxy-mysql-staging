import crypto from 'node:crypto';
import { query, withTransaction } from '../config/database.js';
import {
  createAsnPreviewLink,
  persistAsnMediaObject,
  removeSupersededAsnFile,
  uploadAsnFile,
  withUploadedFileRollback,
} from '../services/asnStorageService.js';
import { recordAuditLog } from '../services/auditLogger.js';
import sseHub from '../sse/sseHub.js';
import { validateAsnPayload } from '../validators/asnValidator.js';

export function formatAsnRecord(row, preview = null) {
  if (!row) return null;
  return {
    id: row.id,
    scheduleId: row.schedule_id,
    nomorAsn: row.nomor_asn,
    tanggalAsn: row.tanggal_asn,
    mediaObjectId: row.media_object_id ? String(row.media_object_id) : null,
    fileName: row.file_name,
    mimeType: row.mime_type || 'application/pdf',
    sizeBytes: Number(row.size_bytes) || 0,
    catatan: row.catatan || null,
    filledBy: row.filled_by,
    filledByName: row.filled_by_name || row.filled_by,
    filledByRole: row.filled_by_role || null,
    filledAt: row.filled_at,
    updatedBy: row.updated_by || row.filled_by,
    updatedByName: row.updated_by_name || row.filled_by_name || row.filled_by,
    revisionCount: Number(row.revision_count) || 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    previewUrl: preview?.url || null,
    previewExpiresAt: preview?.expiresAt || null,
  };
}

export function resolveAsnActor(req) {
  if (req?.authUser && req.authUser.username) {
    const username = String(req.authUser.username).trim().slice(0, 100);
    const name = String(req.authUser.name || req.authUser.fullName || username)
      .trim()
      .slice(0, 150);
    const role = String(req.authUser.role || '').trim().slice(0, 100) || null;
    return { username, name, role, source: 'session' };
  }

  const username = String(req?.body?.filledBy || 'system').trim().slice(0, 100) || 'system';
  const name = String(req?.body?.filledByName || username).trim().slice(0, 150) || username;
  const role = String(req?.body?.filledByRole || '').trim().slice(0, 100) || null;
  return { username, name, role, source: 'fallback' };
}

function resolveActor(req) {
  return resolveAsnActor(req);
}

async function storeUploadedAsnFile(params) {
  return uploadAsnFile(params);
}

async function persistMediaObjectRow(conn, params) {
  return persistAsnMediaObject(conn, params);
}

async function loadAsnRowWithMedia(scheduleId, conn = null) {
  const sql = `
    SELECT
      a.*,
      m.storage_key AS media_storage_key,
      m.mime AS media_mime,
      m.bytes AS media_bytes
    FROM inbound_asn a
    LEFT JOIN media_objects m
      ON m.id = a.media_object_id AND m.deleted_at IS NULL
    WHERE a.schedule_id = ?
    LIMIT 1
  `;
  if (conn) {
    const [rows] = await conn.query(sql, [scheduleId]);
    return rows[0] || null;
  }
  const rows = await query(sql, [scheduleId]);
  return rows[0] || null;
}

export async function getSchedulesAsnStatus(req, res) {
  try {
    const rawIds = String(req.query?.ids || '').trim();
    const idList = rawIds
      ? rawIds
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 500)
      : [];

    let sql = `
      SELECT
        s.id AS schedule_id,
        s.status AS legacy_status,
        s.status_jadwal,
        s.asn_status,
        a.id AS asn_id,
        a.nomor_asn,
        a.tanggal_asn,
        a.file_name,
        a.filled_by_name,
        a.filled_at,
        a.updated_at
      FROM inbound_schedules s
      LEFT JOIN inbound_asn a ON a.schedule_id = s.id
    `;
    const params = [];

    if (idList.length > 0) {
      sql += ` WHERE s.id IN (${idList.map(() => '?').join(', ')})`;
      params.push(...idList);
    }
    sql += ' ORDER BY s.tanggal_kedatangan ASC, s.created_at_ms DESC';

    const rows = await query(sql, params);
    const items = rows.map((r) => {
      const hasAsn = Boolean(r.asn_id);
      const asnStatus =
        hasAsn || r.asn_status === 'sudah_dilampirkan' ? 'sudah_dilampirkan' : 'belum_ada';
      const statusJadwal =
        r.status_jadwal === 'tidak_ada_di_schedule'
          ? 'tidak_ada_di_schedule'
          : 'ada_di_schedule';

      return {
        scheduleId: r.schedule_id,
        statusJadwal,
        asnStatus,
        asnId: r.asn_id || null,
        nomorAsn: r.nomor_asn || null,
        tanggalAsn: r.tanggal_asn || null,
        fileName: r.file_name || null,
        filledByName: r.filled_by_name || null,
        filledAt: r.filled_at || null,
        updatedAt: r.updated_at || null,
      };
    });

    const byScheduleId = Object.fromEntries(items.map((item) => [item.scheduleId, item]));

    return res.json({
      success: true,
      data: items,
      byScheduleId,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function getScheduleAsn(req, res) {
  try {
    const scheduleId = String(req.params.scheduleId || req.params.id || '').trim();
    if (!scheduleId) {
      return res.status(400).json({ success: false, message: 'ID jadwal wajib diisi' });
    }

    const scheduleRows = await query(
      'SELECT id, nomor_po, nomor_in, nama_pt_supplier, status, status_jadwal, asn_status FROM inbound_schedules WHERE id = ? LIMIT 1',
      [scheduleId]
    );
    if (scheduleRows.length === 0) {
      if (scheduleId.startsWith('UNSCHED_')) {
        return res.status(404).json({
          success: false,
          code: 'ASN_NOT_FOUND',
          message: 'Dokumen ASN belum dilampirkan pada jadwal ini',
        });
      }
      return res.status(404).json({ success: false, message: 'Jadwal inbound tidak ditemukan' });
    }

    const asnRow = await loadAsnRowWithMedia(scheduleId);
    if (!asnRow) {
      return res.status(404).json({
        success: false,
        code: 'ASN_NOT_FOUND',
        message: 'Dokumen ASN belum dilampirkan pada jadwal ini',
      });
    }

    const preview = createAsnPreviewLink(asnRow.media_storage_key);

    let auditHistory = [];
    try {
      const historyRows = await query(
        `SELECT id, actor_username, actor_role, action, details_json, created_at
         FROM audit_logs
         WHERE target_type = 'inbound_asn' AND target_id = ?
         ORDER BY id DESC
         LIMIT 20`,
        [asnRow.id]
      );
      auditHistory = historyRows.map((h) => ({
        id: h.id,
        actorUsername: h.actor_username,
        actorRole: h.actor_role || null,
        action: h.action,
        details: h.details_json ? JSON.parse(h.details_json) : null,
        createdAt: h.created_at,
      }));
    } catch {
      auditHistory = [];
    }

    return res.json({
      success: true,
      data: formatAsnRecord(asnRow, preview),
      auditHistory,
      schedule: {
        id: scheduleRows[0].id,
        nomorPo: scheduleRows[0].nomor_po || '',
        nomorIn: scheduleRows[0].nomor_in || '',
        namaSupplier: scheduleRows[0].nama_pt_supplier || '',
        statusJadwal: scheduleRows[0].status_jadwal || 'ada_di_schedule',
        asnStatus: 'sudah_dilampirkan',
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function createScheduleAsn(req, res) {
  try {
    const scheduleId = String(req.params.scheduleId || req.params.id || '').trim();
    if (!scheduleId) {
      return res.status(400).json({ success: false, message: 'ID jadwal wajib diisi' });
    }

    const validation = validateAsnPayload(req.body, { isUpdate: false });
    if (!validation.ok) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0]?.message || 'Data ASN tidak valid',
        errors: validation.errors,
      });
    }

    let scheduleRows = await query(
      'SELECT id, nomor_po, status_jadwal FROM inbound_schedules WHERE id = ? LIMIT 1',
      [scheduleId]
    );
    let autoCreateUnscheduledMeta = null;
    if (scheduleRows.length === 0) {
      const isOutOfScheduleId =
        scheduleId.startsWith('UNSCHED_') ||
        req.body?.statusJadwal === 'tidak_ada_di_schedule';
      if (!isOutOfScheduleId) {
        return res.status(404).json({ success: false, message: 'Jadwal inbound tidak ditemukan' });
      }
      const inferredRecordId = scheduleId.startsWith('UNSCHED_')
        ? scheduleId.slice('UNSCHED_'.length)
        : String(req.body?.inbRecordId || '').trim();
      let gateRow = null;
      if (inferredRecordId) {
        const gRows = await query(
          'SELECT id, tanggal, nama_supplier, no_antrian, no_polisi, nama_driver FROM inbound_gate WHERE id = ? LIMIT 1',
          [inferredRecordId]
        ).catch(() => []);
        gateRow = gRows[0] || null;
      }
      const fallbackDate =
        String(req.body?.tanggalKedatangan || gateRow?.tanggal || '').slice(0, 10) ||
        new Date().toISOString().slice(0, 10);
      autoCreateUnscheduledMeta = {
        id: scheduleId,
        tanggalKedatangan: fallbackDate,
        namaPtSupplier: String(
          req.body?.namaSupplier || gateRow?.nama_supplier || 'Supplier Tidak Ada di Jadwal'
        )
          .trim()
          .slice(0, 200),
        namaBrand: String(req.body?.namaBrand || gateRow?.nama_supplier || '-')
          .trim()
          .slice(0, 200),
        inbRecordId: inferredRecordId || null,
        noAntrian: String(req.body?.noAntrian || gateRow?.no_antrian || '').trim().slice(0, 50) || null,
        noPolisi: String(req.body?.noPolisi || gateRow?.no_polisi || '').trim().slice(0, 50) || null,
        driver: String(req.body?.driver || gateRow?.nama_driver || '').trim().slice(0, 150) || null,
      };
      scheduleRows = [
        {
          id: scheduleId,
          nomor_po: '',
          status_jadwal: 'tidak_ada_di_schedule',
        },
      ];
    }

    const existing = await loadAsnRowWithMedia(scheduleId);
    if (existing) {
      return res.status(409).json({
        success: false,
        code: 'ASN_ALREADY_EXISTS',
        message: 'Dokumen ASN sudah ada pada jadwal ini. Gunakan metode perbarui untuk mengubahnya.',
      });
    }

    const actor = resolveActor(req);
    const { nomorAsn, tanggalAsn, catatan, fileDataUrl, mediaObjectId, fileName, mimeType } =
      validation.data;

    let uploaded = null;
    if (fileDataUrl) {
      uploaded = await storeUploadedAsnFile({
        scheduleId,
        fileDataUrl,
        fileName,
        mimeType,
        actorUsername: actor.username,
      });
    }

    const asnId = `asn-${crypto.randomUUID()}`;

    const savedRow = await withUploadedFileRollback(uploaded, () =>
      withTransaction(async (conn) => {
        let resolvedMediaId = mediaObjectId ? Number(mediaObjectId) || null : null;
        let resolvedFileName = fileName || 'dokumen-asn.pdf';
        let resolvedMime = mimeType || 'application/pdf';
        let resolvedBytes = Number(req.body?.sizeBytes) || 0;

        if (uploaded) {
          resolvedMediaId = await persistMediaObjectRow(conn, { scheduleId, uploaded });
          resolvedFileName = uploaded.fileName;
          resolvedMime = uploaded.mime;
          resolvedBytes = uploaded.bytes;
        }

        if (autoCreateUnscheduledMeta) {
          const nowMs = Date.now();
          await conn.execute(
            `INSERT IGNORE INTO inbound_schedules (
              id, tanggal_kedatangan, nama_pt_supplier, nama_brand,
              qty_pcs, keterangan, warehouse, status, status_jadwal, asn_status,
              inb_record_id, no_antrian, no_polisi, driver,
              created_by, created_by_role, created_at_ms, updated_at_ms
            ) VALUES (?, ?, ?, ?, 0, ?, 'WH BEKASI', 'Sudah di Gudang', 'tidak_ada_di_schedule', 'sudah_dilampirkan', ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              autoCreateUnscheduledMeta.id,
              autoCreateUnscheduledMeta.tanggalKedatangan,
              autoCreateUnscheduledMeta.namaPtSupplier,
              autoCreateUnscheduledMeta.namaBrand,
              'tidak ada di jadwal inbound',
              autoCreateUnscheduledMeta.inbRecordId,
              autoCreateUnscheduledMeta.noAntrian,
              autoCreateUnscheduledMeta.noPolisi,
              autoCreateUnscheduledMeta.driver,
              actor.username,
              actor.role || 'Staff',
              nowMs,
              nowMs,
            ]
          );
        }

        await conn.execute(
          `INSERT INTO inbound_asn (
            id, schedule_id, nomor_asn, tanggal_asn, media_object_id,
            file_name, mime_type, size_bytes, catatan,
            filled_by, filled_by_name, filled_by_role, filled_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
          [
            asnId,
            scheduleId,
            nomorAsn,
            tanggalAsn,
            resolvedMediaId,
            resolvedFileName,
            resolvedMime,
            resolvedBytes,
            catatan,
            actor.username,
            actor.name,
            actor.role,
          ]
        );

        await conn.execute(
          "UPDATE inbound_schedules SET asn_status = 'sudah_dilampirkan', updated_at_ms = ? WHERE id = ?",
          [Date.now(), scheduleId]
        );

        return loadAsnRowWithMedia(scheduleId, conn);
      })
    );

    await recordAuditLog({
      req,
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'asn.created',
      targetType: 'inbound_asn',
      targetId: asnId,
      details: {
        scheduleId,
        nomorPo: scheduleRows[0].nomor_po || '',
        statusJadwal: scheduleRows[0].status_jadwal || 'ada_di_schedule',
        nomorAsn,
        tanggalAsn,
        fileName: savedRow?.file_name || fileName,
      },
    });

    await sseHub
      .broadcast({
        schedUpdatedAt: Date.now(),
        lastAction: 'asn.created',
        lastRecordId: scheduleId,
      })
      .catch(() => {});

    const preview = createAsnPreviewLink(savedRow?.media_storage_key);

    return res.status(201).json({
      success: true,
      message: 'Dokumen ASN berhasil disimpan',
      data: formatAsnRecord(savedRow, preview),
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, message: err.message });
  }
}

export function computeAsnChangedFields(existing, nextValues, replacedFile) {
  const changed = [];
  if (String(existing.nomor_asn || '').trim() !== String(nextValues.nomorAsn || '').trim()) {
    changed.push('nomorAsn');
  }
  if (String(existing.tanggal_asn || '').slice(0, 10) !== String(nextValues.tanggalAsn || '').slice(0, 10)) {
    changed.push('tanggalAsn');
  }
  if (String(existing.catatan || '').trim() !== String(nextValues.catatan || '').trim()) {
    changed.push('catatan');
  }
  if (replacedFile) {
    changed.push('file');
  }
  return changed;
}

export async function updateScheduleAsn(req, res) {
  try {
    const scheduleId = String(req.params.scheduleId || req.params.id || '').trim();
    if (!scheduleId) {
      return res.status(400).json({ success: false, message: 'ID jadwal wajib diisi' });
    }

    const scheduleRows = await query(
      'SELECT id, nomor_po, status_jadwal FROM inbound_schedules WHERE id = ? LIMIT 1',
      [scheduleId]
    );
    if (scheduleRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Jadwal inbound tidak ditemukan' });
    }

    const existing = await loadAsnRowWithMedia(scheduleId);
    if (!existing) {
      return res.status(404).json({
        success: false,
        code: 'ASN_NOT_FOUND',
        message: 'Dokumen ASN belum ada pada jadwal ini. Silakan buat ASN baru terlebih dahulu.',
      });
    }

    const mergedBody =
      req.method === 'PATCH'
        ? {
            nomorAsn: req.body?.nomorAsn ?? existing.nomor_asn,
            tanggalAsn: req.body?.tanggalAsn ?? existing.tanggal_asn,
            catatan: req.body?.catatan !== undefined ? req.body.catatan : existing.catatan,
            fileDataUrl: req.body?.fileDataUrl,
            mediaObjectId: req.body?.mediaObjectId,
            fileName: req.body?.fileName,
            mimeType: req.body?.mimeType,
            sizeBytes: req.body?.sizeBytes,
          }
        : req.body;

    const validation = validateAsnPayload(mergedBody, { isUpdate: true });
    if (!validation.ok) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0]?.message || 'Data perbaikan ASN tidak valid',
        errors: validation.errors,
      });
    }

    const actor = resolveActor(req);
    const { nomorAsn, tanggalAsn, catatan, fileDataUrl, mediaObjectId, fileName, mimeType } =
      validation.data;

    let uploaded = null;
    if (fileDataUrl) {
      uploaded = await storeUploadedAsnFile({
        scheduleId,
        fileDataUrl,
        fileName,
        mimeType,
        actorUsername: actor.username,
      });
    }

    const replacedFile = Boolean(
      uploaded || (mediaObjectId && String(mediaObjectId) !== String(existing.media_object_id || ''))
    );
    const changedFields = computeAsnChangedFields(
      existing,
      { nomorAsn, tanggalAsn, catatan },
      replacedFile
    );

    const previousStorageKey = existing.media_storage_key || null;

    const savedRow = await withUploadedFileRollback(uploaded, () =>
      withTransaction(async (conn) => {
        let resolvedMediaId = existing.media_object_id;
        let resolvedFileName = existing.file_name;
        let resolvedMime = existing.mime_type;
        let resolvedBytes = existing.size_bytes;

        if (uploaded) {
          resolvedMediaId = await persistMediaObjectRow(conn, { scheduleId, uploaded });
          resolvedFileName = uploaded.fileName;
          resolvedMime = uploaded.mime;
          resolvedBytes = uploaded.bytes;
        } else if (mediaObjectId) {
          resolvedMediaId = Number(mediaObjectId) || existing.media_object_id;
          if (fileName) resolvedFileName = fileName;
          if (mimeType) resolvedMime = mimeType;
          if (req.body?.sizeBytes) resolvedBytes = Number(req.body.sizeBytes) || resolvedBytes;
        }

        await conn.execute(
          `UPDATE inbound_asn
           SET nomor_asn = ?,
               tanggal_asn = ?,
               media_object_id = ?,
               file_name = ?,
               mime_type = ?,
               size_bytes = ?,
               catatan = ?,
               filled_by = ?,
               filled_by_name = ?,
               filled_by_role = ?,
               updated_by = ?,
               updated_by_name = ?,
               revision_count = COALESCE(revision_count, 0) + 1,
               updated_at = NOW()
           WHERE id = ?`,
          [
            nomorAsn,
            tanggalAsn,
            resolvedMediaId,
            resolvedFileName,
            resolvedMime,
            resolvedBytes,
            catatan,
            actor.username,
            actor.name,
            actor.role,
            actor.username,
            actor.name,
            existing.id,
          ]
        );

        await conn.execute(
          "UPDATE inbound_schedules SET asn_status = 'sudah_dilampirkan', updated_at_ms = ? WHERE id = ?",
          [Date.now(), scheduleId]
        );

        return loadAsnRowWithMedia(scheduleId, conn);
      })
    );

    if (uploaded) {
      await removeSupersededAsnFile(previousStorageKey, uploaded.storageKey);
    }

    await recordAuditLog({
      req,
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'asn.updated',
      targetType: 'inbound_asn',
      targetId: existing.id,
      details: {
        scheduleId,
        nomorPo: scheduleRows[0].nomor_po || '',
        previousNomorAsn: existing.nomor_asn,
        nomorAsn,
        tanggalAsn,
        replacedFile,
        changedFields,
        fileName: savedRow?.file_name || existing.file_name,
      },
    });

    await sseHub
      .broadcast({
        schedUpdatedAt: Date.now(),
        lastAction: 'asn.updated',
        lastRecordId: scheduleId,
      })
      .catch(() => {});

    const preview = createAsnPreviewLink(savedRow?.media_storage_key);

    return res.json({
      success: true,
      message: 'Dokumen ASN berhasil diperbarui',
      changedFields,
      data: formatAsnRecord(savedRow, preview),
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, message: err.message });
  }
}

export async function updateAsnById(req, res) {
  try {
    const asnId = String(req.params.asnId || req.params.id || '').trim();
    if (!asnId) {
      return res.status(400).json({ success: false, message: 'ID ASN wajib diisi' });
    }
    const rows = await query('SELECT schedule_id FROM inbound_asn WHERE id = ? LIMIT 1', [asnId]);
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        code: 'ASN_NOT_FOUND',
        message: 'Dokumen ASN tidak ditemukan',
      });
    }
    req.params.scheduleId = rows[0].schedule_id;
    return updateScheduleAsn(req, res);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function uploadScheduleAsnFile(req, res) {
  try {
    const scheduleId = String(req.params.scheduleId || req.params.id || '').trim();
    if (!scheduleId) {
      return res.status(400).json({ success: false, message: 'ID jadwal wajib diisi' });
    }

    const scheduleRows = await query(
      'SELECT id FROM inbound_schedules WHERE id = ? LIMIT 1',
      [scheduleId]
    );
    if (scheduleRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Jadwal inbound tidak ditemukan' });
    }

    const fileDataUrl = String(req.body?.fileDataUrl || '').trim();
    const fileName = String(req.body?.fileName || '').trim();
    const mimeType = String(req.body?.mimeType || '').trim().toLowerCase();

    if (!fileDataUrl) {
      return res.status(400).json({ success: false, message: 'Berkas lampiran ASN wajib diunggah.' });
    }

    const actor = resolveActor(req);
    const uploaded = await storeUploadedAsnFile({
      scheduleId,
      fileDataUrl,
      fileName,
      mimeType,
      actorUsername: actor.username,
    });

    const mediaObjectId = await withUploadedFileRollback(uploaded, () =>
      withTransaction((conn) => persistMediaObjectRow(conn, { scheduleId, uploaded }))
    );

    const preview = createAsnPreviewLink(uploaded.storageKey);

    return res.status(201).json({
      success: true,
      message: 'Berkas ASN berhasil diunggah dan tervalidasi',
      data: {
        mediaObjectId: String(mediaObjectId),
        storageKey: uploaded.storageKey,
        fileName: uploaded.fileName,
        mimeType: uploaded.mime,
        sizeBytes: uploaded.bytes,
        checksumSha256: uploaded.checksumSha256,
        driver: uploaded.driver,
        previewUrl: preview.url,
        previewExpiresAt: preview.expiresAt,
      },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, message: err.message });
  }
}

export async function replaceScheduleAsnFile(req, res) {
  try {
    const scheduleId = String(req.params.scheduleId || req.params.id || '').trim();
    if (!scheduleId) {
      return res.status(400).json({ success: false, message: 'ID jadwal wajib diisi' });
    }

    const scheduleRows = await query(
      'SELECT id, nomor_po FROM inbound_schedules WHERE id = ? LIMIT 1',
      [scheduleId]
    );
    if (scheduleRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Jadwal inbound tidak ditemukan' });
    }

    const existing = await loadAsnRowWithMedia(scheduleId);
    if (!existing) {
      return res.status(404).json({
        success: false,
        code: 'ASN_NOT_FOUND',
        message: 'Dokumen ASN belum ada pada jadwal ini.',
      });
    }

    const fileDataUrl = String(req.body?.fileDataUrl || '').trim();
    const fileName = String(req.body?.fileName || '').trim();
    const mimeType = String(req.body?.mimeType || '').trim().toLowerCase();

    if (!fileDataUrl) {
      return res.status(400).json({
        success: false,
        message: 'Berkas pengganti ASN (PDF atau gambar) wajib diunggah.',
      });
    }

    const actor = resolveActor(req);
    const previousStorageKey = existing.media_storage_key || null;

    const uploaded = await storeUploadedAsnFile({
      scheduleId,
      fileDataUrl,
      fileName,
      mimeType,
      actorUsername: actor.username,
    });

    const savedRow = await withUploadedFileRollback(uploaded, () =>
      withTransaction(async (conn) => {
        const mediaObjectId = await persistMediaObjectRow(conn, { scheduleId, uploaded });

        await conn.execute(
          `UPDATE inbound_asn
           SET media_object_id = ?,
               file_name = ?,
               mime_type = ?,
               size_bytes = ?,
               filled_by = ?,
               filled_by_name = ?,
               filled_by_role = ?,
               updated_by = ?,
               updated_by_name = ?,
               revision_count = COALESCE(revision_count, 0) + 1,
               updated_at = NOW()
           WHERE id = ?`,
          [
            mediaObjectId,
            uploaded.fileName,
            uploaded.mime,
            uploaded.bytes,
            actor.username,
            actor.name,
            actor.role,
            actor.username,
            actor.name,
            existing.id,
          ]
        );

        await conn.execute(
          "UPDATE inbound_schedules SET asn_status = 'sudah_dilampirkan', updated_at_ms = ? WHERE id = ?",
          [Date.now(), scheduleId]
        );

        return loadAsnRowWithMedia(scheduleId, conn);
      })
    );

    await removeSupersededAsnFile(previousStorageKey, uploaded.storageKey);

    await recordAuditLog({
      req,
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'asn.file_replaced',
      targetType: 'inbound_asn',
      targetId: existing.id,
      details: {
        scheduleId,
        nomorPo: scheduleRows[0].nomor_po || '',
        nomorAsn: existing.nomor_asn,
        previousFileName: existing.file_name,
        newFileName: uploaded.fileName,
        mimeType: uploaded.mime,
        sizeBytes: uploaded.bytes,
      },
    });

    await sseHub
      .broadcast({
        schedUpdatedAt: Date.now(),
        lastAction: 'asn.file_replaced',
        lastRecordId: scheduleId,
      })
      .catch(() => {});

    const preview = createAsnPreviewLink(savedRow?.media_storage_key);

    return res.json({
      success: true,
      message: 'Berkas ASN berhasil diganti',
      data: formatAsnRecord(savedRow, preview),
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({ success: false, message: err.message });
  }
}

export async function getScheduleAsnPreview(req, res) {
  try {
    const scheduleId = String(req.params.scheduleId || req.params.id || '').trim();
    if (!scheduleId) {
      return res.status(400).json({ success: false, message: 'ID jadwal wajib diisi' });
    }

    const asnRow = await loadAsnRowWithMedia(scheduleId);
    if (!asnRow) {
      return res.status(404).json({
        success: false,
        code: 'ASN_NOT_FOUND',
        message: 'Dokumen ASN belum dilampirkan pada jadwal ini',
      });
    }

    if (!asnRow.media_storage_key) {
      return res.status(404).json({
        success: false,
        code: 'ASN_FILE_NOT_FOUND',
        message: 'Berkas lampiran ASN tidak ditemukan pada object storage',
      });
    }

    const preview = createAsnPreviewLink(asnRow.media_storage_key, req.query?.ttl);
    const expiresInSeconds = preview.expiresInSeconds;

    const isDownload = String(req.query?.download || '') === '1';

    return res.json({
      success: true,
      data: {
        asnId: asnRow.id,
        scheduleId: asnRow.schedule_id,
        nomorAsn: asnRow.nomor_asn,
        fileName: asnRow.file_name,
        mimeType: asnRow.mime_type || 'application/pdf',
        sizeBytes: Number(asnRow.size_bytes) || 0,
        previewUrl: preview.url,
        downloadUrl: preview.url,
        disposition: isDownload ? 'attachment' : 'inline',
        expiresInSeconds,
        expiresAt: preview.expiresAt,
        driver: preview.driver,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function getAsnById(req, res) {
  try {
    const asnId = String(req.params.asnId || req.params.id || '').trim();
    if (!asnId) {
      return res.status(400).json({ success: false, message: 'ID ASN wajib diisi' });
    }
    const rows = await query('SELECT schedule_id FROM inbound_asn WHERE id = ? LIMIT 1', [asnId]);
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        code: 'ASN_NOT_FOUND',
        message: 'Dokumen ASN tidak ditemukan',
      });
    }
    req.params.scheduleId = rows[0].schedule_id;
    return getScheduleAsn(req, res);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function getAsnPreviewById(req, res) {
  try {
    const asnId = String(req.params.asnId || req.params.id || '').trim();
    if (!asnId) {
      return res.status(400).json({ success: false, message: 'ID ASN wajib diisi' });
    }
    const rows = await query('SELECT schedule_id FROM inbound_asn WHERE id = ? LIMIT 1', [asnId]);
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        code: 'ASN_NOT_FOUND',
        message: 'Dokumen ASN tidak ditemukan',
      });
    }
    req.params.scheduleId = rows[0].schedule_id;
    return getScheduleAsnPreview(req, res);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}
