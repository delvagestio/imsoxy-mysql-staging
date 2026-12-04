import { query } from '../config/database.js';
import { recordAuditLog } from '../services/auditLogger.js';
import {
  collectTicketAttachments,
  resolveCanonicalTicketState,
} from '../services/ticketLockService.js';

export const DISCUSSION_ROOM_PERMISSION_COLUMNS = [
  'can_view_feedback_inbound',
  'can_reply_feedback_chat',
  'can_action_fu_seller',
  'can_create_fu_ticket',
  'can_close_fu_ticket',
];

export async function resolveCanOpenDiscussionForRequest(req) {
  if (!req?.authUser) {
    return process.env.STRICT_RBAC !== 'true';
  }
  const roleName = String(req.authUser.role || '').trim();
  if (!roleName) return false;
  if (roleName.toLowerCase() === 'superuser') return true;

  const rows = await query('SELECT * FROM roles WHERE role_name = ? LIMIT 1', [roleName]).catch(
    () => []
  );
  const roleRow = rows[0];
  if (!roleRow) return false;
  return DISCUSSION_ROOM_PERMISSION_COLUMNS.some((col) => Boolean(roleRow[col]));
}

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
      return [];
    }
  }
  return [];
}

function extractTimeWib(rawTimestamp) {
  const str = String(rawTimestamp || '').trim();
  if (!str) return '';
  const timeMatch = str.match(/(\d{2}:\d{2})/);
  return timeMatch ? timeMatch[1] : str.slice(0, 5);
}

function extractDateIso(rawDate) {
  if (!rawDate) return '';
  if (rawDate instanceof Date && !Number.isNaN(rawDate.getTime())) {
    return rawDate.toISOString().slice(0, 10);
  }
  const str = String(rawDate).trim();
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : str;
}

export function normalizeQueueTicketStatus(submission, followupHeader) {
  if (!submission) return null;
  return resolveCanonicalTicketState({ submission, followupHeader }).status;
}

export function isTicketStatusLocked(status) {
  return status === 'done_feedback' || status === 'ticket_closed';
}

export function normalizeQueueGateStatus(gateRow, ticket) {
  if (ticket?.status === 'follow_up') {
    return 'follow_up';
  }
  const raw = String(gateRow?.status || '').toLowerCase();
  if (
    raw.includes('selesai') ||
    raw.includes('keluar') ||
    raw.includes('done') ||
    raw.includes('out')
  ) {
    return 'selesai';
  }
  if (raw.includes('bongkar') || raw.includes('unloading') || raw.includes('proses')) {
    return 'sedang_bongkar';
  }
  return 'menunggu_bongkar';
}

export function normalizeDiscussionMessages(submission, inboundId) {
  const ticketId = String(submission?.id || '');
  const rawList = parseJsonArraySafe(submission?.messages_json);
  const fotosArr = parseJsonArraySafe(submission?.fotos);

  let normalized = rawList.map((m, idx) => {
    const msgId = String(m.messageId || m.id || `MSG-${idx + 1}`);
    const text = String(m.messageText ?? m.text ?? m.message ?? m.catatan ?? '');
    const photos = parseJsonArraySafe(m.photos);
    return {
      id: msgId,
      ticketId: String(m.ticketId || ticketId),
      senderName: String(m.senderName || m.pengirim || 'Petugas'),
      senderUsername: String(m.senderUsername || ''),
      senderRole: String(m.senderRole || 'QC Inbound'),
      message: text,
      text,
      hasPhotos: Boolean(m.hasPhotos || photos.length > 0),
      photoCount: photos.length || Number(m.photoCount) || 0,
      photos,
      createdAt: String(m.createdAt || m.waktu || ''),
      createdAtMs: Number(m.createdAtMs) || idx + 1,
      isSystemEvent: Boolean(m.isSystemEvent),
      eventType: String(m.eventType || ''),
    };
  });

  if (normalized.length === 0 && (submission?.waktu || submission?.catatan)) {
    const initText = String(submission.catatan || '-');
    normalized = [
      {
        id: `${ticketId}-INIT`,
        ticketId,
        senderName: String(submission.pengirim || 'Petugas'),
        senderUsername: '',
        senderRole: String(submission.created_by_role || 'QC Inbound'),
        message: initText,
        text: initText,
        hasPhotos: Boolean(submission.has_foto || fotosArr.length > 0),
        photoCount: fotosArr.length || Number(submission.foto_count) || 0,
        photos: fotosArr,
        createdAt: String(submission.waktu || ''),
        createdAtMs: 1,
        isSystemEvent: false,
        eventType: 'CREATE_TICKET',
      },
    ];

    if (submission.is_done && submission.waktu_done_feedback) {
      const doneText =
        submission.catatan_done_feedback && submission.catatan_done_feedback !== '-'
          ? String(submission.catatan_done_feedback)
          : 'Done Feedback / Ticket Closed';
      normalized.push({
        id: `${ticketId}-DONE`,
        ticketId,
        senderName: String(submission.petugas_done_feedback || 'Admin Inbound'),
        senderUsername: '',
        senderRole: String(submission.closed_by_role || 'Admin Inbound'),
        message: doneText,
        text: doneText,
        hasPhotos: false,
        photoCount: 0,
        photos: [],
        createdAt: String(submission.waktu_done_feedback || ''),
        createdAtMs: 2,
        isSystemEvent: true,
        eventType: 'CLOSE_TICKET',
      });
    }
  }

  normalized.sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));
  return normalized.map((m) => ({ ...m, inboundId: String(inboundId || '') }));
}

