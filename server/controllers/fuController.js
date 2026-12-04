import { query, withTransaction } from '../config/database.js';
import sseHub from '../sse/sseHub.js';
import { formatDateOnly, formatDateTimeSql } from '../utils/sqlDate.js';
import { recordAuditLog } from '../services/auditLogger.js';
import {
  buildTicketStatusAuditPayload,
  collectTicketAttachments,
  evaluateReplyAllowance,
  formatTicketStatusPayload,
  isHeaderStatusClosed,
  resolveCanonicalTicketState,
  resolveTicketActor,
  verifyRequestCanChangeTicketStatus,
} from '../services/ticketLockService.js';

function parseJsonArraySafe(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean);
  if (typeof raw === 'object') return Object.values(raw).filter(Boolean);
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed.filter(Boolean);
      if (parsed && typeof parsed === 'object') return Object.values(parsed).filter(Boolean);
    } catch {
      return [trimmed];
    }
  }
  return [];
}

function normalizeMessages(rawMessages, ticketId, recordId) {
  const list = parseJsonArraySafe(rawMessages);
  const normalized = list.map((m, idx) => {
    const msgId = String(m.messageId || m.id || `MSG-${idx + 1}`);
    const msgText = String(m.messageText ?? m.text ?? m.catatan ?? '');
    const photos = parseJsonArraySafe(m.photos);
    return {
      id: msgId,
      messageId: msgId,
      ticketId: String(m.ticketId || ticketId || ''),
      recordId: String(m.recordId || recordId || ''),
      senderName: String(m.senderName || m.pengirim || 'Petugas'),
      senderUsername: String(m.senderUsername || ''),
      senderRole: String(m.senderRole || 'QC Inbound'),
      text: msgText,
      messageText: msgText,
      hasPhotos: Boolean(m.hasPhotos || photos.length > 0),
      photoCount: photos.length || Number(m.photoCount) || 0,
      photos,
      createdAt: String(m.createdAt || m.waktu || ''),
      createdAtMs: Number(m.createdAtMs) || 0,
      isSystemEvent: Boolean(m.isSystemEvent),
      eventType: String(m.eventType || '')
    };
  });
  normalized.sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));
  return normalized;
}

function formatSubmissionRow(s, headerId, idx, followupHeader = null) {
  const fotosArr = parseJsonArraySafe(s.fotos);
  const tId = String(s.id || `TKT-${idx + 1}`);
  const ticketNumber = idx + 1;
  const ticketCode = s.ticket_code || `#TKT-${String(ticketNumber).padStart(3, '0')}`;
  let messages = normalizeMessages(s.messages_json, tId, headerId);

  if (messages.length === 0 && (s.waktu || s.catatan)) {
    const initMsgId = `${tId}-INIT`;
    const initText = s.catatan || '-';
    messages = [{
      id: initMsgId,
      messageId: initMsgId,
      ticketId: tId,
      recordId: headerId,
      senderName: s.pengirim || 'Petugas',
      senderUsername: '',
      senderRole: s.created_by_role || 'QC Inbound',
      text: initText,
      messageText: initText,
      hasPhotos: Boolean(s.has_foto || fotosArr.length > 0),
      photoCount: fotosArr.length || Number(s.foto_count) || 0,
      photos: fotosArr,
      createdAt: s.waktu || '',
      createdAtMs: 1,
      isSystemEvent: false,
      eventType: 'CREATE_TICKET'
    }];
    if (s.is_done && s.waktu_done_feedback) {
      const doneMsgId = `${tId}-DONE`;
      const doneText = s.catatan_done_feedback && s.catatan_done_feedback !== '-'
        ? s.catatan_done_feedback
        : 'DONE FEEDBACK / TICKET CLOSED';
      messages.push({
        id: doneMsgId,
        messageId: doneMsgId,
        ticketId: tId,
        recordId: headerId,
        senderName: s.petugas_done_feedback || 'Admin/Seller',
        senderUsername: '',
        senderRole: s.closed_by_role || 'Admin Inbound',
        text: doneText,
        messageText: doneText,
        hasPhotos: false,
        photoCount: 0,
        photos: [],
        createdAt: s.waktu_done_feedback || '',
        createdAtMs: 2,
        isSystemEvent: true,
        eventType: 'CLOSE_TICKET'
      });
    }
  }

  const canonical = resolveCanonicalTicketState({ submission: s, followupHeader });
  const isDone = canonical.isLocked;
  return {
    submissionId: tId,
    id: tId,
    ticketId: tId,
    ticketNumber,
    ticketCode,
    recordId: headerId,
    skuKode: s.sku_kode || '',
    skuDeskripsi: s.sku_deskripsi || '',
    timestampStart: s.waktu || '',
    waktu: s.waktu || '',
    createdAt: s.waktu || '',
    petugasStart: s.pengirim || '',
    pengirim: s.pengirim || '',
    createdBy: s.pengirim || '',
    createdByName: s.pengirim || '',
    createdByRole: s.created_by_role || '',
    kategoriKendala: s.kolom || '',
    kolom: s.kolom || '',
    catatanKasus: s.catatan || '',
    catatan: s.catatan || '',
    catatanAwal: s.catatan || '',
    isDone,
    status: isDone ? 'DONE' : 'OPEN',
    canonicalStatus: canonical.status,
    isLocked: canonical.isLocked,
    canReply: canonical.canReply,
    lockMessage: canonical.lockMessage,
    statusSubmission: isDone ? 'DONE_FEEDBACK' : 'WAITING_FEEDBACK',
    timestampDone: canonical.closedAt || s.waktu_done_feedback || '',
    waktuDoneFeedback: canonical.closedAt || s.waktu_done_feedback || '',
    closedAt: canonical.closedAt,
    petugasDone: canonical.closedByName || s.petugas_done_feedback || '',
    petugasDoneFeedback: canonical.closedByName || s.petugas_done_feedback || '',
    closedBy: canonical.closedByName,
    closedByName: canonical.closedByName,
    closedByRole: canonical.closedByRole || '',
    catatanFeedback: canonical.closedNote || s.catatan_done_feedback || '',
    catatanDoneFeedback: canonical.closedNote || s.catatan_done_feedback || '',
    closedNote: canonical.closedNote,
    hasFoto: Boolean(s.has_foto || fotosArr.length > 0),
    hasPhotos: Boolean(s.has_foto || fotosArr.length > 0),
    fotoCount: fotosArr.length || Number(s.foto_count) || 0,
    photoCount: fotosArr.length || Number(s.foto_count) || 0,
    foto: fotosArr,
    fotos: fotosArr,
    messages
  };
}

