import crypto from 'crypto';
import dotenv from 'dotenv';
import { query, execute } from '../server/config/database.js';
import { buildStorageKey, getObject, parseDataUrl, putObject } from '../server/services/objectStorage.js';

dotenv.config();

function getArgValue(prefix, fallback = null) {
  const found = process.argv.find((a) => a.startsWith(`${prefix}=`));
  return found ? found.slice(prefix.length + 1).trim() : fallback;
}

async function migrateAndVerifySlot({ refType, refId, slot, rawDataUrl }) {
  const parsed = parseDataUrl(rawDataUrl);
  if (!parsed) return { status: 'skipped' };

  const storageKey = buildStorageKey(refType, refId, slot, parsed.mime);
  const stored = await putObject(storageKey, parsed.buffer, parsed.mime);

  // Read-back verification: pastikan isi objek dan SHA-256 checksum identik 100%
  const readBackBuf = await getObject(stored.storageKey);
  if (!readBackBuf) {
    throw new Error(`Read-back gagal: objek ${stored.storageKey} tidak ditemukan setelah upload`);
  }
  const actualSha256 = crypto.createHash('sha256').update(readBackBuf).digest('hex');
  if (actualSha256 !== parsed.checksumSha256 || readBackBuf.length !== parsed.bytes) {
    throw new Error(
      `Checksum mismatch pada ${stored.storageKey}: expected=${parsed.checksumSha256} (${parsed.bytes}B), actual=${actualSha256} (${readBackBuf.length}B)`
    );
  }

  await execute(
    `INSERT INTO media_objects (ref_type, ref_id, slot, storage_key, mime, bytes, checksum_sha256, storage_driver, created_by, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'backfill-script', NULL)
     ON DUPLICATE KEY UPDATE
       storage_key = VALUES(storage_key),
       mime = VALUES(mime),
       bytes = VALUES(bytes),
       checksum_sha256 = VALUES(checksum_sha256),
       storage_driver = VALUES(storage_driver),
       deleted_at = NULL`,
    [refType, refId, slot, stored.storageKey, parsed.mime, stored.bytes, stored.checksumSha256, stored.driver]
  );

  return { status: 'verified', bytes: stored.bytes, checksumSha256: stored.checksumSha256 };
}