export function buildQueueTicketSummary(
  submission,
  followupHeader,
  index = 0,
  options = { compactFollowUp: true }
) {
  if (!submission) return null;
  const status = normalizeQueueTicketStatus(submission, followupHeader);
  const ticketNumber =
    String(submission.ticket_code || '').trim() ||
    `FU-${String(index + 1).padStart(3, '0')}`;
  const messages = parseJsonArraySafe(submission.messages_json);
  const lastMsg = messages.length > 0 ? messages[messages.length - 1] : null;
  const rawPreview =
    String(lastMsg?.messageText ?? lastMsg?.text ?? submission.catatan ?? '').trim() ||
    undefined;

  const isFollowUpCompact = Boolean(options?.compactFollowUp) && status === 'follow_up';

  return {
    id: String(submission.id),
    ticketNumber,
    status,
    isLocked: isTicketStatusLocked(status),
    category: isFollowUpCompact ? undefined : submission.kolom || undefined,
    lastMessagePreview: isFollowUpCompact ? undefined : rawPreview,
    messageCount: messages.length || (submission.catatan ? 1 : 0),
    closedAt: submission.waktu_done_feedback || followupHeader?.waktu_done_feedback || null,
    closedByName:
      submission.petugas_done_feedback || followupHeader?.petugas_done_feedback || null,
    updatedAt:
      submission.waktu_done_feedback ||
      submission.waktu ||
      (followupHeader?.updated_at_ms
        ? new Date(Number(followupHeader.updated_at_ms)).toISOString()
        : new Date().toISOString()),
  };
}

export function formatQueueRow({
  gateRow,
  scheduleRow = null,
  followupHeader = null,
  latestSubmission = null,
  submissionIndex = 0,
  compactFollowUp = true,
}) {
  const ticket = buildQueueTicketSummary(latestSubmission, followupHeader, submissionIndex, {
    compactFollowUp,
  });
  const gateStatus = normalizeQueueGateStatus(gateRow, ticket);

  return {
    id: String(gateRow.id),
    nomorAntrian: String(gateRow.no_antrian || gateRow.id),
    scheduleId: String(gateRow.schedule_id || scheduleRow?.id || ''),
    nomorPo: String(scheduleRow?.nomor_po || gateRow.id),
    nomorIn: String(scheduleRow?.nomor_in || gateRow.id),
    namaSupplier: String(gateRow.nama_supplier || scheduleRow?.nama_supplier || '-'),
    noPolisi: String(gateRow.no_polisi || '-'),
    tanggalKedatangan: extractDateIso(gateRow.tanggal || scheduleRow?.tanggal_kedatangan),
    jamMasuk: extractTimeWib(gateRow.waktu_masuk),
    gateStatus,
    ticket,
  };
}

export function buildTicketDiscussionDetail({
  submission,
  followupHeader = null,
  gateRow = null,
  scheduleRow = null,
}) {
  const inboundId = String(followupHeader?.inbound_id || submission.fu_header_id || gateRow?.id || '');
  const status = normalizeQueueTicketStatus(submission, followupHeader);
  const locked = isTicketStatusLocked(status);
  const ticketNumber =
    String(submission.ticket_code || '').trim() || String(submission.id);
  const messages = normalizeDiscussionMessages(submission, inboundId);

  const safeGate = gateRow || {
    id: inboundId,
    no_antrian: inboundId,
    nama_supplier: followupHeader?.nama_supplier || '-',
    no_polisi: followupHeader?.no_polisi || '-',
    tanggal: followupHeader?.tanggal || '',
    waktu_masuk: '',
    status: locked ? 'Selesai' : 'Follow Up',
  };

  const shipment = formatQueueRow({
    gateRow: safeGate,
    scheduleRow,
    followupHeader,
    latestSubmission: submission,
    submissionIndex: 0,
    compactFollowUp: false,
  });

  return {
    id: String(submission.id),
    ticketId: String(submission.id),
    ticketNumber,
    inboundId,
    status,
    isLocked: locked,
    canReply: !locked,
    lockReason: locked ? 'Tiket sudah ditutup — balasan tidak dapat dikirim.' : null,
    category: submission.kolom || '',
    skuKode: submission.sku_kode || '',
    skuDeskripsi: submission.sku_deskripsi || '',
    createdBy: submission.pengirim || '',
    createdByRole: submission.created_by_role || '',
    createdAt: submission.waktu || '',
    closedAt: submission.waktu_done_feedback || followupHeader?.waktu_done_feedback || null,
    closedByName:
      submission.petugas_done_feedback || followupHeader?.petugas_done_feedback || null,
    closedByRole: submission.closed_by_role || null,
    closedNote: submission.catatan_done_feedback || null,
    messageCount: messages.length,
    discussionRoute: `/followups/${encodeURIComponent(inboundId)}?ticket=${encodeURIComponent(
      String(submission.id)
    )}`,
    shipment,
    messages,
  };
}

