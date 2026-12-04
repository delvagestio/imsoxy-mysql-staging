import { query } from '../config/database.js';
import { buildTemporaryDocumentLinks } from './documentPreviewService.js';

export const TICKET_LOCKED_MESSAGE = 'Tiket sudah ditutup — balasan tidak dapat dikirim.';
export const CLOSE_TICKET_PERMISSION_COLUMNS = ['can_close_fu_ticket', 'permission_close_ticket'];

export function getTicketStatusLabel(status) {
  if (status === 'ticket_closed') return 'Ticket Closed';
  if (status === 'done_feedback') return 'Done Feedback';
  if (status === 'follow_up') return 'Follow Up';
  return 'Open';
}

export function buildClosedTicketRejectionMessage({ ticketNumber = '', state }) {
  const statusLabel = getTicketStatusLabel(state?.status);
  const ticketRef = ticketNumber ? `Tiket ${ticketNumber}` : 'Tiket';
  const contextParts = [statusLabel];
  if (state?.closedAt) {
    contextParts.push(`pada ${state.closedAt}`);
  }
  if (state?.closedByName) {
    contextParts.push(`oleh ${state.closedByName}`);
  }
  return `${ticketRef} sudah ditutup (${contextParts.join(' ')}) — balasan tidak dapat dikirim.`;
}

export function normalizeClosedTimestamp(raw) {
  if (!raw) return null;
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return raw.toISOString();
  }
  const str = String(raw).trim();
  if (!str) return null;
  return str;
}

export function isHeaderStatusClosed(rawHeaderStatus) {
  const normalized = String(rawHeaderStatus || '').trim().toUpperCase();
  if (!normalized) return false;
  return (
    normalized === 'DONE' ||
    normalized === 'DONE FEEDBACK' ||
    normalized === 'DONE_FEEDBACK' ||
    normalized === 'TICKET CLOSED' ||
    normalized === 'TICKET_CLOSED' ||
    normalized === 'CLOSED' ||
    normalized === 'SELESAI' ||
    normalized.includes('DONE FEEDBACK') ||
    normalized.includes('TICKET CLOSED')
  );
}

export function resolveCanonicalTicketState({ submission = null, followupHeader = null } = {}) {
  const headerStatus = String(followupHeader?.status_fu_seller || '').trim().toUpperCase();
  const isDone = Boolean(submission?.is_done) || isHeaderStatusClosed(headerStatus);

  let status = 'follow_up';
  if (isDone) {
    status = headerStatus.includes('CLOSED') ? 'ticket_closed' : 'done_feedback';
  } else if (
    headerStatus &&
    !headerStatus.includes('WAITING') &&
    !headerStatus.includes('FOLLOW') &&
    !headerStatus.includes('PENDING')
  ) {
    status = 'open';
  }

  const isLocked = status === 'done_feedback' || status === 'ticket_closed';
  const closedAt = isLocked
    ? normalizeClosedTimestamp(
        submission?.waktu_done_feedback || followupHeader?.waktu_done_feedback || null
      )
    : null;
  const closedByName = isLocked
    ? String(
        submission?.petugas_done_feedback || followupHeader?.petugas_done_feedback || ''
      ).trim() || null
    : null;
  const closedByRole = isLocked
    ? String(submission?.closed_by_role || '').trim() || null
    : null;
  const rawClosedNote = isLocked
    ? String(
        submission?.catatan_done_feedback || followupHeader?.catatan_done_feedback || ''
      ).trim()
    : '';
  const closedNote = rawClosedNote && rawClosedNote !== '-' ? rawClosedNote : null;

  return {
    status,
    isLocked,
    canReply: !isLocked,
    closedAt,
    closedBy: closedByName,
    closedByName,
    closedByRole,
    closedNote,
    lockMessage: isLocked ? TICKET_LOCKED_MESSAGE : null,
  };
}

export function formatTicketStatusPayload({ submission, followupHeader = null }) {
  const state = resolveCanonicalTicketState({ submission, followupHeader });
  const recordId = String(followupHeader?.inbound_id || submission?.fu_header_id || '');
  const ticketId = String(submission?.id || '');
  const ticketNumber = String(submission?.ticket_code || ticketId);

  return {
    ticketId,
    ticketNumber,
    recordId,
    inboundId: recordId,
    ...state,
  };
}

