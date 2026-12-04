import { execute, query } from '../config/database.js';
import {
  buildStorageKey,
  createPresignedGetUrl,
  getObject,
  parseDataUrl,
  putObject,
} from './objectStorage.js';
import { renderPoTemplatePdf } from './poPdfRenderer.js';

export const DEFAULT_SJ_PREVIEW_TTL_SECONDS = 300;
export const MIN_SJ_PREVIEW_TTL_SECONDS = 30;
export const MAX_SJ_PREVIEW_TTL_SECONDS = 900;

export function clampDocumentPreviewTtl(rawTtl) {
  const parsed = Number.parseInt(String(rawTtl ?? ''), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_SJ_PREVIEW_TTL_SECONDS;
  }
  return Math.min(MAX_SJ_PREVIEW_TTL_SECONDS, Math.max(MIN_SJ_PREVIEW_TTL_SECONDS, parsed));
}

export function sanitizeDocumentFileName(rawName, fallback = 'surat-jalan.pdf') {
  const cleaned = String(rawName || '')
    .replace(/[\r\n"]/g, '')
    .replace(/[\\/]/g, '_')
    .trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, 180);
}

function extensionForMime(mimeType) {
  const m = String(mimeType || '').toLowerCase();
  if (m.includes('png')) return 'png';
  if (m.includes('webp')) return 'webp';
  if (m.includes('jpeg') || m.includes('jpg')) return 'jpg';
  return 'pdf';
}

export function buildClearDownloadFileName(resolved) {
  const ext = extensionForMime(resolved?.mimeType);
  const rawName = sanitizeDocumentFileName(resolved?.fileName, '');
  const prefixByKind =
    resolved?.documentKind === 'asn'
      ? 'ASN'
      : resolved?.documentKind === 'ba_document'
        ? 'BA'
        : 'SJ';

  const hasDescriptivePrefix = /^(SJ|ASN|BA|PO|DO)[-_]/i.test(rawName);
  let baseName;
  if (rawName && hasDescriptivePrefix) {
    baseName = rawName;
  } else {
    const codeRaw =
      resolved?.metadata?.nomorPo ||
      resolved?.metadata?.inboundId ||
      resolved?.id ||
      'dokumen';
    const safeCode = String(codeRaw)
      .trim()
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80);
    const rawDate = String(resolved?.metadata?.tanggal || '')
      .trim()
      .replace(/[^0-9-]/g, '')
      .slice(0, 10);
    baseName = rawDate
      ? `${prefixByKind}-${safeCode || 'dokumen'}-${rawDate}`
      : `${prefixByKind}-${safeCode || 'dokumen'}`;
  }

  const extRegex = new RegExp(`\\.${ext}$`, 'i');
  const withExt = extRegex.test(baseName)
    ? baseName
    : `${baseName.replace(/\.[a-z0-9]{2,5}$/i, '')}.${ext}`;

  return sanitizeDocumentFileName(withExt, `${prefixByKind}-dokumen.${ext}`);
}

