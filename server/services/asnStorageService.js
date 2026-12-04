import {
  buildStorageKey,
  createPresignedGetUrl,
  deleteObject,
  parseDataUrl,
  putObject,
} from './objectStorage.js';
import {
  ASN_ALLOWED_MIME_TYPES,
  validateAsnFileBuffer,
} from '../validators/asnValidator.js';

export const DEFAULT_ASN_PREVIEW_TTL_SECONDS = 300;
export const MIN_ASN_PREVIEW_TTL_SECONDS = 60;
export const MAX_ASN_PREVIEW_TTL_SECONDS = 900;

export function clampAsnPreviewTtl(requestedTtl) {
  const parsed = parseInt(String(requestedTtl ?? DEFAULT_ASN_PREVIEW_TTL_SECONDS), 10);
  if (!Number.isFinite(parsed)) return DEFAULT_ASN_PREVIEW_TTL_SECONDS;
  return Math.min(MAX_ASN_PREVIEW_TTL_SECONDS, Math.max(MIN_ASN_PREVIEW_TTL_SECONDS, parsed));
}

export async function uploadAsnFile({
  scheduleId,
  fileDataUrl,
  fileName,
  mimeType,
  actorUsername,
}) {
  const parsed = parseDataUrl(fileDataUrl, mimeType || 'application/pdf');
  if (!parsed || !parsed.buffer || parsed.buffer.length === 0) {
    const err = new Error('Berkas lampiran ASN tidak valid atau kosong.');
    err.statusCode = 400;
    throw err;
  }

  const declaredMime = String(mimeType || parsed.mime || '').toLowerCase();
  if (declaredMime && !ASN_ALLOWED_MIME_TYPES.has(declaredMime)) {
    const err = new Error('Format berkas harus PDF, JPG, PNG, atau WEBP.');
    err.statusCode = 400;
    throw err;
  }

  const bufferCheck = validateAsnFileBuffer(parsed.buffer, declaredMime);
  if (!bufferCheck.ok) {
    const err = new Error(bufferCheck.message);
    err.statusCode = bufferCheck.statusCode;
    throw err;
  }

  const effectiveMime = bufferCheck.mimeType;
  const versionSlot = `asn_${Date.now()}`;
  const storageKey = buildStorageKey('asn_document', scheduleId, versionSlot, effectiveMime);
  const uploaded = await putObject(storageKey, parsed.buffer, effectiveMime);

  return {
    storageKey: uploaded.storageKey,
    driver: uploaded.driver,
    mime: effectiveMime,
    bytes: uploaded.bytes,
    checksumSha256: uploaded.checksumSha256,
    fileName: fileName || `${versionSlot}.${effectiveMime === 'application/pdf' ? 'pdf' : 'png'}`,
    actorUsername,
  };
}

export async function persistAsnMediaObject(conn, { scheduleId, uploaded }) {
  const [result] = await conn.execute(
    `INSERT INTO media_objects
      (ref_type, ref_id, slot, storage_key, mime, bytes, checksum_sha256, storage_driver, created_by, deleted_at)
     VALUES ('asn_document', ?, 'asn_file', ?, ?, ?, ?, ?, ?, NULL)
     ON DUPLICATE KEY UPDATE
      id = LAST_INSERT_ID(id),
      storage_key = VALUES(storage_key),
      mime = VALUES(mime),
      bytes = VALUES(bytes),
      checksum_sha256 = VALUES(checksum_sha256),
      storage_driver = VALUES(storage_driver),
      created_by = VALUES(created_by),
      deleted_at = NULL`,
    [
      scheduleId,
      uploaded.storageKey,
      uploaded.mime,
      uploaded.bytes,
      uploaded.checksumSha256,
      uploaded.driver,
      uploaded.actorUsername,
    ]
  );
  return result.insertId;
}

export function createAsnPreviewLink(storageKey, requestedTtl) {
  if (!storageKey) return null;
  const expiresInSeconds = clampAsnPreviewTtl(requestedTtl);
  const presigned = createPresignedGetUrl({ storageKey, expiresInSeconds });
  return {
    ...presigned,
    expiresInSeconds,
  };
}

export async function removeSupersededAsnFile(previousStorageKey, nextStorageKey) {
  if (!previousStorageKey || previousStorageKey === nextStorageKey) {
    return false;
  }
  await deleteObject(previousStorageKey).catch(() => {});
  return true;
}

export async function withUploadedFileRollback(uploaded, action, deleteFn = deleteObject) {
  try {
    return await action();
  } catch (err) {
    if (uploaded?.storageKey) {
      await deleteFn(uploaded.storageKey).catch(() => {});
    }
    throw err;
  }
}