export function evaluateReplyAllowance({ submission = null, followupHeader = null, ticketId = '' } = {}) {
  const state = resolveCanonicalTicketState({ submission, followupHeader });
  const resolvedTicketId = String(submission?.id || ticketId || '');
  const ticketNumber = String(submission?.ticket_code || resolvedTicketId || '');
  if (state.isLocked) {
    const specificMessage = buildClosedTicketRejectionMessage({ ticketNumber, state });
    return {
      allowed: false,
      httpStatus: 423,
      state,
      payload: {
        success: false,
        locked: true,
        code: 'TICKET_CLOSED',
        ticketId: resolvedTicketId || null,
        ticketNumber: ticketNumber || null,
        status: state.status,
        statusLabel: getTicketStatusLabel(state.status),
        closedAt: state.closedAt,
        closedByName: state.closedByName,
        closedByRole: state.closedByRole,
        reason: TICKET_LOCKED_MESSAGE,
        message: specificMessage,
      },
    };
  }
  return {
    allowed: true,
    httpStatus: 200,
    state,
    payload: null,
  };
}

export function collectTicketAttachments({
  ticketId,
  ticketPhotos = [],
  messages = [],
  mediaObjectRows = [],
  ttlSeconds = 300,
}) {
  const attachments = [];
  const seenKeys = new Set();

  for (const row of mediaObjectRows || []) {
    if (!row?.storage_key) continue;
    const dedupeKey = `media:${row.id || row.storage_key}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const ext = String(row.mime || '').includes('pdf')
      ? 'pdf'
      : String(row.mime || '').includes('png')
        ? 'png'
        : 'jpg';
    const fileName = row.file_name || `${row.slot || 'lampiran'}-${ticketId}.${ext}`;
    const links = buildTemporaryDocumentLinks({
      storageKey: row.storage_key,
      fileName,
      ttlSeconds,
    });

    attachments.push({
      id: `media-${row.id}`,
      mediaObjectId: String(row.id),
      source: 'media_objects',
      ticketId: String(ticketId || ''),
      messageId: null,
      fileName,
      mimeType: row.mime || 'application/octet-stream',
      sizeBytes: Number(row.bytes) || 0,
      previewUrl: links.previewUrl,
      downloadUrl: links.downloadUrl,
      expiresAt: links.expiresAt,
      readableWhenClosed: true,
    });
  }

  const pushLegacyAttachment = (rawItem, idx, messageId = null) => {
    if (!rawItem) return;
    const url = typeof rawItem === 'string' ? rawItem : rawItem.url || rawItem.previewUrl || '';
    const fileName =
      typeof rawItem === 'object' && rawItem.fileName
        ? String(rawItem.fileName)
        : `lampiran-${ticketId}-${messageId ? `${messageId}-` : ''}${idx + 1}.jpg`;
    const mimeType =
      typeof rawItem === 'object' && rawItem.mimeType
        ? String(rawItem.mimeType)
        : url.startsWith('data:application/pdf')
          ? 'application/pdf'
          : url.startsWith('data:image/png')
            ? 'image/png'
            : 'image/jpeg';

    const dedupeKey = `legacy:${messageId || 'ticket'}:${fileName}:${url.slice(0, 64)}`;
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);

    attachments.push({
      id: `att-${ticketId}-${messageId || 'tkt'}-${idx + 1}`,
      mediaObjectId: typeof rawItem === 'object' && rawItem.mediaObjectId ? String(rawItem.mediaObjectId) : null,
      source: messageId ? 'message_attachment' : 'ticket_attachment',
      ticketId: String(ticketId || ''),
      messageId,
      fileName,
      mimeType,
      sizeBytes: typeof rawItem === 'object' ? Number(rawItem.sizeBytes) || 0 : 0,
      previewUrl: url || null,
      downloadUrl: url || null,
      expiresAt: null,
      readableWhenClosed: true,
    });
  };

  (ticketPhotos || []).forEach((item, idx) => pushLegacyAttachment(item, idx, null));
  for (const msg of messages || []) {
    const list = Array.isArray(msg?.photos) ? msg.photos : [];
    list.forEach((item, idx) => pushLegacyAttachment(item, idx, msg.id || msg.messageId || null));
  }

  return attachments;
}

export function evaluateCloseTicketPermission({
  authUser = null,
  roleRow = null,
  strictRbac = process.env.STRICT_RBAC === 'true',
} = {}) {
  if (!authUser) {
    if (strictRbac) {
      return {
        allowed: false,
        httpStatus: 401,
        code: 'AUTHENTICATION_REQUIRED',
        message: 'Autentikasi diperlukan untuk mengubah status penutupan tiket.',
        requiredPermissions: ['can_close_fu_ticket'],
      };
    }
    return { allowed: true, httpStatus: 200 };
  }

  const roleName = String(authUser.role || '').trim();
  if (roleName.toLowerCase() === 'superuser') {
    return { allowed: true, httpStatus: 200 };
  }

  if (!roleRow) {
    return {
      allowed: false,
      httpStatus: 403,
      code: 'TICKET_CLOSE_FORBIDDEN',
      message: `Akses ditolak: peran "${roleName || 'tidak dikenal'}" tidak ditemukan untuk verifikasi izin penutupan tiket.`,
      requiredPermissions: ['can_close_fu_ticket'],
    };
  }

  const hasPermission = CLOSE_TICKET_PERMISSION_COLUMNS.some((col) => Boolean(roleRow[col]));
  if (!hasPermission) {
    return {
      allowed: false,
      httpStatus: 403,
      code: 'TICKET_CLOSE_FORBIDDEN',
      message: `Akses ditolak: peran "${roleName}" tidak memiliki izin untuk mengubah status penutupan tiket.`,
      requiredPermissions: ['can_close_fu_ticket'],
    };
  }

  return { allowed: true, httpStatus: 200 };
}

export async function verifyRequestCanChangeTicketStatus(req) {
  if (!req?.authUser) {
    return evaluateCloseTicketPermission({
      authUser: null,
      roleRow: null,
      strictRbac: process.env.STRICT_RBAC === 'true',
    });
  }

  const roleName = String(req.authUser.role || '').trim();
  if (roleName.toLowerCase() === 'superuser') {
    return { allowed: true, httpStatus: 200 };
  }

  const rows = await query('SELECT * FROM roles WHERE role_name = ? LIMIT 1', [roleName]).catch(
    () => []
  );
  return evaluateCloseTicketPermission({
    authUser: req.authUser,
    roleRow: rows[0] || null,
    strictRbac: process.env.STRICT_RBAC === 'true',
  });
}

export function resolveTicketActor(req, fallbackBody = {}) {
  const sessionUsername = String(req?.authUser?.username || '').trim();
  const sessionRole = String(req?.authUser?.role || '').trim();

  if (sessionUsername) {
    return {
      username: sessionUsername,
      name: sessionUsername,
      role: sessionRole || 'Admin Inbound',
      source: 'session',
    };
  }

  const fallbackName = String(
    fallbackBody?.closedByName ||
      fallbackBody?.closedBy ||
      fallbackBody?.petugasDoneFeedback ||
      fallbackBody?.petugasDone ||
      'system'
  ).trim();
  const fallbackRole = String(
    fallbackBody?.closedByRole || fallbackBody?.senderRole || 'Admin Inbound'
  ).trim();

  return {
    username: fallbackName || 'system',
    name: fallbackName || 'system',
    role: fallbackRole || 'Admin Inbound',
    source: 'fallback',
  };
}

export function buildTicketStatusAuditPayload({
  ticketId,
  ticketNumber,
  recordId,
  previousStatus,
  nextStatus,
  actor,
  changedAt = new Date().toISOString(),
  closedAt = null,
  closedNote = null,
}) {
  const isClosing = nextStatus === 'done_feedback' || nextStatus === 'ticket_closed';
  const wasClosed = previousStatus === 'done_feedback' || previousStatus === 'ticket_closed';

  let action = 'ticket.status_changed';
  if (isClosing && !wasClosed) {
    action = 'ticket.closed';
  } else if (!isClosing && wasClosed) {
    action = 'ticket.reopened';
  }

  return {
    action,
    targetType: 'followup_ticket',
    targetId: String(ticketId || ''),
    actorUsername: actor?.username || 'system',
    actorRole: actor?.role || null,
    details: {
      ticketId: String(ticketId || ''),
      ticketNumber: String(ticketNumber || ticketId || ''),
      recordId: String(recordId || ''),
      previousStatus: previousStatus || null,
      nextStatus,
      actorUsername: actor?.username || 'system',
      actorRole: actor?.role || null,
      changedAt,
      closedAt: isClosing ? closedAt || changedAt : null,
      closedNote: closedNote || null,
    },
  };
}
