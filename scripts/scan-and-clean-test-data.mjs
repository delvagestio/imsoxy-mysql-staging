import { query, execute, withTransaction, checkHealth } from '../server/config/database.js';

export async function findAndCleanTestData({ dryRun = false } = {}) {
  console.log(`\n🔍 Memeriksa residu data pengujian di database_imsoxycom (dryRun: ${dryRun})...\n`);

  const summary = {};

  const health = await checkHealth(2000);
  if (!health.ok) {
    console.warn(`⚠️ [Database] Server MySQL (${process.env.DB_HOST || '127.0.0.1'}:${process.env.DB_PORT || 3306}) tidak terjangkau: ${health.error || 'Connection offline'}. Melewati pembersihan data.`);
    return summary;
  }

  // 1. Inbound Follow-up Submissions
  const subs = await query(`
    SELECT id, fu_header_id FROM inbound_followup_submissions 
    WHERE fu_header_id LIKE 'TEST-%' OR id LIKE 'sub_1%' OR id LIKE 'TKT-TEST-%'
  `);
  summary.inbound_followup_submissions = subs.length;
  if (!dryRun && subs.length > 0) {
    await execute(`
      DELETE FROM inbound_followup_submissions 
      WHERE fu_header_id LIKE 'TEST-%' OR id LIKE 'sub_1%' OR id LIKE 'TKT-TEST-%'
    `);
  }

  // 2. Inbound Follow-ups
  const fus = await query(`
    SELECT id FROM inbound_followups 
    WHERE id LIKE 'TEST-%' OR inbound_id LIKE 'TEST-%'
  `);
  summary.inbound_followups = fus.length;
  if (!dryRun && fus.length > 0) {
    await execute(`
      DELETE FROM inbound_followups 
      WHERE id LIKE 'TEST-%' OR inbound_id LIKE 'TEST-%'
    `);
  }

  // 3. BA Document Armada
  const baArmada = await query(`
    SELECT id, ba_document_id FROM ba_document_armada 
    WHERE ba_document_id LIKE 'BA-TEST-%' OR ba_document_id LIKE 'TEST-%' OR inbound_id LIKE 'TEST-%'
  `);
  summary.ba_document_armada = baArmada.length;
  if (!dryRun && baArmada.length > 0) {
    await execute(`
      DELETE FROM ba_document_armada 
      WHERE ba_document_id LIKE 'BA-TEST-%' OR ba_document_id LIKE 'TEST-%' OR inbound_id LIKE 'TEST-%'
    `);
  }

  // 4. BA Document Lines
  const baLines = await query(`
    SELECT id, ba_document_id FROM ba_document_lines 
    WHERE ba_document_id LIKE 'BA-TEST-%' OR ba_document_id LIKE 'TEST-%'
  `);
  summary.ba_document_lines = baLines.length;
  if (!dryRun && baLines.length > 0) {
    await execute(`
      DELETE FROM ba_document_lines 
      WHERE ba_document_id LIKE 'BA-TEST-%' OR ba_document_id LIKE 'TEST-%'
    `);
  }

  // 5. BA Documents
  const bas = await query(`
    SELECT id FROM ba_documents 
    WHERE id LIKE 'BA-TEST-%' OR id LIKE 'TEST-%'
  `);
  summary.ba_documents = bas.length;
  if (!dryRun && bas.length > 0) {
    await execute(`
      DELETE FROM ba_documents 
      WHERE id LIKE 'BA-TEST-%' OR id LIKE 'TEST-%'
    `);
  }

  // 6. Inbound Photos Gate
  const pGate = await query(`
    SELECT inbound_id FROM inbound_photos_gate 
    WHERE inbound_id LIKE 'TEST-%'
  `);
  summary.inbound_photos_gate = pGate.length;
  if (!dryRun && pGate.length > 0) {
    await execute(`
      DELETE FROM inbound_photos_gate 
      WHERE inbound_id LIKE 'TEST-%'
    `);
  }

  // 7. Inbound Photos Unloading
  const pUnl = await query(`
    SELECT inbound_id FROM inbound_photos_unloading 
    WHERE inbound_id LIKE 'TEST-%'
  `);
  summary.inbound_photos_unloading = pUnl.length;
  if (!dryRun && pUnl.length > 0) {
    await execute(`
      DELETE FROM inbound_photos_unloading 
      WHERE inbound_id LIKE 'TEST-%'
    `);
  }

  // 8. Inbound PDF Documents
  const pdfs = await query(`
    SELECT inbound_id FROM inbound_pdf_documents 
    WHERE inbound_id LIKE 'TEST-%'
  `);
  summary.inbound_pdf_documents = pdfs.length;
  if (!dryRun && pdfs.length > 0) {
    await execute(`
      DELETE FROM inbound_pdf_documents 
      WHERE inbound_id LIKE 'TEST-%'
    `);
  }

  // 9. Inbound Unloading
  const unls = await query(`
    SELECT inbound_id FROM inbound_unloading 
    WHERE inbound_id LIKE 'TEST-%'
  `);
  summary.inbound_unloading = unls.length;
  if (!dryRun && unls.length > 0) {
    await execute(`
      DELETE FROM inbound_unloading 
      WHERE inbound_id LIKE 'TEST-%'
    `);
  }

  // 10. Inbound Gate
  const gates = await query(`
    SELECT id FROM inbound_gate 
    WHERE id LIKE 'TEST-%'
  `);
  summary.inbound_gate = gates.length;
  if (!dryRun && gates.length > 0) {
    await execute(`
      DELETE FROM inbound_gate 
      WHERE id LIKE 'TEST-%'
    `);
  }

  // 10B. Inbound PO Template Items & Templates (DB 12)
  const poItems = await query(`
    SELECT id, po_template_id FROM inbound_po_template_items
    WHERE po_template_id LIKE 'PO-TEST-%' OR po_template_id LIKE 'TEST-%'
  `);
  summary.inbound_po_template_items = poItems.length;
  if (!dryRun && poItems.length > 0) {
    await execute(`
      DELETE FROM inbound_po_template_items
      WHERE po_template_id LIKE 'PO-TEST-%' OR po_template_id LIKE 'TEST-%'
    `);
  }

  const poTemplates = await query(`
    SELECT id FROM inbound_po_templates
    WHERE id LIKE 'PO-TEST-%' OR id LIKE 'TEST-%' OR nomor_po_asn LIKE 'PO-TEST-%' OR nomor_po_asn LIKE 'TEST-%'
  `);
  summary.inbound_po_templates = poTemplates.length;
  if (!dryRun && poTemplates.length > 0) {
    await execute(`
      DELETE FROM inbound_po_templates
      WHERE id LIKE 'PO-TEST-%' OR id LIKE 'TEST-%' OR nomor_po_asn LIKE 'PO-TEST-%' OR nomor_po_asn LIKE 'TEST-%'
    `);
  }

  // 11. Inbound Schedules
  const scheds = await query(`
    SELECT id FROM inbound_schedules 
    WHERE id LIKE 'SCH-TEST-%' OR id LIKE 'TEST-%'
  `);
  summary.inbound_schedules = scheds.length;
  if (!dryRun && scheds.length > 0) {
    await execute(`
      DELETE FROM inbound_schedules 
      WHERE id LIKE 'SCH-TEST-%' OR id LIKE 'TEST-%'
    `);
  }

  // 12. Master SKU
  const skus = await query(`
    SELECT id FROM master_sku 
    WHERE id LIKE 'SKU-TEST-%' OR id LIKE 'TEST-%'
  `);
  summary.master_sku = skus.length;
  if (!dryRun && skus.length > 0) {
    await execute(`
      DELETE FROM master_sku 
      WHERE id LIKE 'SKU-TEST-%' OR id LIKE 'TEST-%'
    `);
  }

  // 13. Activity Notifications
  const notifs = await query(`
    SELECT id FROM activity_notifications 
    WHERE id LIKE 'NOTIF-TEST-%'
  `);
  summary.activity_notifications = notifs.length;
  if (!dryRun && notifs.length > 0) {
    await execute(`
      DELETE FROM activity_notifications 
      WHERE id LIKE 'NOTIF-TEST-%'
    `);
  }

  // 14. Daily Queue Sequence
  // Cek apakah tanggal hari ini atau tanggal lain terganggu nilai 999
  const seqs = await query(`SELECT * FROM daily_queue_sequence WHERE last_sequence >= 900`);
  summary.daily_queue_sequence_anomalies = seqs.length;
  if (!dryRun && seqs.length > 0) {
    for (const s of seqs) {
      // Hitung sequence sebenarnya dari inbound_gate
      const realMax = await query(
        `SELECT MAX(CAST(no_antrian AS UNSIGNED)) as maxSeq FROM inbound_gate WHERE tanggal = ? AND id NOT LIKE 'TEST-%'`,
        [s.tanggal]
      );
      const restoredSeq = Number(realMax[0]?.maxSeq) || 0;
      console.log(`  ↪ Merestorasi daily_queue_sequence untuk tanggal ${s.tanggal}: dari ${s.last_sequence} ke ${restoredSeq}`);
      if (restoredSeq === 0) {
        await execute('DELETE FROM daily_queue_sequence WHERE tanggal = ?', [s.tanggal]);
      } else {
        await execute('UPDATE daily_queue_sequence SET last_sequence = ? WHERE tanggal = ?', [restoredSeq, s.tanggal]);
      }
    }
  }

  // Hapus juga dummy test date sequence jika ada (seperti 1999-01-01 atau 2099-12-31)
  const dummySeq = await query(`SELECT * FROM daily_queue_sequence WHERE tanggal = '1999-01-01' OR tanggal = '2099-12-31'`);
  if (!dryRun && dummySeq.length > 0) {
    await execute(`DELETE FROM daily_queue_sequence WHERE tanggal = '1999-01-01' OR tanggal = '2099-12-31'`);
    summary.dummy_queue_dates = dummySeq.length;
  }

  console.log('Ringkasan pembersihan data pengujian:');
  console.table(summary);
  return summary;
}

if (process.argv[1]?.endsWith('scan-and-clean-test-data.mjs')) {
  findAndCleanTestData({ dryRun: false })
    .then(() => {
      console.log('✅ Pembersihan residu data test selesai!');
      process.exit(0);
    })
    .catch((err) => {
      console.error('❌ Gagal membersihkan data:', err);
      process.exit(1);
    });
}
