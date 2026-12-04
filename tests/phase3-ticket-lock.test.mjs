import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import pool from '../server/config/database.js';
import { resolveRequiredPermissions } from '../server/middleware/rbacMiddleware.js';
import {
  buildTicketStatusAuditPayload,
  collectTicketAttachments,
  evaluateCloseTicketPermission,
  evaluateReplyAllowance,
  formatTicketStatusPayload,
  resolveCanonicalTicketState,
  resolveTicketActor,
} from '../server/services/ticketLockService.js';

after(async () => {
  await pool.end().catch(() => {});
});

test('Status kanonis dan waktu penutupan tiket terpetakan akurat untuk aktif dan tertutup', () => {
  const activeState = resolveCanonicalTicketState({
    submission: { id: 'tkt-1', is_done: 0 },
    followupHeader: { status_fu_seller: 'Waiting Feedback' },
  });
  assert.equal(activeState.status, 'follow_up');
  assert.equal(activeState.isLocked, false);
  assert.equal(activeState.canReply, true);
  assert.equal(activeState.closedAt, null);

  const donePayload = formatTicketStatusPayload({
    submission: {
      id: 'tkt-2',
      fu_header_id: 'IN-200',
      ticket_code: 'FU-20261129-002',
      is_done: 1,
      waktu_done_feedback: '2026-11-29 12:20:00',
      petugas_done_feedback: 'Rina Kusuma',
      closed_by_role: 'Admin Inbound',
      catatan_done_feedback: 'Revisi serial sesuai',
    },
    followupHeader: { inbound_id: 'IN-200', status_fu_seller: 'Done Feedback' },
  });

  assert.equal(donePayload.status, 'done_feedback');
  assert.equal(donePayload.isLocked, true);
  assert.equal(donePayload.canReply, false);
  assert.equal(donePayload.closedAt, '2026-11-29 12:20:00');
  assert.equal(donePayload.closedByName, 'Rina Kusuma');
  assert.equal(donePayload.closedNote, 'Revisi serial sesuai');

  const closedHeaderState = resolveCanonicalTicketState({
    submission: { id: 'tkt-3', is_done: 0 },
    followupHeader: { status_fu_seller: 'Ticket Closed', waktu_done_feedback: '2026-11-30 15:10:00' },
  });
  assert.equal(closedHeaderState.status, 'ticket_closed');
  assert.equal(closedHeaderState.isLocked, true);
  assert.equal(closedHeaderState.closedAt, '2026-11-30 15:10:00');
});

test('evaluateReplyAllowance menolak pengiriman pesan pada tiket tertutup dengan HTTP 423 dan pesan spesifik', () => {
  const rejected = evaluateReplyAllowance({
    submission: {
      id: 'tkt-closed',
      ticket_code: 'FU-20261129-003',
      is_done: 1,
      waktu_done_feedback: '2026-11-29 12:20:00',
      petugas_done_feedback: 'Rina Kusuma',
    },
    followupHeader: { status_fu_seller: 'Done Feedback' },
  });

  assert.equal(rejected.allowed, false);
  assert.equal(rejected.httpStatus, 423);
  assert.equal(rejected.payload.code, 'TICKET_CLOSED');
  assert.equal(rejected.payload.locked, true);
  assert.equal(rejected.payload.ticketNumber, 'FU-20261129-003');
  assert.ok(rejected.payload.message.includes('FU-20261129-003'));
  assert.ok(rejected.payload.message.includes('sudah ditutup'));
  assert.ok(rejected.payload.message.includes('Done Feedback'));
  assert.ok(rejected.payload.message.includes('Rina Kusuma'));

  const allowed = evaluateReplyAllowance({
    submission: { id: 'tkt-open', ticket_code: 'FU-20261129-001', is_done: 0 },
    followupHeader: { status_fu_seller: 'Waiting Feedback' },
  });
  assert.equal(allowed.allowed, true);
  assert.equal(allowed.httpStatus, 200);
});

