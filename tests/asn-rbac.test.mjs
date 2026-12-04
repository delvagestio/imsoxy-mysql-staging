import fs from 'node:fs';
import path from 'node:path';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import pool from '../server/config/database.js';
import {
  requirePermissionForRoute,
  resolveRequiredPermissions,
} from '../server/middleware/rbacMiddleware.js';
import {
  detectAllowedFileMime,
  isValidIsoCalendarDate,
  validateAsnFileBuffer,
  validateAsnPayload,
} from '../server/validators/asnValidator.js';
import { splitSqlStatements } from '../scripts/migrate-v158-asn.js';
import {
  computeAsnChangedFields,
  formatAsnRecord,
  resolveAsnActor,
} from '../server/controllers/asnController.js';
import {
  clampAsnPreviewTtl,
  withUploadedFileRollback,
} from '../server/services/asnStorageService.js';

after(async () => {
  await pool.end().catch(() => {});
});

test('RBAC mewajibkan izin khusus untuk GET, POST, PUT endpoint ASN', () => {
  const getPerms = resolveRequiredPermissions('GET', '/schedules/sch-1/asn');
  assert.ok(Array.isArray(getPerms));
  assert.ok(getPerms.includes('permission_input_asn'));
  assert.ok(getPerms.includes('can_view_schedule_inbound'));

  const postPerms = resolveRequiredPermissions('POST', '/schedules/sch-1/asn');
  assert.ok(Array.isArray(postPerms));
  assert.ok(postPerms.includes('permission_input_asn'));
  assert.ok(!postPerms.includes('can_view_schedule_inbound'));

  const putPerms = resolveRequiredPermissions('PUT', '/schedules/sch-1/asn');
  assert.deepEqual(putPerms, postPerms);

  const previewPerms = resolveRequiredPermissions('GET', '/schedules/sch-1/asn/preview');
  assert.deepEqual(previewPerms, getPerms);

  const statusPerms = resolveRequiredPermissions('GET', '/schedules/asn-status');
  assert.deepEqual(statusPerms, getPerms);

  const uploadPerms = resolveRequiredPermissions('POST', '/schedules/sch-1/asn/upload');
  assert.deepEqual(uploadPerms, postPerms);

  const replaceFilePerms = resolveRequiredPermissions('PUT', '/schedules/sch-1/asn/file');
  assert.deepEqual(replaceFilePerms, postPerms);

  const patchAsnPerms = resolveRequiredPermissions('PATCH', '/schedules/sch-1/asn');
  assert.deepEqual(patchAsnPerms, postPerms);

  const asnByIdPut = resolveRequiredPermissions('PUT', '/asn/asn-1');
  assert.deepEqual(asnByIdPut, postPerms);

  const asnByIdGet = resolveRequiredPermissions('GET', '/asn/asn-1');
  assert.deepEqual(asnByIdGet, getPerms);
});

test('Middleware RBAC menolak 401 saat STRICT_RBAC aktif tanpa sesi dan meloloskan Superuser', async () => {
  const prevStrict = process.env.STRICT_RBAC;
  process.env.STRICT_RBAC = 'true';
  try {
    let statusCode = 200;
    let body = null;
    let nextCalled = false;

    await requirePermissionForRoute(
      { method: 'POST', path: '/schedules/sch-1/asn', authUser: null },
      {
        status(code) {
          statusCode = code;
          return this;
        },
        json(payload) {
          body = payload;
          return this;
        },
      },
      () => {
        nextCalled = true;
      }
    );

    assert.equal(statusCode, 401);
    assert.equal(nextCalled, false);
    assert.equal(body?.success, false);

    let superuserNext = false;
    await requirePermissionForRoute(
      { method: 'POST', path: '/schedules/sch-1/asn', authUser: { username: 'root', role: 'Superuser' } },
      { status: () => ({ json: () => {} }) },
      () => {
        superuserNext = true;
      }
    );
    assert.equal(superuserNext, true);
  } finally {
    if (prevStrict === undefined) {
      delete process.env.STRICT_RBAC;
    } else {
      process.env.STRICT_RBAC = prevStrict;
    }
  }
});

test('Validator ASN menolak data wajib kosong, tanggal tidak valid, dan MIME terlarang', () => {
  const emptyRes = validateAsnPayload({}, { isUpdate: false });
  assert.equal(emptyRes.ok, false);
  const fields = emptyRes.errors.map((e) => e.field);
  assert.ok(fields.includes('nomorAsn'));
  assert.ok(fields.includes('tanggalAsn'));
  assert.ok(fields.includes('file'));

  assert.equal(isValidIsoCalendarDate('2026-02-31'), false);
  assert.equal(isValidIsoCalendarDate('2026-11-29'), true);

  const badMime = validateAsnPayload(
    {
      nomorAsn: 'ASN-2026-001',
      tanggalAsn: '2026-11-29',
      fileDataUrl: 'data:text/plain;base64,aGVsbG8=',
      fileName: 'notes.txt',
      mimeType: 'text/plain',
    },
    { isUpdate: false }
  );
  assert.equal(badMime.ok, false);
  assert.ok(badMime.errors.some((e) => e.field === 'mimeType'));
});