export function buildContentDispositionHeader(disposition, fileName) {
  const safeDisposition = disposition === 'attachment' ? 'attachment' : 'inline';
  const safeName = sanitizeDocumentFileName(fileName, 'surat-jalan.pdf');
  const asciiFallback = safeName.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
  const encoded = encodeURIComponent(safeName).replace(/['()*]/g, (c) =>
    `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `${safeDisposition}; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}

export function appendLocalDispositionQuery(rawUrl, disposition, fileName) {
  if (!rawUrl || !rawUrl.startsWith('/api/media/object')) {
    return rawUrl;
  }
  const safeDisposition = disposition === 'attachment' ? 'attachment' : 'inline';
  const safeName = sanitizeDocumentFileName(fileName, 'surat-jalan.pdf');
  const sep = rawUrl.includes('?') ? '&' : '?';
  const extra = new URLSearchParams({
    disposition: safeDisposition,
    filename: safeName,
  });
  return `${rawUrl}${sep}${extra.toString()}`;
}

export function buildTemporaryDocumentLinks({
  storageKey,
  fileName = 'surat-jalan.pdf',
  ttlSeconds,
}) {
  const clampedTtl = clampDocumentPreviewTtl(ttlSeconds);
  const presigned = createPresignedGetUrl({
    storageKey,
    expiresInSeconds: clampedTtl,
  });

  return {
    storageKey: presigned.storageKey,
    driver: presigned.driver,
    expiresAt: presigned.expiresAt,
    expiresInSeconds: clampedTtl,
    ttlSeconds: clampedTtl,
    previewUrl: appendLocalDispositionQuery(presigned.url, 'inline', fileName),
    downloadUrl: appendLocalDispositionQuery(presigned.url, 'attachment', fileName),
  };
}

async function upsertPreviewMediaRow({
  refType,
  refId,
  slot,
  storageKey,
  mime,
  bytes,
  checksumSha256,
  driver,
  createdBy = null,
}) {
  await execute(
    `INSERT INTO media_objects (ref_type, ref_id, slot, storage_key, mime, bytes, checksum_sha256, storage_driver, created_by, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
     ON DUPLICATE KEY UPDATE
       storage_key = VALUES(storage_key),
       mime = VALUES(mime),
       bytes = VALUES(bytes),
       checksum_sha256 = VALUES(checksum_sha256),
       storage_driver = VALUES(storage_driver),
       deleted_at = NULL`,
    [refType, refId, slot, storageKey, mime, bytes, checksumSha256 || null, driver, createdBy]
  );

  const rows = await query(
    'SELECT id FROM media_objects WHERE ref_type = ? AND ref_id = ? AND slot = ? AND deleted_at IS NULL LIMIT 1',
    [refType, refId, slot]
  );
  return rows[0]?.id ?? null;
}

export async function resolveSuratJalanDocument(documentId, options = {}) {
  const id = String(documentId || '').trim();
  const actorUsername = options.actorUsername || null;
  if (!id) return null;

  // 1. Cek langsung di media_objects berdasarkan numeric ID atau ref_id untuk SJ/PO/ASN
  if (/^\d+$/.test(id)) {
    const byNumericId = await query(
      `SELECT id, ref_type, ref_id, slot, storage_key, mime, bytes, checksum_sha256, storage_driver, created_by, created_at
       FROM media_objects
       WHERE id = ? AND deleted_at IS NULL
       LIMIT 1`,
      [Number(id)]
    );
    if (byNumericId.length > 0) {
      const m = byNumericId[0];
      const kind =
        m.ref_type === 'asn'
          ? 'asn'
          : m.ref_type === 'ba_document'
            ? 'ba_document'
            : 'surat_jalan';
      const defaultExt = String(m.mime || '').includes('pdf') ? 'pdf' : 'bin';
      return {
        id: String(m.ref_id || m.id),
        mediaObjectId: String(m.id),
        documentKind: kind,
        storageKey: m.storage_key,
        fileName: sanitizeDocumentFileName(
          `${m.ref_id || `doc-${m.id}`}.${defaultExt}`,
          `surat-jalan-${m.id}.pdf`
        ),
        mimeType: m.mime || 'application/pdf',
        sizeBytes: Number(m.bytes) || 0,
        checksumSha256: m.checksum_sha256 || null,
        metadata: {
          refType: m.ref_type,
          refId: m.ref_id,
          uploadedBy: m.created_by || null,
          uploadedAt: m.created_at || null,
        },
      };
    }
  }

  // 2. Cek inbound_pdf_documents (berkas PDF SJ/PO/DO yang diunggah)
  const pdfRows = await query(
    'SELECT * FROM inbound_pdf_documents WHERE inbound_id = ? LIMIT 1',
    [id]
  );
  if (pdfRows.length > 0) {
    const r = pdfRows[0];
    const fileName = sanitizeDocumentFileName(
      r.pdf_sj_do_filename,
      `SJ-${id}.pdf`
    );

    const existingMedia = await query(
      `SELECT id, storage_key, mime, bytes, checksum_sha256
       FROM media_objects
       WHERE ref_type = 'inbound_pdf' AND ref_id = ? AND slot = 'pdfSjDo' AND deleted_at IS NULL
       LIMIT 1`,
      [id]
    );

    if (existingMedia.length > 0 && existingMedia[0].storage_key) {
      const m = existingMedia[0];
      return {
        id,
        mediaObjectId: String(m.id),
        documentKind: 'surat_jalan',
        storageKey: m.storage_key,
        fileName,
        mimeType: m.mime || 'application/pdf',
        sizeBytes: Number(m.bytes || r.pdf_sj_do_filesize) || 0,
        checksumSha256: m.checksum_sha256 || null,
        metadata: {
          inboundId: r.inbound_id,
          namaSupplier: r.nama_supplier || '',
          noPolisi: r.no_polisi || '',
          tanggal: r.tanggal || '',
          uploadedBy: r.admin_pdf_sj_officer || '',
          uploadedAt: r.waktu_upload_pdf_sj || null,
        },
      };
    }

    // Materialisasi data legacy base64 ke object storage agar selalu disajikan via tautan sementara
    const parsed = parseDataUrl(r.pdf_sj_do_data, 'application/pdf');
    if (parsed && parsed.buffer.length > 0) {
      const storageKey = buildStorageKey('inbound_pdf', id, 'pdfSjDo', parsed.mime || 'application/pdf');
      const stored = await putObject(storageKey, parsed.buffer, parsed.mime || 'application/pdf');
      const mediaId = await upsertPreviewMediaRow({
        refType: 'inbound_pdf',
        refId: id,
        slot: 'pdfSjDo',
        storageKey: stored.storageKey,
        mime: parsed.mime || 'application/pdf',
        bytes: stored.bytes,
        checksumSha256: stored.checksumSha256,
        driver: stored.driver,
        createdBy: actorUsername || r.admin_pdf_sj_officer || null,
      });

      return {
        id,
        mediaObjectId: mediaId ? String(mediaId) : stored.storageKey,
        documentKind: 'surat_jalan',
        storageKey: stored.storageKey,
        fileName,
        mimeType: parsed.mime || 'application/pdf',
        sizeBytes: stored.bytes,
        checksumSha256: stored.checksumSha256,
        metadata: {
          inboundId: r.inbound_id,
          namaSupplier: r.nama_supplier || '',
          noPolisi: r.no_polisi || '',
          tanggal: r.tanggal || '',
          uploadedBy: r.admin_pdf_sj_officer || '',
          uploadedAt: r.waktu_upload_pdf_sj || null,
        },
      };
    }
  }

  // 3. Cek inbound_po_templates (Surat Jalan / Template PO hasil render server)
  const poHeaders = await query(
    'SELECT * FROM inbound_po_templates WHERE id = ? LIMIT 1',
    [id]
  );
  if (poHeaders.length > 0) {
    const h = poHeaders[0];
    const poMedia = await query(
      `SELECT id, storage_key, mime, bytes, checksum_sha256
       FROM media_objects
       WHERE ref_type = 'po_template_pdf' AND ref_id = ? AND slot = 'documentPdf' AND deleted_at IS NULL
       LIMIT 1`,
      [id]
    );

    const fileName = sanitizeDocumentFileName(
      h.file_name || `SJ-${h.nomor_po_asn || id}.pdf`,
      `SJ-${id}.pdf`
    );

    if (poMedia.length > 0 && poMedia[0].storage_key) {
      const existingBuf = await getObject(poMedia[0].storage_key).catch(() => null);
      if (existingBuf) {
        const m = poMedia[0];
        return {
          id,
          mediaObjectId: String(m.id),
          documentKind: 'surat_jalan',
          storageKey: m.storage_key,
          fileName,
          mimeType: m.mime || 'application/pdf',
          sizeBytes: Number(m.bytes) || existingBuf.length,
          checksumSha256: m.checksum_sha256 || null,
          metadata: {
            nomorPo: h.nomor_po || h.nomor_po_asn || '',
            nomorIn: h.nomor_in || '',
            namaSupplier: h.nama_pt_supplier || '',
            tanggal: h.tanggal_po || h.tanggal_kedatangan || '',
            uploadedBy: h.created_by_name || h.created_by || '',
          },
        };
      }
    }

    // Render ulang PDF Surat Jalan dari template PO ke object storage
    const itemRows = await query(
      'SELECT * FROM inbound_po_template_items WHERE po_template_id = ? ORDER BY `row_number` ASC, id ASC',
      [id]
    );
    const poRecord = {
      id: h.id,
      nomorPoAsn: h.nomor_po_asn,
      nomorPo: h.nomor_po || h.nomor_po_asn,
      nomorIn: h.nomor_in || '',
      tanggalPo: h.tanggal_po || '',
      tanggalKedatangan: h.tanggal_kedatangan || '',
      namaPtSupplier: h.nama_pt_supplier || '',
      namaBrand: h.nama_brand || '',
      warehouse: h.warehouse || 'WH BEKASI',
      catatan: h.catatan || '',
      items: itemRows.map((it, idx) => ({
        rowNumber: Number(it.row_number) || idx + 1,
        skuProduk: it.sku_produk || '',
        skuDeskripsi: it.sku_deskripsi || '',
        skuVarian: it.sku_varian || '',
        qty: Number(it.qty) || 0,
        basePrice: Number(it.base_price) || 0,
        tanggalKadaluarsa: it.tanggal_kadaluarsa || '',
      })),
    };
    const rendered = renderPoTemplatePdf(poRecord);
    const storageKey = buildStorageKey('po_template_pdf', id, 'documentPdf', 'application/pdf');
    const stored = await putObject(storageKey, rendered.pdfBuffer, 'application/pdf');
    const mediaId = await upsertPreviewMediaRow({
      refType: 'po_template_pdf',
      refId: id,
      slot: 'documentPdf',
      storageKey: stored.storageKey,
      mime: 'application/pdf',
      bytes: stored.bytes,
      checksumSha256: rendered.documentHash,
      driver: stored.driver,
      createdBy: actorUsername || h.created_by || null,
    });

    return {
      id,
      mediaObjectId: mediaId ? String(mediaId) : stored.storageKey,
      documentKind: 'surat_jalan',
      storageKey: stored.storageKey,
      fileName: sanitizeDocumentFileName(rendered.fileName, fileName),
      mimeType: 'application/pdf',
      sizeBytes: stored.bytes,
      checksumSha256: rendered.documentHash,
      metadata: {
        nomorPo: poRecord.nomorPo,
        nomorIn: poRecord.nomorIn,
        namaSupplier: poRecord.namaPtSupplier,
        tanggal: poRecord.tanggalPo || poRecord.tanggalKedatangan,
        uploadedBy: h.created_by_name || h.created_by || '',
      },
    };
  }

  // 4. Cek media_objects umum berdasarkan ref_id (surat_jalan / asn / ba_document)
  const genericMedia = await query(
    `SELECT id, ref_type, ref_id, slot, storage_key, mime, bytes, checksum_sha256, created_by, created_at
     FROM media_objects
     WHERE ref_id = ?
       AND ref_type IN ('surat_jalan', 'inbound_pdf', 'po_template_pdf', 'asn', 'ba_document')
       AND deleted_at IS NULL
     ORDER BY id DESC
     LIMIT 1`,
    [id]
  );
  if (genericMedia.length > 0) {
    const m = genericMedia[0];
    return {
      id,
      mediaObjectId: String(m.id),
      documentKind: m.ref_type === 'asn' ? 'asn' : m.ref_type === 'ba_document' ? 'ba_document' : 'surat_jalan',
      storageKey: m.storage_key,
      fileName: sanitizeDocumentFileName(`${id}.pdf`, `SJ-${id}.pdf`),
      mimeType: m.mime || 'application/pdf',
      sizeBytes: Number(m.bytes) || 0,
      checksumSha256: m.checksum_sha256 || null,
      metadata: {
        refType: m.ref_type,
        refId: m.ref_id,
        uploadedBy: m.created_by || null,
        uploadedAt: m.created_at || null,
      },
    };
  }

  return null;
}