async function verifyExistingMediaObjects({ batchSize = 100 }) {
  let offset = 0;
  let verified = 0;
  let failed = 0;

  while (true) {
    const rows = await query(
      `SELECT id, ref_type, ref_id, slot, storage_key, bytes, checksum_sha256
       FROM media_objects
       WHERE deleted_at IS NULL
       ORDER BY id ASC
       LIMIT ? OFFSET ?`,
      [batchSize, offset]
    );
    if (rows.length === 0) break;

    for (const r of rows) {
      const buf = await getObject(r.storage_key);
      if (!buf) {
        console.error(`❌ Hilang di object storage: ${r.storage_key} (id=${r.id})`);
        failed++;
        continue;
      }
      const actualSha256 = crypto.createHash('sha256').update(buf).digest('hex');
      if ((r.checksum_sha256 && actualSha256 !== r.checksum_sha256) || buf.length !== Number(r.bytes)) {
        console.error(`❌ Checksum mismatch: ${r.storage_key} (id=${r.id})`);
        failed++;
        continue;
      }
      verified++;
    }
    offset += rows.length;
  }

  console.log(`🔍 Verifikasi checksum media_objects: verified=${verified}, failed=${failed}`);
  if (failed > 0) process.exit(1);
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const verifyOnly = process.argv.includes('--verify-only');
  const batchSize = Math.max(1, parseInt(getArgValue('--batch-size', '25'), 10) || 25);
  const maxBatches = parseInt(getArgValue('--max-batches', '0'), 10) || 0;
  const dateFrom = getArgValue('--date-from', null);
  const dateTo = getArgValue('--date-to', null);

  if (verifyOnly) {
    await verifyExistingMediaObjects({ batchSize });
    process.exit(0);
  }

  const dateClauses = [];
  const dateParams = [];
  if (dateFrom) {
    dateClauses.push('ig.tanggal >= ?');
    dateParams.push(dateFrom);
  }
  if (dateTo) {
    dateClauses.push('ig.tanggal <= ?');
    dateParams.push(dateTo);
  }
  const dateWhere = dateClauses.length ? `AND ${dateClauses.join(' AND ')}` : '';

  const stats = {
    gateRows: 0,
    gateSlotsVerified: 0,
    unloadingRows: 0,
    unloadingSlotsVerified: 0,
    errors: 0
  };

  let batchCount = 0;

  // 1. Backfill bertahap foto gate
  while (maxBatches === 0 || batchCount < maxBatches) {
    const gateRows = await query(
      `SELECT g.inbound_id, g.foto_masuk, g.foto_keluar
       FROM inbound_photos_gate g
       LEFT JOIN inbound_gate ig ON ig.id = g.inbound_id
       WHERE (g.foto_masuk IS NOT NULL OR g.foto_keluar IS NOT NULL)
         ${dateWhere}
         AND NOT EXISTS (
           SELECT 1 FROM media_objects m
           WHERE m.ref_type = 'gate_photo' AND m.ref_id = g.inbound_id AND m.deleted_at IS NULL
         )
       ORDER BY g.inbound_id ASC
       LIMIT ?`,
      [...dateParams, batchSize]
    );
    if (gateRows.length === 0) break;

    batchCount++;
    for (const r of gateRows) {
      stats.gateRows++;
      if (dryRun) continue;
      try {
        if (r.foto_masuk) {
          const res = await migrateAndVerifySlot({ refType: 'gate_photo', refId: r.inbound_id, slot: 'fotoMasuk', rawDataUrl: r.foto_masuk });
          if (res.status === 'verified') stats.gateSlotsVerified++;
        }
        if (r.foto_keluar) {
          const res = await migrateAndVerifySlot({ refType: 'gate_photo', refId: r.inbound_id, slot: 'fotoKeluar', rawDataUrl: r.foto_keluar });
          if (res.status === 'verified') stats.gateSlotsVerified++;
        }
      } catch (err) {
        stats.errors++;
        console.error(`❌ Gagal migrasi gate ${r.inbound_id}:`, err.message);
      }
    }
    if (dryRun) break;
  }

  // 2. Backfill bertahap foto bongkar
  while (maxBatches === 0 || batchCount < maxBatches) {
    const unlRows = await query(
      `SELECT u.inbound_id, u.foto_start_unloading, u.foto_finish_unloading, u.foto_barang_unloading, u.foto_dokumen_unloading
       FROM inbound_photos_unloading u
       LEFT JOIN inbound_gate ig ON ig.id = u.inbound_id
       WHERE (u.foto_start_unloading IS NOT NULL OR u.foto_finish_unloading IS NOT NULL OR u.foto_barang_unloading IS NOT NULL OR u.foto_dokumen_unloading IS NOT NULL)
         ${dateWhere}
         AND NOT EXISTS (
           SELECT 1 FROM media_objects m
           WHERE m.ref_type = 'unloading_photo' AND m.ref_id = u.inbound_id AND m.deleted_at IS NULL
         )
       ORDER BY u.inbound_id ASC
       LIMIT ?`,
      [...dateParams, batchSize]
    );
    if (unlRows.length === 0) break;

    batchCount++;
    for (const r of unlRows) {
      stats.unloadingRows++;
      if (dryRun) continue;
      try {
        const slotEntries = [
          ['fotoStartUnloading', r.foto_start_unloading],
          ['fotoFinishUnloading', r.foto_finish_unloading],
          ['fotoTotalBarang', r.foto_barang_unloading],
          ['fotoSuratJalan', r.foto_dokumen_unloading]
        ];
        for (const [slot, val] of slotEntries) {
          if (!val) continue;
          const res = await migrateAndVerifySlot({ refType: 'unloading_photo', refId: r.inbound_id, slot, rawDataUrl: val });
          if (res.status === 'verified') stats.unloadingSlotsVerified++;
        }
      } catch (err) {
        stats.errors++;
        console.error(`❌ Gagal migrasi unloading ${r.inbound_id}:`, err.message);
      }
    }
    if (dryRun) break;
  }

  console.log(`✅ Backfill bertahap selesai (dryRun=${dryRun}, batches=${batchCount}):`, stats);
  if (stats.errors > 0) process.exit(1);
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ Backfill gagal:', err.message);
  process.exit(1);
});
