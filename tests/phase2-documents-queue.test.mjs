import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import pool from '../server/config/database.js';
import {
  requirePermissionForRoute,
  resolveRequiredPermissions,
} from '../server/middleware/rbacMiddleware.js';
import { verifySignedUrlParams } from '../server/services/objectStorage.js';
import {
  buildClearDownloadFileName,
  buildContentDispositionHeader,
  buildTemporaryDocumentLinks,
  clampDocumentPreviewTtl,
} from '../server/services/documentPreviewService.js';
import {
  buildQueueTicketSummary,
  buildTicketDiscussionDetail,
  formatQueueRow,
} from '../server/controllers/queueController.js';

after(async () => {
  await pool.end().catch(() => {});
});

test('Document preview TTL selalu dibatasi pada rentang aman 30-900 detik', () => {
  assert.equal(clampDocumentPreviewTtl(undefined), 300);
  assert.equal(clampDocumentPreviewTtl('abc'), 300);
  assert.equal(clampDocumentPreviewTtl(5), 30);
  assert.equal(clampDocumentPreviewTtl(99999), 900);
  assert.equal(clampDocumentPreviewTtl(420), 420);
});

test('Tautan sementara dokumen menghasilkan URL preview inline dan download attachment yang valid', () => {
  const links = buildTemporaryDocumentLinks({
    storageKey: 'inbound/inbound_pdf/IN-001/pdfSjDo.pdf',
    fileName: 'SJ-PO-001.pdf',
    ttlSeconds: 180,
  });

  assert.equal(links.ttlSeconds, 180);
  assert.ok(links.previewUrl.includes('disposition=inline'));
  assert.ok(links.downloadUrl.includes('disposition=attachment'));
  assert.ok(links.downloadUrl.includes('filename=SJ-PO-001.pdf'));

  const parsed = new URL(`http://localhost${links.previewUrl}`);
  const check = verifySignedUrlParams({
    key: parsed.searchParams.get('key'),
    op: parsed.searchParams.get('op'),
    expires: parsed.searchParams.get('expires'),
    sig: parsed.searchParams.get('sig'),
    mime: '',
  });
  assert.equal(check.valid, true);
  assert.equal(check.storageKey, 'inbound/inbound_pdf/IN-001/pdfSjDo.pdf');
});

test('Nama berkas unduhan dan header Content-Disposition aman dan jelas', () => {
  const generated = buildClearDownloadFileName({
    id: 'po-123',
    documentKind: 'surat_jalan',
    fileName: 'scan.pdf',
    mimeType: 'application/pdf',
    metadata: { nomorPo: 'PO-OXY-2026-001', tanggal: '2026-11-29' },
  });
  assert.equal(generated, 'SJ-PO-OXY-2026-001-2026-11-29.pdf');

  const preserved = buildClearDownloadFileName({
    id: 'po-124',
    documentKind: 'surat_jalan',
    fileName: 'SJ-SMJ-20261129-001.pdf',
    mimeType: 'application/pdf',
    metadata: {},
  });
  assert.equal(preserved, 'SJ-SMJ-20261129-001.pdf');

  const header = buildContentDispositionHeader('attachment', 'SJ "Test"\r\n001.pdf');
  assert.ok(header.startsWith('attachment; filename="'));
  assert.ok(!header.includes('\r'));
  assert.ok(!header.includes('\n'));
  assert.ok(header.includes("filename*=UTF-8''"));
});

test('RBAC melindungi seluruh endpoint pratinjau dan unduh dokumen Surat Jalan', () => {
  const listPerms = resolveRequiredPermissions('GET', '/documents/surat-jalan');
  assert.ok(Array.isArray(listPerms));
  assert.ok(listPerms.includes('permission_preview_sj'));
  assert.ok(listPerms.includes('can_export_pdf'));

  const previewPerms = resolveRequiredPermissions('GET', '/documents/surat-jalan/IN-01/preview');
  assert.deepEqual(previewPerms, listPerms);

  const downloadPerms = resolveRequiredPermissions('GET', '/documents/surat-jalan/IN-01/download');
  assert.deepEqual(downloadPerms, listPerms);

  const genericPreview = resolveRequiredPermissions('GET', '/documents/media-1/preview');
  assert.deepEqual(genericPreview, listPerms);

  const genericDownload = resolveRequiredPermissions('GET', '/documents/media-1/download');
  assert.deepEqual(genericDownload, listPerms);

  const poPdfPerms = resolveRequiredPermissions('GET', '/po-templates/po-1/pdf');
  assert.ok(poPdfPerms.includes('permission_preview_sj'));
  assert.ok(poPdfPerms.includes('can_download_pdf_po'));
});

