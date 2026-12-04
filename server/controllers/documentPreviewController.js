import { query } from '../config/database.js';
import { recordAuditLog } from '../services/auditLogger.js';
import { getObject } from '../services/objectStorage.js';
import {
  buildClearDownloadFileName,
  buildContentDispositionHeader,
  buildTemporaryDocumentLinks,
  resolveSuratJalanDocument,
} from '../services/documentPreviewService.js';

export async function listSuratJalanDocuments(req, res) {
  try {
    const search = String(req.query?.q || '').trim().toLowerCase();
    const tanggal = String(req.query?.tanggal || '').trim();

    const pdfRows = await query(
      `SELECT inbound_id, pdf_sj_do_filename, pdf_sj_do_filesize, waktu_upload_pdf_sj,
              admin_pdf_sj_officer, no_polisi, nama_supplier, tanggal
       FROM inbound_pdf_documents
       ORDER BY waktu_upload_pdf_sj DESC`
    ).catch(() => []);

    const poRows = await query(
      `SELECT id, nomor_po_asn, nomor_po, nomor_in, tanggal_po, tanggal_kedatangan,
              nama_pt_supplier, file_name, created_by_name, created_by, updated_at_ms
       FROM inbound_po_templates
       ORDER BY updated_at_ms DESC`
    ).catch(() => []);

    const items = [];

    for (const r of pdfRows) {
      items.push({
        id: r.inbound_id,
        documentKind: 'surat_jalan',
        source: 'inbound_pdf_documents',
        nomorSj: r.inbound_id,
        nomorPo: r.inbound_id,
        nomorIn: r.inbound_id,
        namaSupplier: r.nama_supplier || '',
        noPolisi: r.no_polisi || '',
        tanggalTerbit: r.tanggal || '',
        fileName: r.pdf_sj_do_filename || `SJ-${r.inbound_id}.pdf`,
        mimeType: 'application/pdf',
        sizeBytes: Number(r.pdf_sj_do_filesize) || 0,
        uploadedByName: r.admin_pdf_sj_officer || '',
        uploadedAt: r.waktu_upload_pdf_sj || null,
        previewEndpoint: `/api/documents/surat-jalan/${encodeURIComponent(r.inbound_id)}/preview`,
      });
    }

    for (const p of poRows) {
      items.push({
        id: p.id,
        documentKind: 'surat_jalan',
        source: 'inbound_po_templates',
        nomorSj: p.nomor_po_asn || p.id,
        nomorPo: p.nomor_po || p.nomor_po_asn || '',
        nomorIn: p.nomor_in || '',
        namaSupplier: p.nama_pt_supplier || '',
        noPolisi: '',
        tanggalTerbit: p.tanggal_po || p.tanggal_kedatangan || '',
        fileName: p.file_name || `SJ-${p.nomor_po_asn || p.id}.pdf`,
        mimeType: 'application/pdf',
        sizeBytes: 0,
        uploadedByName: p.created_by_name || p.created_by || '',
        uploadedAt: p.updated_at_ms ? new Date(Number(p.updated_at_ms)).toISOString() : null,
        previewEndpoint: `/api/documents/surat-jalan/${encodeURIComponent(p.id)}/preview`,
      });
    }

    const filtered = items.filter((item) => {
      if (tanggal && item.tanggalTerbit !== tanggal) {
        return false;
      }
      if (search) {
        const hay = [
          item.nomorSj,
          item.nomorPo,
          item.nomorIn,
          item.namaSupplier,
          item.noPolisi,
          item.fileName,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    return res.json({
      success: true,
      total: filtered.length,
      data: filtered,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function getSuratJalanPreviewLink(req, res) {
  try {
    const documentId = String(req.params.id || req.params.documentId || '').trim();
    if (!documentId) {
      return res.status(400).json({
        success: false,
        code: 'DOCUMENT_ID_REQUIRED',
        message: 'ID dokumen Surat Jalan wajib diisi',
      });
    }

    const resolved = await resolveSuratJalanDocument(documentId, {
      actorUsername: req.authUser?.username || null,
    });

    if (!resolved) {
      return res.status(404).json({
        success: false,
        code: 'DOCUMENT_NOT_FOUND',
        message: 'Dokumen Surat Jalan tidak ditemukan',
      });
    }

    const storedBuf = await getObject(resolved.storageKey).catch(() => null);
    if (!storedBuf || storedBuf.length === 0) {
      return res.status(404).json({
        success: false,
        code: 'DOCUMENT_FILE_MISSING',
        message: 'Berkas Surat Jalan tidak tersedia di penyimpanan objek',
      });
    }

    const clearFileName = buildClearDownloadFileName(resolved);

    const links = buildTemporaryDocumentLinks({
      storageKey: resolved.storageKey,
      fileName: clearFileName,
      ttlSeconds: req.query?.ttl,
    });

    const isDownload =
      String(req.query?.download || '') === '1' ||
      String(req.query?.disposition || '').toLowerCase() === 'attachment';
    const disposition = isDownload ? 'attachment' : 'inline';

    await recordAuditLog({
      req,
      actorUsername: req.authUser?.username || 'system',
      actorRole: req.authUser?.role || null,
      action: isDownload ? 'document.download_link_issued' : 'document.preview_link_issued',
      targetType: resolved.documentKind || 'surat_jalan',
      targetId: resolved.id,
      details: {
        mediaObjectId: resolved.mediaObjectId,
        fileName: clearFileName,
        disposition,
        ttlSeconds: links.ttlSeconds,
      },
    }).catch(() => {});

    return res.json({
      success: true,
      data: {
        id: resolved.id,
        mediaObjectId: resolved.mediaObjectId,
        documentKind: resolved.documentKind,
        fileName: clearFileName,
        mimeType: resolved.mimeType,
        sizeBytes: resolved.sizeBytes || storedBuf.length,
        checksumSha256: resolved.checksumSha256,
        previewUrl: links.previewUrl,
        downloadUrl: links.downloadUrl,
        disposition,
        expiresInSeconds: links.expiresInSeconds,
        ttlSeconds: links.ttlSeconds,
        expiresAt: links.expiresAt,
        driver: links.driver,
        metadata: resolved.metadata,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function downloadSuratJalanDocument(req, res) {
  try {
    const documentId = String(req.params.id || req.params.documentId || '').trim();
    if (!documentId) {
      return res.status(400).json({
        success: false,
        code: 'DOCUMENT_ID_REQUIRED',
        message: 'ID dokumen Surat Jalan wajib diisi',
      });
    }

    const resolved = await resolveSuratJalanDocument(documentId, {
      actorUsername: req.authUser?.username || null,
    });
    if (!resolved) {
      return res.status(404).json({
        success: false,
        code: 'DOCUMENT_NOT_FOUND',
        message: 'Dokumen Surat Jalan tidak ditemukan',
      });
    }

    const storedBuf = await getObject(resolved.storageKey).catch(() => null);
    if (!storedBuf || storedBuf.length === 0) {
      return res.status(404).json({
        success: false,
        code: 'DOCUMENT_FILE_MISSING',
        message: 'Berkas Surat Jalan tidak tersedia di penyimpanan objek',
      });
    }

    const clearFileName = buildClearDownloadFileName(resolved);

    await recordAuditLog({
      req,
      actorUsername: req.authUser?.username || 'system',
      actorRole: req.authUser?.role || null,
      action: 'document.downloaded',
      targetType: resolved.documentKind || 'surat_jalan',
      targetId: resolved.id,
      details: {
        mediaObjectId: resolved.mediaObjectId,
        fileName: clearFileName,
        sizeBytes: storedBuf.length,
      },
    }).catch(() => {});

    if (String(req.query?.format || '').toLowerCase() === 'json') {
      const links = buildTemporaryDocumentLinks({
        storageKey: resolved.storageKey,
        fileName: clearFileName,
        ttlSeconds: req.query?.ttl,
      });
      return res.json({
        success: true,
        data: {
          id: resolved.id,
          mediaObjectId: resolved.mediaObjectId,
          documentKind: resolved.documentKind,
          fileName: clearFileName,
          mimeType: resolved.mimeType,
          sizeBytes: storedBuf.length,
          downloadUrl: links.downloadUrl,
          disposition: 'attachment',
          expiresInSeconds: links.expiresInSeconds,
          expiresAt: links.expiresAt,
        },
      });
    }

    res.setHeader('Content-Type', resolved.mimeType || 'application/pdf');
    res.setHeader('Content-Disposition', buildContentDispositionHeader('attachment', clearFileName));
    res.setHeader('Content-Length', storedBuf.length);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    return res.send(storedBuf);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}