test('Lampiran lama dan riwayat tiket tetap terbaca termasuk media_objects bertautan sementara', () => {
  const attachments = collectTicketAttachments({
    ticketId: 'tkt-closed',
    ticketPhotos: ['data:image/jpeg;base64,/9j/4AAQ'],
    messages: [
      {
        id: 'msg-1',
        photos: [{ fileName: 'BA-Kerusakan.pdf', mimeType: 'application/pdf', sizeBytes: 12000 }],
      },
    ],
    mediaObjectRows: [
      {
        id: 77,
        slot: 'lampiran_revisi',
        storage_key: 'inbound/followup_attachment/tkt-closed/revisi.pdf',
        mime: 'application/pdf',
        bytes: 45200,
      },
    ],
  });

  assert.equal(attachments.length, 3);
  assert.ok(attachments.every((a) => a.readableWhenClosed === true));
  const mediaAtt = attachments.find((a) => a.source === 'media_objects');
  assert.ok(mediaAtt);
  assert.ok(mediaAtt.previewUrl.includes('/api/media/object'));
  assert.ok(mediaAtt.downloadUrl.includes('disposition=attachment'));
});

test('Otorisasi perubahan status penutupan tiket hanya mengizinkan peran berizin can_close_fu_ticket', () => {
  const unauthStrict = evaluateCloseTicketPermission({
    authUser: null,
    roleRow: null,
    strictRbac: true,
  });
  assert.equal(unauthStrict.allowed, false);
  assert.equal(unauthStrict.httpStatus, 401);

  const qcDenied = evaluateCloseTicketPermission({
    authUser: { username: 'budi_qc', role: 'QC Inbound' },
    roleRow: { role_name: 'QC Inbound', can_create_fu_ticket: 1, can_close_fu_ticket: 0 },
    strictRbac: true,
  });
  assert.equal(qcDenied.allowed, false);
  assert.equal(qcDenied.httpStatus, 403);
  assert.equal(qcDenied.code, 'TICKET_CLOSE_FORBIDDEN');

  const adminAllowed = evaluateCloseTicketPermission({
    authUser: { username: 'rina_admin', role: 'Admin Inbound' },
    roleRow: { role_name: 'Admin Inbound', can_close_fu_ticket: 1 },
    strictRbac: true,
  });
  assert.equal(adminAllowed.allowed, true);

  const superuserAllowed = evaluateCloseTicketPermission({
    authUser: { username: 'root', role: 'Superuser' },
    roleRow: null,
    strictRbac: true,
  });
  assert.equal(superuserAllowed.allowed, true);

  const closeRoutePerms = resolveRequiredPermissions('POST', '/tickets/tkt-1/close');
  assert.deepEqual(closeRoutePerms, ['can_close_fu_ticket']);

  const fuClosePerms = resolveRequiredPermissions('PATCH', '/followups/IN-1/tickets/tkt-1/status');
  assert.deepEqual(fuClosePerms, ['can_close_fu_ticket']);

  const historyPerms = resolveRequiredPermissions('GET', '/tickets/tkt-1/history');
  assert.ok(historyPerms.includes('can_view_feedback_inbound'));
});

test('Audit perubahan status tiket memprioritaskan aktor sesi server dan mencatat waktu penutupan', () => {
  const actor = resolveTicketActor(
    { authUser: { username: 'rina_admin', role: 'Admin Inbound' } },
    { closedBy: 'spoofed_user', closedByRole: 'Superuser' }
  );
  assert.equal(actor.username, 'rina_admin');
  assert.equal(actor.role, 'Admin Inbound');
  assert.equal(actor.source, 'session');

  const audit = buildTicketStatusAuditPayload({
    ticketId: 'tkt-101',
    ticketNumber: 'FU-20261129-001',
    recordId: 'IN-101',
    previousStatus: 'follow_up',
    nextStatus: 'done_feedback',
    actor,
    changedAt: '2026-11-29T12:45:00.000Z',
    closedAt: '2026-11-29T12:45:00.000Z',
    closedNote: 'Selesai diverifikasi QC',
  });

  assert.equal(audit.action, 'ticket.closed');
  assert.equal(audit.targetType, 'followup_ticket');
  assert.equal(audit.targetId, 'tkt-101');
  assert.equal(audit.actorUsername, 'rina_admin');
  assert.equal(audit.details.previousStatus, 'follow_up');
  assert.equal(audit.details.nextStatus, 'done_feedback');
  assert.equal(audit.details.changedAt, '2026-11-29T12:45:00.000Z');
  assert.equal(audit.details.closedAt, '2026-11-29T12:45:00.000Z');
});