test('RBAC membedakan akses daftar Antrian dan otorisasi akses Ruang Diskusi', async () => {
  const queueListPerms = resolveRequiredPermissions('GET', '/queue/tickets');
  assert.ok(Array.isArray(queueListPerms));
  assert.ok(queueListPerms.includes('can_view_pending'));

  const discussionDetailPerms = resolveRequiredPermissions('GET', '/queue/tickets/TKT-1/discussion');
  assert.ok(Array.isArray(discussionDetailPerms));
  assert.ok(discussionDetailPerms.includes('can_view_feedback_inbound'));
  assert.ok(discussionDetailPerms.includes('can_reply_feedback_chat'));
  assert.ok(!discussionDetailPerms.includes('can_view_pending'));

  const ticketDirectPerms = resolveRequiredPermissions('GET', '/tickets/TKT-1/discussion');
  assert.deepEqual(ticketDirectPerms, discussionDetailPerms);

  const followupMsgsPerms = resolveRequiredPermissions('GET', '/followups/IN-01/messages');
  assert.deepEqual(followupMsgsPerms, discussionDetailPerms);

  const prevStrict = process.env.STRICT_RBAC;
  process.env.STRICT_RBAC = 'true';
  try {
    let statusCode = 200;
    let nextCalled = false;
    await requirePermissionForRoute(
      { method: 'GET', path: '/tickets/TKT-1/discussion', authUser: null },
      {
        status(code) {
          statusCode = code;
          return this;
        },
        json() {
          return this;
        },
      },
      () => {
        nextCalled = true;
      }
    );
    assert.equal(statusCode, 401);
    assert.equal(nextCalled, false);

    let superAllowed = false;
    await requirePermissionForRoute(
      {
        method: 'GET',
        path: '/documents/surat-jalan/IN-01/preview',
        authUser: { username: 'root', role: 'Superuser' },
      },
      { status: () => ({ json: () => {} }) },
      () => {
        superAllowed = true;
      }
    );
    assert.equal(superAllowed, true);
  } finally {
    if (prevStrict === undefined) {
      delete process.env.STRICT_RBAC;
    } else {
      process.env.STRICT_RBAC = prevStrict;
    }
  }
});

test('Baris antrian Follow Up meringkas payload tanpa pratinjau pesan sedangkan status lain dipertahankan', () => {
  const followUpRow = formatQueueRow({
    gateRow: {
      id: 'IN-100',
      no_antrian: 'A-001',
      nama_supplier: 'PT Sumber Makmur',
      no_polisi: 'B 9241 KXU',
      tanggal: '2026-11-29',
      waktu_masuk: '2026-11-29 08:22:00',
      status: 'Follow Up',
    },
    followupHeader: { id: 'IN-100', status_fu_seller: 'Waiting Feedback' },
    latestSubmission: {
      id: 'tkt-1',
      ticket_code: 'FU-20261129-001',
      kolom: 'Selisih Qty',
      catatan: 'Catatan panjang yang tidak boleh tampil di kolom antrian Follow Up',
      is_done: 0,
      waktu: '2026-11-29 08:45:00',
    },
  });

  assert.equal(followUpRow.gateStatus, 'follow_up');
  assert.equal(followUpRow.ticket.ticketNumber, 'FU-20261129-001');
  assert.equal(followUpRow.ticket.status, 'follow_up');
  assert.equal(followUpRow.ticket.lastMessagePreview, undefined);
  assert.equal(followUpRow.ticket.category, undefined);

  const closedSummary = buildQueueTicketSummary(
    {
      id: 'tkt-2',
      ticket_code: 'FU-20261129-002',
      kolom: 'Verifikasi Serial',
      catatan: 'Serial cocok dan sudah diverifikasi QC.',
      is_done: 1,
      waktu: '2026-11-29 09:00:00',
      waktu_done_feedback: '2026-11-29 10:15:00',
      petugas_done_feedback: 'Rina Kusuma',
    },
    { id: 'IN-101', status_fu_seller: 'Done Feedback' }
  );

  assert.equal(closedSummary.status, 'done_feedback');
  assert.equal(closedSummary.isLocked, true);
  assert.equal(closedSummary.lastMessagePreview, 'Serial cocok dan sudah diverifikasi QC.');
  assert.equal(closedSummary.category, 'Verifikasi Serial');
});

test('Detail tiket diskusi menyertakan nomor tiket, riwayat terurut, dan status kunci tiket tertutup', () => {
  const detail = buildTicketDiscussionDetail({
    submission: {
      id: 'tkt-99',
      fu_header_id: 'IN-200',
      ticket_code: 'FU-20261129-099',
      kolom: 'Kerusakan Kemasan',
      catatan: 'Karton basah saat diterima',
      pengirim: 'Budi QC',
      created_by_role: 'QC Inbound',
      is_done: 1,
      waktu: '2026-11-29 09:00:00',
      waktu_done_feedback: '2026-11-29 11:30:00',
      petugas_done_feedback: 'Rina Admin',
      closed_by_role: 'Admin Inbound',
      catatan_done_feedback: 'Sudah diterbitkan berita acara',
    },
    followupHeader: {
      id: 'IN-200',
      inbound_id: 'IN-200',
      status_fu_seller: 'Done Feedback',
      nama_supplier: 'CV Karya Mandiri',
      no_polisi: 'B 9812 UYT',
    },
  });

  assert.equal(detail.ticketNumber, 'FU-20261129-099');
  assert.equal(detail.status, 'done_feedback');
  assert.equal(detail.isLocked, true);
  assert.equal(detail.canReply, false);
  assert.ok(detail.lockReason.includes('Tiket sudah ditutup'));
  assert.equal(detail.messages.length, 2);
  assert.equal(detail.messages[0].eventType, 'CREATE_TICKET');
  assert.equal(detail.messages[1].eventType, 'CLOSE_TICKET');
});