export async function getQueueTicketList(req, res) {
  try {
    const search = String(req.query?.q || '').trim().toLowerCase();
    const gateStatusFilter = String(req.query?.gateStatus || 'all').trim().toLowerCase();
    const ticketFilter = String(req.query?.ticketFilter || 'all').trim().toLowerCase();
    const tanggalFilter = String(req.query?.tanggal || '').trim();
    const limitParam = Number.parseInt(String(req.query?.limit || ''), 10);
    const offsetParam = Number.parseInt(String(req.query?.offset || '0'), 10);

    const gateRows = await query(
      `SELECT g.*,
              s.id AS sched_id,
              s.nomor_po AS sched_nomor_po,
              s.nomor_in AS sched_nomor_in,
              s.nama_pt_supplier AS sched_nama_supplier,
              s.tanggal_kedatangan AS sched_tanggal_kedatangan
       FROM inbound_gate g
       LEFT JOIN inbound_schedules s ON s.id = g.schedule_id
       ORDER BY g.waktu_masuk DESC, g.id DESC`
    );

    if (gateRows.length === 0) {
      return res.json({
        success: true,
        total: 0,
        summary: { total: 0, followUp: 0, activeOps: 0, closedTickets: 0 },
        data: [],
      });
    }

    const gateIds = gateRows.map((g) => g.id);
    const placeholders = gateIds.map(() => '?').join(',');

    const fuHeaders = await query(
      `SELECT * FROM inbound_followups WHERE inbound_id IN (${placeholders}) OR id IN (${placeholders})`,
      [...gateIds, ...gateIds]
    ).catch(() => []);

    const headerByInboundId = new Map();
    const headerIds = [];
    for (const h of fuHeaders) {
      const key = String(h.inbound_id || h.id);
      headerByInboundId.set(key, h);
      headerIds.push(h.id);
    }

    const subsByHeaderId = new Map();
    if (headerIds.length > 0) {
      const subPlaceholders = headerIds.map(() => '?').join(',');
      const subRows = await query(
        `SELECT * FROM inbound_followup_submissions
         WHERE fu_header_id IN (${subPlaceholders})
         ORDER BY waktu ASC, id ASC`,
        headerIds
      ).catch(() => []);

      for (const s of subRows) {
        if (!subsByHeaderId.has(s.fu_header_id)) {
          subsByHeaderId.set(s.fu_header_id, []);
        }
        subsByHeaderId.get(s.fu_header_id).push(s);
      }
    }

    const allRows = gateRows.map((g) => {
      const fuHeader = headerByInboundId.get(String(g.id)) || null;
      const subs = fuHeader ? subsByHeaderId.get(fuHeader.id) || [] : [];
      let pickedIdx = -1;
      for (let i = subs.length - 1; i >= 0; i--) {
        if (!subs[i].is_done) {
          pickedIdx = i;
          break;
        }
      }
      if (pickedIdx === -1 && subs.length > 0) {
        pickedIdx = subs.length - 1;
      }
      const latestSub = pickedIdx >= 0 ? subs[pickedIdx] : null;

      return formatQueueRow({
        gateRow: g,
        scheduleRow: g.sched_id
          ? {
              id: g.sched_id,
              nomor_po: g.sched_nomor_po,
              nomor_in: g.sched_nomor_in,
              nama_supplier: g.sched_nama_supplier,
              tanggal_kedatangan: g.sched_tanggal_kedatangan,
            }
          : null,
        followupHeader: fuHeader,
        latestSubmission: latestSub,
        submissionIndex: pickedIdx >= 0 ? pickedIdx : 0,
        compactFollowUp: true,
      });
    });

    const summary = {
      total: allRows.length,
      followUp: allRows.filter((r) => r.ticket?.status === 'follow_up').length,
      activeOps: allRows.filter(
        (r) => r.gateStatus === 'menunggu_bongkar' || r.gateStatus === 'sedang_bongkar'
      ).length,
      closedTickets: allRows.filter(
        (r) => r.ticket?.status === 'done_feedback' || r.ticket?.status === 'ticket_closed'
      ).length,
    };

    const filtered = allRows.filter((row) => {
      if (tanggalFilter && row.tanggalKedatangan !== tanggalFilter) {
        return false;
      }
      if (gateStatusFilter !== 'all' && row.gateStatus !== gateStatusFilter) {
        return false;
      }
      if (ticketFilter === 'follow_up' && row.ticket?.status !== 'follow_up') {
        return false;
      }
      if (
        ticketFilter === 'closed' &&
        row.ticket?.status !== 'done_feedback' &&
        row.ticket?.status !== 'ticket_closed'
      ) {
        return false;
      }
      if (ticketFilter === 'no_ticket' && row.ticket !== null) {
        return false;
      }
      if (search) {
        const haystack = [
          row.nomorAntrian,
          row.nomorPo,
          row.nomorIn,
          row.namaSupplier,
          row.noPolisi,
          row.ticket?.ticketNumber || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });

    const safeOffset = Number.isFinite(offsetParam) && offsetParam > 0 ? offsetParam : 0;
    const paged =
      Number.isFinite(limitParam) && limitParam > 0
        ? filtered.slice(safeOffset, safeOffset + limitParam)
        : filtered;

    const canOpenDiscussionRoom = await resolveCanOpenDiscussionForRequest(req);

    return res.json({
      success: true,
      total: filtered.length,
      summary,
      permissions: {
        canViewQueue: true,
        canOpenDiscussionRoom,
      },
      data: paged,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function getQueueTicketDetail(req, res) {
  try {
    const ticketId = String(req.params.ticketId || '').trim();
    if (!ticketId) {
      return res.status(400).json({
        success: false,
        code: 'TICKET_ID_REQUIRED',
        message: 'ID tiket wajib diisi',
      });
    }

    const subRows = await query(
      'SELECT * FROM inbound_followup_submissions WHERE id = ? OR ticket_code = ? LIMIT 1',
      [ticketId, ticketId]
    );
    if (subRows.length === 0) {
      return res.status(404).json({
        success: false,
        code: 'TICKET_NOT_FOUND',
        message: 'Tiket tindak lanjut tidak ditemukan',
      });
    }

    const sub = subRows[0];
    const fuRows = await query(
      'SELECT * FROM inbound_followups WHERE id = ? LIMIT 1',
      [sub.fu_header_id]
    );
    const fuHeader = fuRows[0] || null;
    const inboundId = fuHeader?.inbound_id || sub.fu_header_id;

    const gateRows = await query(
      `SELECT g.*, s.id AS sched_id, s.nomor_po AS sched_nomor_po, s.nomor_in AS sched_nomor_in,
              s.nama_pt_supplier AS sched_nama_supplier, s.tanggal_kedatangan AS sched_tanggal_kedatangan
       FROM inbound_gate g
       LEFT JOIN inbound_schedules s ON s.id = g.schedule_id
       WHERE g.id = ?
       LIMIT 1`,
      [inboundId]
    );
    const gateRow = gateRows[0] || null;
    const mediaRows = await query(
      `SELECT id, ref_type, ref_id, slot, storage_key, mime, bytes
       FROM media_objects
       WHERE ref_type IN ('followup_attachment', 'followup_photo')
         AND ref_id IN (?, ?)
         AND deleted_at IS NULL
       ORDER BY id ASC`,
      [sub.id, inboundId]
    ).catch(() => []);

    const detail = buildTicketDiscussionDetail({
      submission: sub,
      followupHeader: fuHeader,
      gateRow,
      scheduleRow: gateRow?.sched_id
        ? {
            id: gateRow.sched_id,
            nomor_po: gateRow.sched_nomor_po,
            nomor_in: gateRow.sched_nomor_in,
            nama_supplier: gateRow.sched_nama_supplier,
            tanggal_kedatangan: gateRow.sched_tanggal_kedatangan,
          }
        : null,
    });
    const attachments = collectTicketAttachments({
      ticketId: sub.id,
      ticketPhotos: parseJsonArraySafe(sub.fotos),
      messages: detail.messages,
      mediaObjectRows: mediaRows,
    });

    await recordAuditLog({
      req,
      actorUsername: req.authUser?.username || 'system',
      actorRole: req.authUser?.role || null,
      action: 'discussion_room.opened',
      targetType: 'followup_ticket',
      targetId: detail.ticketId,
      details: {
        ticketNumber: detail.ticketNumber,
        inboundId: detail.inboundId,
        status: detail.status,
      },
    }).catch(() => {});

    return res.json({
      success: true,
      data: {
        ...detail,
        historyReadable: true,
        attachmentCount: attachments.length,
        attachments,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}