async function ensureFollowupHeaderExists(conn, recordId, hints = {}) {
  const [existing] = await conn.execute('SELECT id FROM inbound_followups WHERE id = ? LIMIT 1', [recordId]);
  if (existing.length > 0) return;

  let noPolisi = hints.noPolisi || null;
  let namaSupplier = hints.namaSupplier || null;
  let tanggal = formatDateOnly(hints.tanggal);
  if (!noPolisi || !namaSupplier || !tanggal) {
    const [gateRows] = await conn.execute(
      'SELECT no_polisi, nama_supplier, tanggal FROM inbound_gate WHERE id = ? LIMIT 1',
      [recordId]
    );
    if (gateRows.length > 0) {
      noPolisi = noPolisi || gateRows[0].no_polisi;
      namaSupplier = namaSupplier || gateRows[0].nama_supplier;
      tanggal = tanggal || gateRows[0].tanggal;
    }
  }

  await conn.execute(
    `INSERT INTO inbound_followups (
      id, inbound_id, no_polisi, nama_supplier, tanggal, status_fu_seller, updated_at_ms
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      recordId,
      recordId,
      noPolisi,
      namaSupplier,
      tanggal,
      hints.statusFuSeller || 'Waiting Feedback',
      Date.now()
    ]
  );
}

async function recomputeFollowupHeaderStatus(conn, recordId, updatedAtMs) {
  const [subRows] = await conn.execute(
    'SELECT is_done, waktu, waktu_done_feedback, pengirim, kolom, catatan, petugas_done_feedback, catatan_done_feedback FROM inbound_followup_submissions WHERE fu_header_id = ? ORDER BY waktu ASC, id ASC',
    [recordId]
  );
  if (subRows.length === 0) return;

  const allDone = subRows.every(s => Boolean(s.is_done));
  const latestDone = subRows.map(s => s.waktu_done_feedback).filter(Boolean).sort().pop() || null;
  const lastSub = subRows[subRows.length - 1];
  const statusFu = allDone ? 'Done Feedback' : 'Waiting Feedback';

  await conn.execute(
    `UPDATE inbound_followups SET
      status_fu_seller = ?,
      kolom_fu_seller = COALESCE(kolom_fu_seller, ?),
      catatan_fu_seller = COALESCE(catatan_fu_seller, ?),
      waktu_fu_seller = COALESCE(waktu_fu_seller, ?),
      petugas_fu_seller = COALESCE(petugas_fu_seller, ?),
      waktu_done_feedback = ?,
      petugas_done_feedback = ?,
      catatan_done_feedback = ?,
      updated_at_ms = ?
     WHERE id = ?`,
    [
      statusFu,
      lastSub.kolom || null,
      lastSub.catatan || null,
      subRows[0].waktu || null,
      subRows[0].pengirim || null,
      allDone ? latestDone : null,
      allDone ? (lastSub.petugas_done_feedback || null) : null,
      allDone ? (lastSub.catatan_done_feedback || null) : null,
      updatedAtMs || Date.now(),
      recordId
    ]
  );
}

export async function getAllFollowups(req, res) {
  try {
    const headers = await query('SELECT * FROM inbound_followups ORDER BY tanggal DESC, updated_at_ms DESC');
    if (headers.length === 0) {
      return res.json({ success: true, data: {} });
    }

    const headerIds = headers.map(h => h.id);
    const subRows = await query(
      `SELECT * FROM inbound_followup_submissions WHERE fu_header_id IN (${headerIds.map(() => '?').join(',')}) ORDER BY waktu ASC, id ASC`,
      headerIds
    );

    const subsByHeader = new Map();
    for (const s of subRows) {
      if (!subsByHeader.has(s.fu_header_id)) subsByHeader.set(s.fu_header_id, []);
      const list = subsByHeader.get(s.fu_header_id);
      list.push(formatSubmissionRow(s, s.fu_header_id, list.length));
    }

    const resultObj = {};
    for (const h of headers) {
      const subs = subsByHeader.get(h.id) || [];
      resultObj[h.id] = {
        id: h.id,
        recordId: h.inbound_id,
        inboundId: h.inbound_id,
        noPolisi: h.no_polisi || '',
        namaSupplier: h.nama_supplier || '',
        tanggal: h.tanggal || '',
        statusFuSeller: h.status_fu_seller || 'PENDING',
        kolomFuSeller: h.kolom_fu_seller || '',
        catatanFuSeller: h.catatan_fu_seller || '',
        waktuFuSeller: h.waktu_fu_seller || '',
        petugasFuSeller: h.petugas_fu_seller || '',
        waktuDoneFeedback: h.waktu_done_feedback || '',
        catatanDoneFeedback: h.catatan_done_feedback || '',
        petugasDoneFeedback: h.petugas_done_feedback || '',
        updatedAtMs: Number(h.updated_at_ms) || undefined,
        fuSellerCase: {
          status: subs.length > 0 && subs.every(s => s.isDone) ? 'DONE' : 'PENDING',
          firstFuAt: h.waktu_fu_seller || (subs[0]?.waktu || ''),
          doneAt: h.waktu_done_feedback || '',
          doneBy: h.petugas_done_feedback || '',
          doneNote: h.catatan_done_feedback || '',
          submissions: subs
        }
      };
    }

    res.json({ success: true, data: resultObj });
  } catch (err) {
    console.error('Error getAllFollowups:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getSingleFollowup(req, res) {
  try {
    const { id } = req.params;
    const headers = await query('SELECT * FROM inbound_followups WHERE id = ? OR inbound_id = ? LIMIT 1', [id, id]);
    if (headers.length === 0) {
      return res.status(404).json({ success: false, message: 'Follow-Up tidak ditemukan' });
    }
    const h = headers[0];
    const subRows = await query('SELECT * FROM inbound_followup_submissions WHERE fu_header_id = ? ORDER BY waktu ASC, id ASC', [h.id]);
    const submissions = subRows.map((s, idx) => formatSubmissionRow(s, h.id, idx));

    res.json({
      success: true,
      data: {
        id: h.id,
        recordId: h.inbound_id,
        inboundId: h.inbound_id,
        noPolisi: h.no_polisi || '',
        namaSupplier: h.nama_supplier || '',
        tanggal: h.tanggal || '',
        statusFuSeller: h.status_fu_seller || 'PENDING',
        kolomFuSeller: h.kolom_fu_seller || '',
        catatanFuSeller: h.catatan_fu_seller || '',
        waktuFuSeller: h.waktu_fu_seller || '',
        petugasFuSeller: h.petugas_fu_seller || '',
        waktuDoneFeedback: h.waktu_done_feedback || '',
        catatanDoneFeedback: h.catatan_done_feedback || '',
        petugasDoneFeedback: h.petugas_done_feedback || '',
        updatedAtMs: Number(h.updated_at_ms) || undefined,
        submissions,
        fuSellerCase: {
          status: submissions.length > 0 && submissions.every(s => s.isDone) ? 'DONE' : 'PENDING',
          firstFuAt: h.waktu_fu_seller || (submissions[0]?.waktu || ''),
          doneAt: h.waktu_done_feedback || '',
          doneBy: h.petugas_done_feedback || '',
          doneNote: h.catatan_done_feedback || '',
          submissions
        }
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function saveFollowup(req, res) {
  try {
    const fu = req.body || {};
    const id = String(fu.id || fu.recordId || req.params?.id || '').trim();
    if (!id) {
      return res.status(400).json({ success: false, message: 'ID FU wajib diisi' });
    }

    const updatedAtMs = Number(fu.updatedAtMs) || Date.now();

    await withTransaction(async (conn) => {
      await conn.execute(
        `INSERT INTO inbound_followups (
          id, inbound_id, no_polisi, nama_supplier, tanggal, status_fu_seller,
          kolom_fu_seller, catatan_fu_seller, waktu_fu_seller, petugas_fu_seller,
          waktu_done_feedback, catatan_done_feedback, petugas_done_feedback, updated_at_ms
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
        ) ON DUPLICATE KEY UPDATE
          no_polisi = COALESCE(VALUES(no_polisi), no_polisi),
          nama_supplier = COALESCE(VALUES(nama_supplier), nama_supplier),
          tanggal = COALESCE(VALUES(tanggal), tanggal),
          status_fu_seller = VALUES(status_fu_seller),
          kolom_fu_seller = VALUES(kolom_fu_seller),
          catatan_fu_seller = VALUES(catatan_fu_seller),
          waktu_fu_seller = VALUES(waktu_fu_seller),
          petugas_fu_seller = VALUES(petugas_fu_seller),
          waktu_done_feedback = VALUES(waktu_done_feedback),
          catatan_done_feedback = VALUES(catatan_done_feedback),
          petugas_done_feedback = VALUES(petugas_done_feedback),
          updated_at_ms = VALUES(updated_at_ms)`,
        [
          id,
          fu.recordId || fu.inboundId || id,
          fu.noPolisi || null,
          fu.namaSupplier || null,
          formatDateOnly(fu.tanggal),
          fu.statusFuSeller || 'PENDING',
          fu.kolomFuSeller || null,
          fu.catatanFuSeller || null,
          formatDateTimeSql(fu.waktuFuSeller),
          fu.petugasFuSeller || null,
          formatDateTimeSql(fu.waktuDoneFeedback),
          fu.catatanDoneFeedback || null,
          fu.petugasDoneFeedback || null,
          updatedAtMs
        ]
      );

      // Pertahankan foto & message photos yang sudah ada jika payload tidak mengirim ulang base64 foto
      const [existingSubRows] = await conn.execute(
        'SELECT id, fotos, messages_json FROM inbound_followup_submissions WHERE fu_header_id = ?',
        [id]
      );
      const existingSubMap = new Map(existingSubRows.map(r => [r.id, r]));

      await conn.execute('DELETE FROM inbound_followup_submissions WHERE fu_header_id = ?', [id]);
      const subs = fu.fuSellerCase?.submissions || fu.submissions;
      if (Array.isArray(subs) && subs.length > 0) {
        for (let idx = 0; idx < subs.length; idx++) {
          const s = subs[idx];
          if (!s) continue;
          const subId = String(s.submissionId || s.ticketId || s.id || `TKT-${idx + 1}`);
          const prev = existingSubMap.get(subId);
          const ticketCode = s.ticketCode || `#TKT-${String(Number(s.ticketNumber) || (idx + 1)).padStart(3, '0')}`;
          const isDone = (s.isDone || s.status === 'DONE' || s.statusSubmission === 'DONE_FEEDBACK') ? 1 : 0;

          let fotosArr = parseJsonArraySafe(s.fotos ?? s.foto);
          if (fotosArr.length === 0 && prev && prev.fotos) {
            fotosArr = parseJsonArraySafe(prev.fotos);
          }

          const prevMsgs = prev ? normalizeMessages(prev.messages_json, subId, id) : [];
          const prevMsgPhotoMap = new Map(prevMsgs.map(pm => [pm.messageId, pm.photos]));
          const normMsgs = normalizeMessages(s.messages, subId, id).map(m => {
            if ((!m.photos || m.photos.length === 0) && prevMsgPhotoMap.has(m.messageId)) {
              const oldPhotos = prevMsgPhotoMap.get(m.messageId) || [];
              if (oldPhotos.length > 0) {
                return { ...m, photos: oldPhotos, photoCount: oldPhotos.length, hasPhotos: true };
              }
            }
            return m;
          });

          const hasFoto = (s.hasFoto || s.hasPhotos || fotosArr.length > 0) ? 1 : 0;
          const fotoCount = fotosArr.length || parseInt(s.fotoCount || s.photoCount, 10) || 0;

          await conn.execute(
            `INSERT INTO inbound_followup_submissions (
              id, fu_header_id, ticket_code, sku_kode, sku_deskripsi, waktu, pengirim, created_by_role,
              kolom, catatan, is_done, waktu_done_feedback, petugas_done_feedback, closed_by_role,
              catatan_done_feedback, has_foto, foto_count, fotos, messages_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              subId,
              id,
              ticketCode,
              s.skuKode || null,
              s.skuDeskripsi ? String(s.skuDeskripsi).slice(0, 255) : null,
              formatDateTimeSql(s.timestampStart || s.waktu || s.createdAt),
              s.petugasStart || s.pengirim || s.createdByName || s.createdBy || null,
              s.createdByRole || s.senderRole || null,
              s.kategoriKendala || s.kolom || s.kategori || null,
              s.catatanKasus || s.catatan || s.catatanAwal || null,
              isDone,
              formatDateTimeSql(s.timestampDone || s.waktuDoneFeedback || s.closedAt),
              s.petugasDone || s.petugasDoneFeedback || s.closedByName || s.closedBy || null,
              s.closedByRole || null,
              s.catatanFeedback || s.catatanDoneFeedback || s.closedNote || null,
              hasFoto,
              fotoCount,
              fotosArr.length > 0 ? JSON.stringify(fotosArr) : null,
              normMsgs.length > 0 ? JSON.stringify(normMsgs) : null
            ]
          );
        }
      }
    });

    await sseHub.broadcast({
      fuSellerUpdatedAt: updatedAtMs,
      lastRecordId: id,
      lastAction: 'FU_SELLER_UPDATE'
    });

    res.json({ success: true, message: 'Kasus follow-up berhasil disimpan', id });
  } catch (err) {
    console.error('Error saveFollowup:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function deleteFollowup(req, res) {
  try {
    const { id } = req.params;
    await withTransaction(async (conn) => {
      await conn.execute('DELETE FROM inbound_followup_submissions WHERE fu_header_id = ?', [id]);
      await conn.execute('DELETE FROM inbound_followups WHERE id = ?', [id]);
    });
    await sseHub.broadcast({
      fuSellerUpdatedAt: Date.now(),
      lastRecordId: id,
      lastAction: 'FU_SELLER_DELETE'
    });
    res.json({ success: true, message: 'Kasus follow-up berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// ============================================================================
// MULTI-TICKET, GROUP CHAT MESSAGES & LAZY PHOTOS ENDPOINTS (DB 11 v1.5.7)
// ============================================================================
export async function getFuTickets(req, res) {
  try {
    const recordId = req.params.id || req.params.recordId;
    const [hdrRows, rows] = await Promise.all([
      query('SELECT * FROM inbound_followups WHERE id = ? OR inbound_id = ? LIMIT 1', [recordId, recordId]),
      query('SELECT * FROM inbound_followup_submissions WHERE fu_header_id = ? ORDER BY waktu ASC, id ASC', [recordId])
    ]);
    const followupHeader = hdrRows[0] || null;
    const ticketsMap = {};
    rows.forEach((s, idx) => {
      const formatted = formatSubmissionRow(s, recordId, idx, followupHeader);
      ticketsMap[formatted.ticketId] = formatted;
    });
    res.json({ success: true, data: ticketsMap });
  } catch (err) {
    console.error('Error getFuTickets:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function getFuTicketStatus(req, res) {
  try {
    const ticketId = String(req.params.ticketId || '').trim();
    const recordId = String(req.params.id || req.params.recordId || '').trim();
    if (!ticketId) {
      return res.status(400).json({
        success: false,
        code: 'TICKET_ID_REQUIRED',
        message: 'ID tiket wajib diisi'
      });
    }

    const subRows = recordId
      ? await query(
          'SELECT * FROM inbound_followup_submissions WHERE (id = ? OR ticket_code = ?) AND fu_header_id = ? LIMIT 1',
          [ticketId, ticketId, recordId]
        )
      : await query(
          'SELECT * FROM inbound_followup_submissions WHERE id = ? OR ticket_code = ? LIMIT 1',
          [ticketId, ticketId]
        );

    if (subRows.length === 0) {
      return res.status(404).json({
        success: false,
        code: 'TICKET_NOT_FOUND',
        message: 'Tiket tindak lanjut tidak ditemukan'
      });
    }

    const submission = subRows[0];
    const [hdrRows, auditRows] = await Promise.all([
      query(
        'SELECT * FROM inbound_followups WHERE id = ? OR inbound_id = ? LIMIT 1',
        [submission.fu_header_id, submission.fu_header_id]
      ),
      query(
        `SELECT id, actor_username, actor_role, action, details_json, created_at
         FROM audit_logs
         WHERE target_type = 'followup_ticket' AND target_id = ?
         ORDER BY created_at DESC, id DESC
         LIMIT 20`,
        [submission.id]
      ).catch(() => []),
    ]);
    const followupHeader = hdrRows[0] || null;
    const auditTrail = auditRows.map((row) => {
      let details = null;
      if (row.details_json) {
        try {
          details =
            typeof row.details_json === 'string'
              ? JSON.parse(row.details_json)
              : row.details_json;
        } catch {
          details = null;
        }
      }
      return {
        id: row.id,
        action: row.action,
        actorUsername: row.actor_username || 'system',
        actorRole: row.actor_role || null,
        createdAt: row.created_at,
        details,
      };
    });

    return res.json({
      success: true,
      data: {
        ...formatTicketStatusPayload({ submission, followupHeader }),
        auditTrail,
      }
    });
  } catch (err) {
    console.error('Error getFuTicketStatus:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
}

async function loadTicketRecordAndMedia(ticketId, recordId = '') {
  const subRows = recordId
    ? await query(
        'SELECT * FROM inbound_followup_submissions WHERE (id = ? OR ticket_code = ?) AND fu_header_id = ? LIMIT 1',
        [ticketId, ticketId, recordId]
      )
    : await query(
        'SELECT * FROM inbound_followup_submissions WHERE id = ? OR ticket_code = ? LIMIT 1',
        [ticketId, ticketId]
      );
  if (subRows.length === 0) return null;

  const submission = subRows[0];
  const [hdrRows, mediaRows] = await Promise.all([
    query('SELECT * FROM inbound_followups WHERE id = ? OR inbound_id = ? LIMIT 1', [
      submission.fu_header_id,
      submission.fu_header_id,
    ]),
    query(
      `SELECT id, ref_type, ref_id, slot, storage_key, mime, bytes
       FROM media_objects
       WHERE ref_type IN ('followup_attachment', 'followup_photo')
         AND ref_id IN (?, ?)
         AND deleted_at IS NULL
       ORDER BY id ASC`,
      [submission.id, submission.fu_header_id]
    ).catch(() => []),
  ]);

  return {
    submission,
    followupHeader: hdrRows[0] || null,
    mediaRows,
  };
}

export async function getFuTicketHistory(req, res) {
  try {
    const ticketId = String(req.params.ticketId || '').trim();
    const recordId = String(req.params.id || req.params.recordId || '').trim();
    if (!ticketId) {
      return res.status(400).json({ success: false, code: 'TICKET_ID_REQUIRED', message: 'ID tiket wajib diisi' });
    }

    const loaded = await loadTicketRecordAndMedia(ticketId, recordId);
    if (!loaded) {
      return res.status(404).json({ success: false, code: 'TICKET_NOT_FOUND', message: 'Tiket tindak lanjut tidak ditemukan' });
    }

    const { submission, followupHeader, mediaRows } = loaded;
    const formatted = formatSubmissionRow(submission, submission.fu_header_id, 0, followupHeader);
    const statusPayload = formatTicketStatusPayload({ submission, followupHeader });
    const attachments = collectTicketAttachments({
      ticketId: submission.id,
      ticketPhotos: formatted.fotos,
      messages: formatted.messages,
      mediaObjectRows: mediaRows,
    });

    return res.json({
      success: true,
      data: {
        ...statusPayload,
        historyReadable: true,
        messageCount: formatted.messages.length,
        attachmentCount: attachments.length,
        messages: formatted.messages,
        attachments,
      },
    });
  } catch (err) {
    console.error('Error getFuTicketHistory:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function getFuTicketAttachments(req, res) {
  try {
    const ticketId = String(req.params.ticketId || '').trim();
    const recordId = String(req.params.id || req.params.recordId || '').trim();
    if (!ticketId) {
      return res.status(400).json({ success: false, code: 'TICKET_ID_REQUIRED', message: 'ID tiket wajib diisi' });
    }

    const loaded = await loadTicketRecordAndMedia(ticketId, recordId);
    if (!loaded) {
      return res.status(404).json({ success: false, code: 'TICKET_NOT_FOUND', message: 'Tiket tindak lanjut tidak ditemukan' });
    }

    const { submission, followupHeader, mediaRows } = loaded;
    const formatted = formatSubmissionRow(submission, submission.fu_header_id, 0, followupHeader);
    const statusPayload = formatTicketStatusPayload({ submission, followupHeader });
    const attachments = collectTicketAttachments({
      ticketId: submission.id,
      ticketPhotos: formatted.fotos,
      messages: formatted.messages,
      mediaObjectRows: mediaRows,
    });

    return res.json({
      success: true,
      total: attachments.length,
      ticket: statusPayload,
      data: attachments,
    });
  } catch (err) {
    console.error('Error getFuTicketAttachments:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function saveFuTicket(req, res) {
  try {
    const recordId = String(req.params.id || req.body?.recordId || '').trim();
    const ticketObj = req.body || {};
    const ticketId = String(req.params.ticketId || ticketObj.ticketId || ticketObj.id || `TKT-${Date.now()}`).trim();
    if (!recordId || !ticketId) {
      return res.status(400).json({ success: false, message: 'recordId dan ticketId wajib diisi' });
    }

    const updatedAtMs = Number(ticketObj.updatedAtMs) || Date.now();
    const requestedDone = Boolean(
      ticketObj.isDone ||
        isHeaderStatusClosed(ticketObj.status) ||
        isHeaderStatusClosed(ticketObj.statusSubmission)
    )
      ? 1
      : 0;

    let statusAuthRejection = null;
    let statusTransitionAudit = null;

    await withTransaction(async (conn) => {
      await ensureFollowupHeaderExists(conn, recordId, ticketObj);

      const [existingRows] = await conn.execute(
        'SELECT * FROM inbound_followup_submissions WHERE id = ? AND fu_header_id = ? LIMIT 1 FOR UPDATE',
        [ticketId, recordId]
      );
      const existing = existingRows.length > 0 ? existingRows[0] : null;
      const previousDone = existing ? Number(existing.is_done) === 1 : false;

      if (Boolean(requestedDone) !== previousDone) {
        const authCheck = await verifyRequestCanChangeTicketStatus(req);
        if (!authCheck.allowed) {
          statusAuthRejection = authCheck;
          return;
        }
      }

      let fotosArr = parseJsonArraySafe(ticketObj.foto ?? ticketObj.fotos);
      if (fotosArr.length === 0 && existing && existing.fotos) {
        fotosArr = parseJsonArraySafe(existing.fotos);
      }

      let normMsgs = normalizeMessages(ticketObj.messages, ticketId, recordId);
      if (normMsgs.length === 0 && existing && existing.messages_json) {
        normMsgs = normalizeMessages(existing.messages_json, ticketId, recordId);
      }

      const isDone = requestedDone;
      const ticketCode = ticketObj.ticketCode || existing?.ticket_code || '#TKT-001';
      const hasFoto = (ticketObj.hasFoto || ticketObj.hasPhotos || fotosArr.length > 0) ? 1 : 0;
      const fotoCount = fotosArr.length || parseInt(ticketObj.fotoCount || ticketObj.photoCount, 10) || (existing?.foto_count || 0);
      const actor = resolveTicketActor(req, ticketObj);
      const changedAtIso = new Date(updatedAtMs).toISOString();
      const closedTimestamp = isDone
        ? formatDateTimeSql(ticketObj.timestampDone || ticketObj.waktuDoneFeedback || ticketObj.closedAt || changedAtIso)
        : null;
      const closedNote = isDone
        ? (ticketObj.catatanFeedback || ticketObj.catatanDoneFeedback || ticketObj.closedNote || null)
        : null;

      await conn.execute(
        `INSERT INTO inbound_followup_submissions (
          id, fu_header_id, ticket_code, sku_kode, sku_deskripsi, waktu, pengirim, created_by_role,
          kolom, catatan, is_done, waktu_done_feedback, petugas_done_feedback, closed_by_role,
          catatan_done_feedback, has_foto, foto_count, fotos, messages_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          ticket_code = VALUES(ticket_code),
          sku_kode = COALESCE(VALUES(sku_kode), sku_kode),
          sku_deskripsi = COALESCE(VALUES(sku_deskripsi), sku_deskripsi),
          waktu = COALESCE(VALUES(waktu), waktu),
          pengirim = COALESCE(VALUES(pengirim), pengirim),
          created_by_role = COALESCE(VALUES(created_by_role), created_by_role),
          kolom = COALESCE(VALUES(kolom), kolom),
          catatan = COALESCE(VALUES(catatan), catatan),
          is_done = VALUES(is_done),
          waktu_done_feedback = VALUES(waktu_done_feedback),
          petugas_done_feedback = VALUES(petugas_done_feedback),
          closed_by_role = VALUES(closed_by_role),
          catatan_done_feedback = VALUES(catatan_done_feedback),
          has_foto = GREATEST(has_foto, VALUES(has_foto)),
          foto_count = GREATEST(foto_count, VALUES(foto_count)),
          fotos = COALESCE(VALUES(fotos), fotos),
          messages_json = COALESCE(VALUES(messages_json), messages_json)`,
        [
          ticketId,
          recordId,
          ticketCode,
          ticketObj.skuKode || null,
          ticketObj.skuDeskripsi ? String(ticketObj.skuDeskripsi).slice(0, 255) : null,
          formatDateTimeSql(ticketObj.timestampStart || ticketObj.waktu || ticketObj.createdAt),
          ticketObj.petugasStart || ticketObj.pengirim || ticketObj.createdByName || ticketObj.createdBy || null,
          ticketObj.createdByRole || ticketObj.senderRole || null,
          ticketObj.kategoriKendala || ticketObj.kolom || null,
          ticketObj.catatanKasus || ticketObj.catatan || ticketObj.catatanAwal || null,
          isDone,
          closedTimestamp,
          isDone ? actor.username : null,
          isDone ? actor.role : null,
          closedNote,
          hasFoto,
          fotoCount,
          fotosArr.length > 0 ? JSON.stringify(fotosArr) : null,
          normMsgs.length > 0 ? JSON.stringify(normMsgs) : null
        ]
      );

      await recomputeFollowupHeaderStatus(conn, recordId, updatedAtMs);

      if (Boolean(requestedDone) !== previousDone) {
        statusTransitionAudit = buildTicketStatusAuditPayload({
          ticketId,
          ticketNumber: ticketCode,
          recordId,
          previousStatus: previousDone ? 'done_feedback' : 'follow_up',
          nextStatus: isDone ? 'done_feedback' : 'follow_up',
          actor,
          changedAt: changedAtIso,
          closedAt: isDone ? changedAtIso : null,
          closedNote,
        });
      }
    });

    if (statusAuthRejection) {
      return res.status(statusAuthRejection.httpStatus).json({
        success: false,
        code: statusAuthRejection.code,
        message: statusAuthRejection.message,
        requiredPermissions: statusAuthRejection.requiredPermissions,
      });
    }

    if (statusTransitionAudit) {
      await recordAuditLog({
        req,
        actorUsername: statusTransitionAudit.actorUsername,
        actorRole: statusTransitionAudit.actorRole,
        action: statusTransitionAudit.action,
        targetType: statusTransitionAudit.targetType,
        targetId: statusTransitionAudit.targetId,
        details: statusTransitionAudit.details,
      }).catch(() => {});
    }

    await sseHub.broadcast({
      fuSellerUpdatedAt: updatedAtMs,
      lastRecordId: recordId,
      lastAction: 'FU_TICKET_SAVE'
    });

    res.json({ success: true, message: 'Ticket FU berhasil disimpan', id: ticketId, ticketId, recordId });
  } catch (err) {
    console.error('Error saveFuTicket:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function updateFuTicketStatus(req, res) {
  try {
    const authCheck = await verifyRequestCanChangeTicketStatus(req);
    if (!authCheck.allowed) {
      return res.status(authCheck.httpStatus).json({
        success: false,
        code: authCheck.code,
        message: authCheck.message,
        requiredPermissions: authCheck.requiredPermissions,
      });
    }

    const ticketId = String(req.params.ticketId || '').trim();
    const recordIdParam = String(req.params.id || req.params.recordId || '').trim();
    if (!ticketId) {
      return res.status(400).json({
        success: false,
        code: 'TICKET_ID_REQUIRED',
        message: 'ID tiket wajib diisi',
      });
    }

    const rawStatus = String(req.body?.status || 'done_feedback').trim().toLowerCase();
    const allowedStatuses = new Set(['open', 'follow_up', 'done_feedback', 'ticket_closed']);
    if (!allowedStatuses.has(rawStatus)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_TICKET_STATUS',
        message: 'Status tiket tidak valid. Gunakan open, follow_up, done_feedback, atau ticket_closed.',
      });
    }

    const nextIsDone = rawStatus === 'done_feedback' || rawStatus === 'ticket_closed';
    const closedNote = String(req.body?.closedNote || req.body?.catatanDoneFeedback || '').trim() || null;
    const actor = resolveTicketActor(req, req.body || {});
    const actorUsername = actor.username;
    const actorRole = actor.role;
    const now = new Date();
    const changedAtIso = now.toISOString();
    const closedAtSql = nextIsDone ? formatDateTimeSql(now) : null;
    const updatedAtMs = now.getTime();

    let updatedStatusPayload = null;
    let statusAudit = null;
    let notFound = false;

    await withTransaction(async (conn) => {
      const [subRows] = recordIdParam
        ? await conn.execute(
            'SELECT * FROM inbound_followup_submissions WHERE (id = ? OR ticket_code = ?) AND fu_header_id = ? LIMIT 1 FOR UPDATE',
            [ticketId, ticketId, recordIdParam]
          )
        : await conn.execute(
            'SELECT * FROM inbound_followup_submissions WHERE id = ? OR ticket_code = ? LIMIT 1 FOR UPDATE',
            [ticketId, ticketId]
          );

      if (subRows.length === 0) {
        notFound = true;
        return;
      }

      const sub = subRows[0];
      const targetRecordId = sub.fu_header_id;
      const [[prevHdr]] = await conn.execute(
        'SELECT * FROM inbound_followups WHERE id = ? LIMIT 1 FOR UPDATE',
        [targetRecordId]
      );
      const previousState = resolveCanonicalTicketState({
        submission: sub,
        followupHeader: prevHdr || null,
      });
      const existingMsgs = normalizeMessages(sub.messages_json, sub.id, targetRecordId);

      if (nextIsDone && Number(sub.is_done) !== 1) {
        existingMsgs.push({
          id: `${sub.id}-CLOSE-${updatedAtMs}`,
          messageId: `${sub.id}-CLOSE-${updatedAtMs}`,
          ticketId: sub.id,
          recordId: targetRecordId,
          senderName: actorUsername,
          senderUsername: actorUsername,
          senderRole: actorRole,
          text: closedNote || 'Tiket ditutup (Done Feedback / Ticket Closed).',
          messageText: closedNote || 'Tiket ditutup (Done Feedback / Ticket Closed).',
          hasPhotos: false,
          photoCount: 0,
          photos: [],
          createdAt: changedAtIso,
          createdAtMs: updatedAtMs,
          isSystemEvent: true,
          eventType: 'CLOSE_TICKET',
        });
      }

      await conn.execute(
        `UPDATE inbound_followup_submissions
         SET is_done = ?,
             waktu_done_feedback = ?,
             petugas_done_feedback = ?,
             closed_by_role = ?,
             catatan_done_feedback = ?,
             messages_json = ?
         WHERE id = ?`,
        [
          nextIsDone ? 1 : 0,
          closedAtSql,
          nextIsDone ? actorUsername : null,
          nextIsDone ? actorRole : null,
          nextIsDone ? closedNote : null,
          JSON.stringify(existingMsgs),
          sub.id,
        ]
      );

      await recomputeFollowupHeaderStatus(conn, targetRecordId, updatedAtMs);
      if (rawStatus === 'ticket_closed') {
        await conn.execute(
          "UPDATE inbound_followups SET status_fu_seller = 'Ticket Closed', updated_at_ms = ? WHERE id = ?",
          [updatedAtMs, targetRecordId]
        );
      }

      const [[freshSub]] = await conn.execute(
        'SELECT * FROM inbound_followup_submissions WHERE id = ? LIMIT 1',
        [sub.id]
      );
      const [[freshHdr]] = await conn.execute(
        'SELECT * FROM inbound_followups WHERE id = ? LIMIT 1',
        [targetRecordId]
      );

      updatedStatusPayload = formatTicketStatusPayload({
        submission: freshSub,
        followupHeader: freshHdr || null,
      });

      statusAudit = buildTicketStatusAuditPayload({
        ticketId: sub.id,
        ticketNumber: sub.ticket_code || sub.id,
        recordId: targetRecordId,
        previousStatus: previousState.status,
        nextStatus: updatedStatusPayload.status,
        actor,
        changedAt: changedAtIso,
        closedAt: updatedStatusPayload.closedAt,
        closedNote,
      });
    });

    if (notFound) {
      return res.status(404).json({
        success: false,
        code: 'TICKET_NOT_FOUND',
        message: 'Tiket tindak lanjut tidak ditemukan',
      });
    }

    if (statusAudit) {
      await recordAuditLog({
        req,
        actorUsername: statusAudit.actorUsername,
        actorRole: statusAudit.actorRole,
        action: statusAudit.action,
        targetType: statusAudit.targetType,
        targetId: statusAudit.targetId,
        details: statusAudit.details,
      }).catch(() => {});
    }

    await sseHub.broadcast({
      fuSellerUpdatedAt: updatedAtMs,
      lastRecordId: updatedStatusPayload.recordId,
      lastAction: nextIsDone ? 'FU_TICKET_CLOSED' : 'FU_TICKET_REOPENED',
    });

    return res.json({
      success: true,
      message: nextIsDone
        ? 'Tiket berhasil ditutup dan kolom balasan kini terkunci'
        : 'Status tiket berhasil diperbarui',
      data: {
        ...updatedStatusPayload,
        changedBy: actor.username,
        changedByRole: actor.role,
        changedAt: changedAtIso,
      },
    });
  } catch (err) {
    console.error('Error updateFuTicketStatus:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function closeFuTicket(req, res) {
  req.body = {
    ...(req.body || {}),
    status: req.body?.status === 'ticket_closed' ? 'ticket_closed' : 'done_feedback',
  };
  return updateFuTicketStatus(req, res);
}

export async function getFuMessages(req, res) {
  try {
    const recordId = req.params.id || req.params.recordId;
    const ticketIdFilter = req.params.ticketId || req.query.ticketId || '';

    const sql = ticketIdFilter
      ? 'SELECT * FROM inbound_followup_submissions WHERE fu_header_id = ? AND id = ? ORDER BY waktu ASC'
      : 'SELECT * FROM inbound_followup_submissions WHERE fu_header_id = ? ORDER BY waktu ASC, id ASC';
    const params = ticketIdFilter ? [recordId, ticketIdFilter] : [recordId];
    const rows = await query(sql, params);

    const byTicketMap = {};
    rows.forEach((s, idx) => {
      const formatted = formatSubmissionRow(s, recordId, idx);
      const msgMap = {};
      for (const m of formatted.messages) {
        msgMap[m.messageId] = m;
      }
      byTicketMap[formatted.ticketId] = msgMap;
    });

    if (ticketIdFilter) {
      return res.json({ success: true, data: byTicketMap[ticketIdFilter] || {} });
    }
    res.json({ success: true, data: byTicketMap });
  } catch (err) {
    console.error('Error getFuMessages:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function saveFuMessage(req, res) {
  try {
    const recordId = String(req.params.id || req.body?.recordId || '').trim();
    const msgBody = req.body || {};
    const ticketId = String(req.params.ticketId || msgBody.ticketId || '').trim();
    const msgId = String(req.params.msgId || msgBody.messageId || msgBody.id || `MSG-${Date.now()}`).trim();

    if (!recordId || !ticketId) {
      return res.status(400).json({ success: false, message: 'recordId dan ticketId wajib diisi' });
    }

    const msgText = String(msgBody.messageText ?? msgBody.text ?? msgBody.message ?? msgBody.catatan ?? '');
    const photos = parseJsonArraySafe(msgBody.photos);
    const createdAtMs = Number(msgBody.createdAtMs) || Date.now();
    // Paksa isSystemEvent = false pada payload klien agar tidak dapat dipakai membypass penguncian tiket
    const normalizedMsg = {
      id: msgId,
      messageId: msgId,
      ticketId,
      recordId,
      senderName: String(req.authUser?.username || msgBody.senderName || msgBody.pengirim || 'Petugas'),
      senderUsername: String(req.authUser?.username || msgBody.senderUsername || ''),
      senderRole: String(req.authUser?.role || msgBody.senderRole || 'QC Inbound'),
      text: msgText,
      messageText: msgText,
      hasPhotos: Boolean(msgBody.hasPhotos || photos.length > 0),
      photoCount: photos.length || Number(msgBody.photoCount) || 0,
      photos,
      createdAt: String(msgBody.createdAt || msgBody.waktu || new Date(createdAtMs).toISOString()),
      createdAtMs,
      isSystemEvent: false,
      eventType: String(msgBody.eventType || '')
    };

    let lockedRejection = null;

    await withTransaction(async (conn) => {
      const [hdrRows] = await conn.execute(
        'SELECT * FROM inbound_followups WHERE id = ? OR inbound_id = ? LIMIT 1 FOR UPDATE',
        [recordId, recordId]
      );
      const [subCheckRows] = await conn.execute(
        'SELECT * FROM inbound_followup_submissions WHERE id = ? AND fu_header_id = ? LIMIT 1 FOR UPDATE',
        [ticketId, recordId]
      );

      const lockCheck = evaluateReplyAllowance({
        submission: subCheckRows[0] || null,
        followupHeader: hdrRows[0] || null,
        ticketId,
      });

      if (!lockCheck.allowed) {
        lockedRejection = lockCheck;
        return;
      }

      await ensureFollowupHeaderExists(conn, recordId, msgBody);

      const subRows = subCheckRows;

      let existingMsgs = [];
      if (subRows.length === 0) {
        await conn.execute(
          `INSERT INTO inbound_followup_submissions (
            id, fu_header_id, ticket_code, waktu, pengirim, created_by_role, kolom, catatan, is_done, has_foto, foto_count, messages_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
          [
            ticketId,
            recordId,
            '#TKT-001',
            formatDateTimeSql(normalizedMsg.createdAt) || formatDateTimeSql(new Date()),
            normalizedMsg.senderName,
            normalizedMsg.senderRole,
            'LAINNYA',
            msgText || '-',
            normalizedMsg.hasPhotos ? 1 : 0,
            normalizedMsg.photoCount,
            JSON.stringify([normalizedMsg])
          ]
        );
      } else {
        const s = subRows[0];
        existingMsgs = normalizeMessages(s.messages_json, ticketId, recordId);
        const existingIdx = existingMsgs.findIndex(m => m.messageId === msgId);
        if (existingIdx >= 0) {
          const prev = existingMsgs[existingIdx];
          if ((!normalizedMsg.photos || normalizedMsg.photos.length === 0) && Array.isArray(prev.photos) && prev.photos.length > 0) {
            normalizedMsg.photos = prev.photos;
            normalizedMsg.photoCount = prev.photos.length;
            normalizedMsg.hasPhotos = true;
          }
          existingMsgs[existingIdx] = normalizedMsg;
        } else {
          existingMsgs.push(normalizedMsg);
        }
        existingMsgs.sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));

        await conn.execute(
          `UPDATE inbound_followup_submissions
           SET messages_json = ?,
               has_foto = GREATEST(has_foto, ?)
           WHERE id = ? AND fu_header_id = ?`,
          [JSON.stringify(existingMsgs), normalizedMsg.hasPhotos ? 1 : 0, ticketId, recordId]
        );
      }

      await conn.execute(
        'UPDATE inbound_followups SET updated_at_ms = ? WHERE id = ?',
        [Date.now(), recordId]
      );
    });

    if (lockedRejection) {
      await recordAuditLog({
        req,
        actorUsername: req.authUser?.username || normalizedMsg.senderName,
        actorRole: req.authUser?.role || normalizedMsg.senderRole,
        action: 'ticket.reply_rejected_closed',
        targetType: 'followup_ticket',
        targetId: ticketId,
        details: {
          recordId,
          status: lockedRejection.state.status,
          closedAt: lockedRejection.state.closedAt,
        },
      }).catch(() => {});

      return res.status(lockedRejection.httpStatus).json(lockedRejection.payload);
    }

    await sseHub.broadcast({
      fuSellerUpdatedAt: Date.now(),
      lastRecordId: recordId,
      lastAction: 'FU_MESSAGE_SAVE'
    });

    res.json({ success: true, message: 'Pesan chat FU berhasil disimpan', id: msgId, messageId: msgId, data: normalizedMsg });
  } catch (err) {
    console.error('Error saveFuMessage:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function postTicketMessage(req, res) {
  try {
    const ticketId = String(req.params.ticketId || '').trim();
    if (!ticketId) {
      return res.status(400).json({
        success: false,
        code: 'TICKET_ID_REQUIRED',
        message: 'ID tiket wajib diisi'
      });
    }

    const subRows = await query(
      'SELECT id, fu_header_id FROM inbound_followup_submissions WHERE id = ? OR ticket_code = ? LIMIT 1',
      [ticketId, ticketId]
    );
    if (subRows.length === 0) {
      return res.status(404).json({
        success: false,
        code: 'TICKET_NOT_FOUND',
        message: 'Tiket tindak lanjut tidak ditemukan'
      });
    }

    req.params.id = subRows[0].fu_header_id;
    req.params.ticketId = subRows[0].id;
    return saveFuMessage(req, res);
  } catch (err) {
    console.error('Error postTicketMessage:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function getFuPhotos(req, res) {
  try {
    const recordId = req.params.id || req.params.recordId;
    const rows = await query(
      'SELECT id, fotos, messages_json FROM inbound_followup_submissions WHERE fu_header_id = ? ORDER BY waktu ASC, id ASC',
      [recordId]
    );
    const photosMap = {};
    for (const s of rows) {
      const subFotos = parseJsonArraySafe(s.fotos);
      if (subFotos.length > 0) {
        photosMap[s.id] = subFotos;
      }
      const msgs = normalizeMessages(s.messages_json, s.id, recordId);
      for (const m of msgs) {
        if (Array.isArray(m.photos) && m.photos.length > 0) {
          if (!photosMap.msgPhotos) photosMap.msgPhotos = {};
          if (!photosMap.msgPhotos[s.id]) photosMap.msgPhotos[s.id] = {};
          photosMap.msgPhotos[s.id][m.messageId] = m.photos;
        }
      }
    }
    res.json({ success: true, data: photosMap });
  } catch (err) {
    console.error('Error getFuPhotos:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}

export async function saveFuPhotos(req, res) {
  try {
    const recordId = String(req.params.id || req.body?.recordId || '').trim();
    const payload = req.body || {};
    if (!recordId) {
      return res.status(400).json({ success: false, message: 'recordId wajib diisi' });
    }

    let lockedRejection = null;

    await withTransaction(async (conn) => {
      const [hdrRows] = await conn.execute(
        'SELECT * FROM inbound_followups WHERE id = ? OR inbound_id = ? LIMIT 1 FOR UPDATE',
        [recordId, recordId]
      );
      const followupHeader = hdrRows[0] || null;
      const headerLock = evaluateReplyAllowance({ submission: null, followupHeader });
      if (!headerLock.allowed) {
        lockedRejection = headerLock;
        return;
      }

      for (const [key, val] of Object.entries(payload)) {
        if (key === 'msgPhotos' && val && typeof val === 'object') {
          for (const [tktId, msgMap] of Object.entries(val)) {
            if (!msgMap || typeof msgMap !== 'object') continue;
            const [subRows] = await conn.execute(
              'SELECT * FROM inbound_followup_submissions WHERE id = ? AND fu_header_id = ? LIMIT 1 FOR UPDATE',
              [tktId, recordId]
            );
            if (subRows.length === 0) continue;
            const subLock = evaluateReplyAllowance({
              submission: subRows[0],
              followupHeader,
              ticketId: tktId,
            });
            if (!subLock.allowed) {
              lockedRejection = subLock;
              return;
            }
            const msgs = normalizeMessages(subRows[0].messages_json, tktId, recordId);
            let changed = false;
            for (const m of msgs) {
              if (Array.isArray(msgMap[m.messageId]) && msgMap[m.messageId].length > 0) {
                m.photos = msgMap[m.messageId];
                m.photoCount = m.photos.length;
                m.hasPhotos = true;
                changed = true;
              }
            }
            if (changed) {
              await conn.execute(
                'UPDATE inbound_followup_submissions SET messages_json = ?, has_foto = 1 WHERE id = ? AND fu_header_id = ?',
                [JSON.stringify(msgs), tktId, recordId]
              );
            }
          }
        } else if (Array.isArray(val)) {
          const [subRows] = await conn.execute(
            'SELECT * FROM inbound_followup_submissions WHERE id = ? AND fu_header_id = ? LIMIT 1 FOR UPDATE',
            [key, recordId]
          );
          if (subRows.length > 0) {
            const subLock = evaluateReplyAllowance({
              submission: subRows[0],
              followupHeader,
              ticketId: key,
            });
            if (!subLock.allowed) {
              lockedRejection = subLock;
              return;
            }
          }
          await conn.execute(
            'UPDATE inbound_followup_submissions SET fotos = ?, has_foto = ?, foto_count = ? WHERE id = ? AND fu_header_id = ?',
            [val.length > 0 ? JSON.stringify(val) : null, val.length > 0 ? 1 : 0, val.length, key, recordId]
          );
        }
      }
      await conn.execute('UPDATE inbound_followups SET updated_at_ms = ? WHERE id = ?', [Date.now(), recordId]);
    });

    if (lockedRejection) {
      return res.status(lockedRejection.httpStatus).json(lockedRejection.payload);
    }

    await sseHub.broadcast({
      fuSellerUpdatedAt: Date.now(),
      lastRecordId: recordId,
      lastAction: 'FU_PHOTOS_SAVE'
    });

    res.json({ success: true, message: 'Foto FU berhasil disimpan', id: recordId });
  } catch (err) {
    console.error('Error saveFuPhotos:', err);
    res.status(500).json({ success: false, message: err.message });
  }
}