test('Validator ASN menerima payload create dengan berkas PDF dan payload update tanpa ganti berkas', () => {
  const createRes = validateAsnPayload(
    {
      nomorAsn: 'ASN-SMJ-2026-0091',
      tanggalAsn: '2026-11-29',
      fileDataUrl: 'data:application/pdf;base64,JVBERi0xLjQ=',
      fileName: 'ASN-SMJ-2026-0091.pdf',
      mimeType: 'application/pdf',
      catatan: 'Semua palet lengkap',
    },
    { isUpdate: false }
  );
  assert.equal(createRes.ok, true);

  const updateRes = validateAsnPayload(
    {
      nomorAsn: 'ASN-SMJ-2026-0091-REV1',
      tanggalAsn: '2026-11-29',
      catatan: 'Revisi nomor ASN',
    },
    { isUpdate: true }
  );
  assert.equal(updateRes.ok, true);
});

test('Migrasi 10_schema_inbound_asn.sql idempoten dan mendefinisikan tabel inbound_asn', () => {
  const sqlPath = path.resolve(process.cwd(), 'migration_sql/10_schema_inbound_asn.sql');
  const rawSql = fs.readFileSync(sqlPath, 'utf8');
  const statements = splitSqlStatements(rawSql);
  assert.ok(statements.length >= 5);
  assert.ok(rawSql.includes('CREATE TABLE IF NOT EXISTS `inbound_asn`'));
  assert.ok(rawSql.includes('UNIQUE KEY `uq_inbound_asn_schedule_id`'));
  assert.ok(rawSql.includes('ADD COLUMN IF NOT EXISTS `asn_status`'));
  assert.ok(rawSql.includes('ADD COLUMN IF NOT EXISTS `status_jadwal`'));
});

test('Validator magic bytes menerima PDF/PNG asli dan menolak berkas palsu', () => {
  const pdfBuf = Buffer.from('%PDF-1.7\nhello', 'utf8');
  assert.equal(detectAllowedFileMime(pdfBuf), 'application/pdf');
  assert.equal(validateAsnFileBuffer(pdfBuf, 'application/pdf').ok, true);

  const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  assert.equal(detectAllowedFileMime(pngBuf), 'image/png');
  assert.equal(validateAsnFileBuffer(pngBuf, 'image/png').ok, true);

  const spoofedPdf = Buffer.from('not really a pdf', 'utf8');
  assert.equal(validateAsnFileBuffer(spoofedPdf, 'application/pdf').ok, false);

  const mismatch = validateAsnFileBuffer(pngBuf, 'application/pdf');
  assert.equal(mismatch.ok, false);
});

test('resolveAsnActor memprioritaskan sesi server dan mengabaikan spoofing body', () => {
  const actor = resolveAsnActor({
    authUser: { username: 'rina.admin', name: 'Rina Kusuma', role: 'Admin Inbound' },
    body: { filledBy: 'spoofed', filledByName: 'Hacker', filledByRole: 'Superuser' },
  });
  assert.equal(actor.username, 'rina.admin');
  assert.equal(actor.name, 'Rina Kusuma');
  assert.equal(actor.role, 'Admin Inbound');
  assert.equal(actor.source, 'session');

  const changed = computeAsnChangedFields(
    { nomor_asn: 'ASN-1', tanggal_asn: '2026-11-28', catatan: 'Lama' },
    { nomorAsn: 'ASN-2', tanggalAsn: '2026-11-28', catatan: 'Baru' },
    true
  );
  assert.deepEqual(changed, ['nomorAsn', 'catatan', 'file']);

  const formatted = formatAsnRecord({
    id: 'asn-1',
    schedule_id: 'sch-1',
    nomor_asn: 'ASN-2',
    tanggal_asn: '2026-11-28',
    file_name: 'asn.pdf',
    filled_by: 'rina.admin',
    filled_by_name: 'Rina Kusuma',
    filled_at: '2026-11-28 09:00:00',
    updated_by: 'dimas.admin',
    updated_by_name: 'Dimas Pratama',
    updated_at: '2026-11-29 10:00:00',
    revision_count: 2,
  });
  assert.equal(formatted.updatedByName, 'Dimas Pratama');
  assert.equal(formatted.revisionCount, 2);
});

test('withUploadedFileRollback menghapus berkas baru saat transaksi gagal dan mempertahankannya saat sukses', async () => {
  const deletedKeys = [];
  const fakeDelete = async (key) => {
    deletedKeys.push(key);
  };

  await assert.rejects(
    () =>
      withUploadedFileRollback(
        { storageKey: 'inbound/asn_document/sch-1/asn_new.pdf' },
        async () => {
          throw new Error('DB deadlock');
        },
        fakeDelete
      ),
    /DB deadlock/
  );
  assert.deepEqual(deletedKeys, ['inbound/asn_document/sch-1/asn_new.pdf']);

  const okRes = await withUploadedFileRollback(
    { storageKey: 'inbound/asn_document/sch-1/asn_ok.pdf' },
    async () => 'committed',
    fakeDelete
  );
  assert.equal(okRes, 'committed');
  assert.equal(deletedKeys.length, 1);

  assert.equal(clampAsnPreviewTtl(10), 60);
  assert.equal(clampAsnPreviewTtl(9999), 900);
  assert.equal(clampAsnPreviewTtl('invalid'), 300);
});
