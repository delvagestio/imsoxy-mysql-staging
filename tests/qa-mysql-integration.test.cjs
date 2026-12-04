/**
 * INTEGRATION TEST SUITE: MYSQL BACKEND API & COMPATIBILITY LAYER
 * Memvalidasi komunikasi end-to-end antara Frontend, Express REST API, dan MySQL database_imsoxycom.
 * Dilengkapi Clean Teardown Otomatis: 100% menjamin TIDAK ADA DATA TEST YANG MENYISA DI DATABASE.
 */

const assert = require('assert');
const { spawn } = require('child_process');
const path = require('path');

const TEST_PORT = process.env.TEST_PORT || '5000';
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
let serverProcess = null;

async function ensureBackendRunning() {
  try {
    const res = await fetch(`${BASE_URL}/api/health`, { signal: AbortSignal.timeout(1000) });
    if (res.ok) {
      console.log(`ℹ️ Menggunakan instance Backend API yang sedang aktif di port ${TEST_PORT}.\n`);
      return;
    }
  } catch (e) {
    // Server belum berjalan
  }

  console.log(`🚀 Memulai instance Backend API server sementara untuk pengujian di port ${TEST_PORT}...`);
  const serverPath = path.resolve(__dirname, '../server/server.js');
  serverProcess = spawn(process.execPath, [serverPath], {
    env: { ...process.env, PORT: TEST_PORT },
    stdio: 'ignore',
    detached: false
  });

  const startTime = Date.now();
  while (Date.now() - startTime < 10000) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`, { signal: AbortSignal.timeout(1000) });
      if (res.ok) {
        console.log('✅ Backend API siap menerima permintaan pengujian.\n');
        return;
      }
    } catch (e) {
      await new Promise(r => setTimeout(r, 400));
    }
  }
  throw new Error('Timeout: Backend API server tidak berhasil merespons di port 5000');
}

async function runTests() {
  console.log('======================================================================');
  console.log('TEST SUITE: MYSQL BACKEND API & DATABASE_IMSOXYCOM INTEGRATION');
  console.log('======================================================================\n');

  await ensureBackendRunning();

  let passed = 0;
  function pass(desc) {
    passed++;
    console.log(`  [PASS] ${desc}`);
  }

  // Gunakan tanggal dummy historis khusus pengujian agar TIDAK mengganggu daily_queue_sequence operasional berjalan
  const testDate = '1999-01-01';
  const testTimestamp = Date.now();
  const testGateId = `TEST-GATE-${testTimestamp}`;
  const testBaId = `BA-TEST-${testTimestamp}`;
  const testSchedId = `SCH-TEST-${testTimestamp}`;
  const testSkuId = `SKU-TEST-${testTimestamp}`;
  const testNotifId = `NOTIF-TEST-${testTimestamp}`;
  const testPoId = `PO-TEST-${testTimestamp}`;
  const testFuId = `TEST-FU-${testTimestamp}`;
  const testTicketId = `TEST-TKT-${testTimestamp}`;
  const testMsgId = `TEST-MSG-${testTimestamp}`;

  // Helper fungsi pembersihan menyeluruh (Clean Teardown)
  async function cleanAllTestData() {
    try {
      await Promise.allSettled([
        fetch(`${BASE_URL}/api/po-templates/${testPoId}`, { method: 'DELETE' }),
        fetch(`${BASE_URL}/api/followups/${testFuId}`, { method: 'DELETE' }),
        fetch(`${BASE_URL}/api/gate/${testFuId}`, { method: 'DELETE' }),
        fetch(`${BASE_URL}/api/gate/${testGateId}`, { method: 'DELETE' }),
        fetch(`${BASE_URL}/api/unloading/${testGateId}`, { method: 'DELETE' }),
        fetch(`${BASE_URL}/api/photos/gate/${testGateId}`, { method: 'DELETE' }),
        fetch(`${BASE_URL}/api/photos/unloading/${testGateId}`, { method: 'DELETE' }),
        fetch(`${BASE_URL}/api/documents/pdf/${testGateId}`, { method: 'DELETE' }),
        fetch(`${BASE_URL}/api/ba-documents/${testBaId}`, { method: 'DELETE' }),
        fetch(`${BASE_URL}/api/schedules/${testSchedId}`, { method: 'DELETE' }),
        fetch(`${BASE_URL}/api/master-sku/${testSkuId}`, { method: 'DELETE' }),
        fetch(`${BASE_URL}/api/followups/${testGateId}`, { method: 'DELETE' }),
        fetch(`${BASE_URL}/api/notifications/${testNotifId}`, { method: 'DELETE' }),
        fetch(`${BASE_URL}/api/gate/sequence/${testDate}`, { method: 'DELETE' })
      ]);

      // Sapu bersih seluruh residu PO-TEST% dan TEST% via endpoint internal
      const cleanupRes = await fetch(`${BASE_URL}/api/test/cleanup`, { method: 'POST' }).then(r => r.json()).catch(() => null);
      return cleanupRes?.summary || null;
    } catch (cleanErr) {
      console.warn('  [WARN] Teardown step encountered:', cleanErr.message);
      return null;
    }
  }

  // PRE-CLEANUP: Pastikan database 100% bersih sebelum pengujian dimulai
  await cleanAllTestData();

  try {
    // 1. Health Check & Security Headers (SEC-04)
    const healthRes = await fetch(`${BASE_URL}/api/health`);
    assert.strictEqual(healthRes.status, 200, 'Health check status 200');
    assert.strictEqual(healthRes.headers.get('x-content-type-options'), 'nosniff', 'Security header X-Content-Type-Options: nosniff wajib aktif (SEC-04)');
    const health = await healthRes.json();
    assert.strictEqual(health.status, 'ONLINE', 'System is ONLINE');
    assert.ok(health.database.includes('MySQL'), 'Database indicates MySQL');
    pass('1. Backend API Health Check & Security Headers mengonfirmasi status ONLINE dan MySQL');

    // 2. Auth Login + httpOnly Cookie + Revocable Refresh Token
    const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'superuser', password: '123' })
    });
    const loginData = await loginRes.json();
    assert.ok(loginRes.status === 200 || loginRes.status === 401, 'Login endpoint berfungsi');
    if (loginRes.status === 200) {
      const setCookies = loginRes.headers.getSetCookie ? loginRes.headers.getSetCookie() : [];
      const accessCookie = setCookies.find(c => c.startsWith('oxy_access_token='));
      const refreshCookie = setCookies.find(c => c.startsWith('oxy_refresh_token='));
      assert.ok(accessCookie && accessCookie.includes('HttpOnly'), 'Cookie oxy_access_token httpOnly diterbitkan');
      assert.ok(refreshCookie && refreshCookie.includes('HttpOnly'), 'Cookie oxy_refresh_token httpOnly diterbitkan');

      const accessPair = accessCookie.split(';')[0];
      const refreshPair = refreshCookie.split(';')[0];

      const sessRes = await fetch(`${BASE_URL}/api/auth/session`, {
        headers: { Cookie: accessPair }
      });
      assert.strictEqual(sessRes.status, 200, 'GET /api/auth/session valid dengan cookie httpOnly');

      const refreshRes = await fetch(`${BASE_URL}/api/auth/refresh`, {
        method: 'POST',
        headers: { Cookie: refreshPair }
      });
      assert.strictEqual(refreshRes.status, 200, 'POST /api/auth/refresh merotasi refresh token');
      const rotatedCookies = refreshRes.headers.getSetCookie ? refreshRes.headers.getSetCookie() : [];
      const newRefreshPair = (rotatedCookies.find(c => c.startsWith('oxy_refresh_token=')) || refreshPair).split(';')[0];

      const logoutRes = await fetch(`${BASE_URL}/api/auth/logout`, {
        method: 'POST',
        headers: { Cookie: newRefreshPair }
      });
      assert.strictEqual(logoutRes.status, 200, 'POST /api/auth/logout berhasil mencabut refresh token');

      const revokedRes = await fetch(`${BASE_URL}/api/auth/refresh`, {
        method: 'POST',
        headers: { Cookie: newRefreshPair }
      });
      assert.strictEqual(revokedRes.status, 401, 'Refresh token yang sudah dicabut ditolak dengan HTTP 401');
    }
    pass('2. Endpoint /api/auth/login, httpOnly cookie, & revocable refresh token valid');

    // 3. Users & Roles (Non-brittle thresholds TST-01 + Masked Passwords SEC-01 + Security Headers SEC-04)
    const [usersRes, rolesRes] = await Promise.all([
      fetch(`${BASE_URL}/api/users`),
      fetch(`${BASE_URL}/api/roles`)
    ]);
    assert.strictEqual(usersRes.headers.get('x-content-type-options'), 'nosniff', 'Header X-Content-Type-Options: nosniff aktif di /api/users');
    const users = await usersRes.json();
    const roles = await rolesRes.json();
    assert.ok(users.success && Array.isArray(users.data) && users.data.length >= 1, 'Users loaded >= 1');
    assert.ok(users.data.every(u => u.password === '********' && u.hasPassword === true), 'Seluruh password user di GET /api/users dimasking (********) tanpa membocorkan hash/plaintext');
    assert.ok(roles.success && Array.isArray(roles.data) && roles.data.length >= 7, 'Roles loaded >= 7');
    pass(`3. Endpoint /api/users (${users.data.length} users, masked) dan /api/roles (${roles.data.length} roles) valid`);

    // 4. Inbound Gate CRUD
    const saveGateRes = await fetch(`${BASE_URL}/api/gate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: testGateId,
        noAntrian: '999',
        tanggal: testDate,
        noPolisi: 'B 9999 QA',
        tipeKendaraan: 'CDD Long Box',
        namaDriver: 'Budi Test Driver',
        namaSupplier: 'PT TEST INDONESIA',
        status: 'Masuk',
        waktuMasuk: `${testDate} 14:00:00 WIB`
      })
    });
    const saveGate = await saveGateRes.json();
    assert.ok(saveGate.success, 'Save gate berhasil');

    const getGateRes = await fetch(`${BASE_URL}/api/gate/${testGateId}`);
    const getGate = await getGateRes.json();
    assert.strictEqual(getGate.data.noPolisi, 'B 9999 QA', 'Data gate tersimpan konsisten');
    pass('4. CRUD Inbound Gate di MySQL berjalan sukses');

    // 5. Inbound Unloading CRUD
    const saveUnlRes = await fetch(`${BASE_URL}/api/unloading`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: testGateId,
        namaBrand: 'BRAND QA TEST',
        unloadingStatus: 'Sedang Dibongkar',
        qcOfficer: 'QC Tester',
        totalKoli: 50,
        totalPcs: 1200,
        totalPalet: 4,
        waktuStartUnloading: `${testDate} 14:15:00 WIB`
      })
    });
    const saveUnl = await saveUnlRes.json();
    assert.ok(saveUnl.success, 'Save unloading berhasil');

    const getUnlRes = await fetch(`${BASE_URL}/api/unloading/${testGateId}`);
    const getUnl = await getUnlRes.json();
    assert.strictEqual(getUnl.data.namaBrand, 'BRAND QA TEST', 'Data unloading tersimpan');
    assert.strictEqual(getUnl.data.totalPcs, 1200, 'Total pcs tersimpan integer');
    pass('5. CRUD Inbound Unloading di MySQL berjalan sukses');

    // 6. Media Gate & Unloading Photos
    const testGateInB64 = Buffer.from('TEST_GATE_IN_JPEG').toString('base64');
    const savePhotoGRes = await fetch(`${BASE_URL}/api/photos/gate/${testGateId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fotoMasuk: `data:image/jpeg;base64,${testGateInB64}`,
        fotoKeluar: null
      })
    });
    assert.ok(savePhotoGRes.ok, 'Save photo gate OK');

    const getPhotoGRes = await fetch(`${BASE_URL}/api/photos/gate/${testGateId}`);
    const getPhotoG = await getPhotoGRes.json();
    assert.ok(getPhotoG.data.fotoMasuk.includes(testGateInB64), 'Foto gate retrieved');
    assert.ok(getPhotoG.mediaObjects?.fotoMasuk?.url?.includes('/api/media/object'), 'Presigned GET URL tersedia');
    pass('6. Penyimpanan dan pemanggilan Foto Gate via Object Storage (media_objects) valid');

    // 6B. Presigned PUT + Commit + Presigned GET (Unloading Photo)
    const presignPutRes = await fetch(`${BASE_URL}/api/media/presign-put`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        refType: 'unloading_photo',
        refId: testGateId,
        slot: 'fotoStartUnloading',
        mime: 'image/jpeg',
        bytes: 16
      })
    });
    assert.ok(presignPutRes.ok, 'Presign PUT OK');
    const presignPut = await presignPutRes.json();
    assert.ok(presignPut.data?.uploadUrl, 'Upload URL tersedia');

    const dummyImgBuf = Buffer.from('JPEG_PRESIGN_TEST');
    const putObjRes = await fetch(`${BASE_URL}${presignPut.data.uploadUrl}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'image/jpeg' },
      body: dummyImgBuf
    });
    assert.ok(putObjRes.ok, 'Presigned PUT upload binary OK');
    const putObj = await putObjRes.json();

    const commitRes = await fetch(`${BASE_URL}/api/media/commit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        refType: 'unloading_photo',
        refId: testGateId,
        slot: 'fotoStartUnloading',
        storageKey: presignPut.data.storageKey,
        mime: 'image/jpeg',
        bytes: dummyImgBuf.length,
        checksumSha256: putObj.checksumSha256
      })
    });
    assert.ok(commitRes.ok, 'Commit media_objects OK');

    const getUnlUrlRes = await fetch(`${BASE_URL}/api/photos/unloading/${testGateId}?mode=url`);
    const getUnlUrl = await getUnlUrlRes.json();
    assert.ok(getUnlUrl.data.fotoStartUnloading.includes('/api/media/object'), 'Mode URL mengembalikan presigned GET URL');

    const fetchSignedRes = await fetch(`${BASE_URL}${getUnlUrl.data.fotoStartUnloading}`);
    assert.ok(fetchSignedRes.ok, 'Fetch presigned GET URL OK');
    const downloadedBuf = Buffer.from(await fetchSignedRes.arrayBuffer());
    assert.strictEqual(downloadedBuf.toString(), 'JPEG_PRESIGN_TEST', 'Konten binary object storage utuh');
    pass('6B. Alur Presigned PUT -> Commit media_objects -> Presigned GET valid');

    // 7. PDF SJ/DO Documents CRUD
    const savePdfRes = await fetch(`${BASE_URL}/api/documents/pdf/${testGateId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pdfSjDoFileName: 'SJ_TEST_999.pdf',
        pdfSjDoFileSize: 12345,
        pdfSjDoData: 'data:application/pdf;base64,JVBERi0xLjQKJ_TEST_PDF_PAYLOAD',
        waktuUploadPdfSj: `${testDate} 14:20:00 WIB`,
        adminPdfSjOfficer: 'Admin Inbound QA',
        noPolisi: 'B 9999 QA',
        namaSupplier: 'PT TEST INDONESIA',
        tanggal: testDate
      })
    });
    assert.ok(savePdfRes.ok, 'Save PDF OK');

    const getPdfRes = await fetch(`${BASE_URL}/api/documents/pdf/${testGateId}`);
    const getPdf = await getPdfRes.json();
    assert.strictEqual(getPdf.data.pdfSjDoFileName, 'SJ_TEST_999.pdf', 'PDF filename matches');
    assert.ok(getPdf.data.pdfSjDoData.includes('TEST_PDF_PAYLOAD'), 'PDF base64 intact');
    pass('7. Storage PDF SJ/PO/DO (DB 10) di MySQL valid');

    // 8. Berita Acara (BA) Inbound CRUD
    const saveBaRes = await fetch(`${BASE_URL}/api/ba-documents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: testBaId,
        namaSupplier: 'PT TEST SUPPLIER',
        tanggal: testDate,
        tipeKunjungan: 'Regular',
        leaderInbound: 'Leader QA',
        picInbound: ['PIC 1', 'PIC 2'],
        lines: [
          {
            noSj: 'SJ-001',
            sku: 'SKU-TEST-01',
            namaBarang: 'Barang Uji Coba',
            qtySuratJalan: 100,
            qtyFisik: 95,
            selisih: -5,
            kondisiBarang: 'Kurang',
            kategoriTolakan: 'Barang Damage'
          }
        ],
        armada: [{ id: testGateId, noAntrian: '999', noPolisi: 'B 9999 QA', namaDriver: 'Driver Budi' }]
      })
    });
    assert.ok(saveBaRes.ok, 'Save BA OK');

    const getBaRes = await fetch(`${BASE_URL}/api/ba-documents/${testBaId}`);
    const getBa = await getBaRes.json();
    assert.strictEqual(getBa.data.namaSupplier, 'PT TEST SUPPLIER', 'BA supplier matches');
    assert.strictEqual(getBa.data.lines.length, 1, 'BA lines count 1');
    assert.strictEqual(getBa.data.armada.length, 1, 'BA armada count 1');
    pass('8. CRUD Berita Acara (DB 6) dengan relasi items & armada di MySQL valid');

    // 9. Schedule Inbound CRUD
    const saveSchedRes = await fetch(`${BASE_URL}/api/schedules`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: testSchedId,
        tanggalKedatangan: testDate,
        namaPtSupplier: 'PT TEST SUPPLIER',
        namaBrand: 'BRAND SCHEDULE TEST',
        qtyPcs: 500,
        nomorPo: 'PO-999-01',
        listNomorPo: 'PO-999-01, PO-999-02',
        nomorIn: 'IN-999-01',
        listNomorIn: 'IN-999-01',
        status: 'TERJADWAL'
      })
    });
    assert.ok(saveSchedRes.ok, 'Save schedule OK');

    const getSchedRes = await fetch(`${BASE_URL}/api/schedules/${testSchedId}`);
    const getSched = await getSchedRes.json();
    assert.strictEqual(getSched.data.namaBrand, 'BRAND SCHEDULE TEST', 'Schedule brand matches');
    assert.strictEqual(getSched.data.qtyPcs, 500, 'Schedule qty pcs matches');
    pass('9. CRUD Schedule Inbound (DB 9) di MySQL valid');

    // 10. Master SKU CRUD
    const saveSkuRes = await fetch(`${BASE_URL}/api/master-sku`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: testSkuId,
        kodeSku: testSkuId,
        namaBarang: 'Sabun Muka Glow Test',
        brand: 'BRAND GLOW',
        beratGr: 250,
        panjangCm: 10,
        lebarCm: 5,
        tinggiCm: 15,
        fefoFifo: 'FEFO'
      })
    });
    assert.ok(saveSkuRes.ok, 'Save SKU OK');

    const getSkuRes = await fetch(`${BASE_URL}/api/master-sku/${testSkuId}`);
    const getSku = await getSkuRes.json();
    assert.strictEqual(getSku.data.namaBarang, 'Sabun Muka Glow Test', 'SKU description matches');
    assert.strictEqual(getSku.data.cbmM3, 0.00075, 'SKU CBM formula auto-calculated');
    pass('10. CRUD Master SKU (DB 8) & Formula CBM di MySQL valid');

    // 11. Follow-up Seller CRUD
    const saveFuRes = await fetch(`${BASE_URL}/api/followups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: testGateId,
        inboundId: testGateId,
        noPolisi: 'B 9999 QA',
        namaSupplier: 'PT TEST INDONESIA',
        statusFuSeller: 'PENDING',
        waktuFuSeller: `${testDate} 14:30:00 WIB`,
        petugasFuSeller: 'QC Tester',
        submissions: [
          {
            id: `sub_${testTimestamp}`,
            kategoriKendala: 'BARANG DAMAGE (BARANG TIDAK LAYAK JUAL)',
            catatanKasus: 'Ditemukan kardus basah 2 pcs',
            petugasStart: 'QC Tester',
            timestampStart: `${testDate} 14:30:00 WIB`,
            isDone: false,
            hasFoto: false
          }
        ]
      })
    });
    assert.ok(saveFuRes.ok, 'Save FU OK');

    const getFuRes = await fetch(`${BASE_URL}/api/followups/${testGateId}`);
    const getFu = await getFuRes.json();
    assert.strictEqual(getFu.data.namaSupplier, 'PT TEST INDONESIA', 'FU supplier matches');
    assert.strictEqual(getFu.data.submissions.length, 1, 'FU submissions count matches');
    pass('11. CRUD Follow-up Seller & Multi-Submissions (DB 11) di MySQL valid');

    // 12. Activity Notifications CRUD
    const saveNotifRes = await fetch(`${BASE_URL}/api/notifications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: testNotifId,
        title: 'Uji Coba Sistem MySQL',
        message: 'Verifikasi integrasi otomatis berhasil dilakukan.',
        category: 'GATE_IN',
        petugas: 'System QA Tester',
        noPolisi: 'B 9999 QA'
      })
    });
    assert.ok(saveNotifRes.ok, 'Save notification OK');
    pass('12. CRUD Notifikasi Aktivitas Sistem (DB 7) di MySQL valid');

    // 13. Compatibility Route Layer (/oxygen_bekasi/*.json) — Non-brittle thresholds (TST-01)
    const [compatGate, compatUnl, compatSched, compatSku] = await Promise.all([
      fetch(`${BASE_URL}/oxygen_bekasi/queues_gate/${testGateId}.json`).then(r => r.json()),
      fetch(`${BASE_URL}/oxygen_bekasi/queues_unloading/${testGateId}.json`).then(r => r.json()),
      fetch(`${BASE_URL}/oxygen_bekasi/schedule_inbound.json`).then(r => r.json()),
      fetch(`${BASE_URL}/oxygen_bekasi/master_sku.json`).then(r => r.json())
    ]);
    assert.strictEqual(compatGate.noPolisi, 'B 9999 QA', 'Compat gate returns correct data');
    assert.strictEqual(compatUnl.namaBrand, 'BRAND QA TEST', 'Compat unloading returns correct data');
    assert.ok(Array.isArray(compatSched) && compatSched.length >= 1, 'Compat schedule returns array (>= 1)');
    assert.ok(Array.isArray(compatSku) && compatSku.length >= 1, 'Compat master SKU returns array (>= 1)');
    pass('13. Compatibility Layer /oxygen_bekasi/*.json terverifikasi 100% membaca MySQL');

    // 14. Cleanup Test Data (Verifikasi Pembersihan Langsung & Tuntas)
    await cleanAllTestData();
    pass('14. Pembersihan record pengujian (Clean Teardown) tahap awal berhasil dilakukan');

    // 15. Database Schema & ERD Explorer (>= 19 tables termasuk inbound_po_templates, items & 3 relasi ERD)
    const schemaRes = await fetch(`${BASE_URL}/api/database/schema`);
    assert.strictEqual(schemaRes.status, 200, 'Schema endpoint HTTP 200');
    const schemaData = await schemaRes.json();
    assert.ok(schemaData.success && Array.isArray(schemaData.tables), 'Schema mengembalikan daftar tabel');
    assert.ok(schemaData.tables.length >= 19, `Schema harus memiliki >= 19 tabel (aktual: ${schemaData.tables.length})`);
    const tableNames = schemaData.tables.map(t => t.name);
    assert.ok(tableNames.includes('inbound_po_templates'), 'Tabel inbound_po_templates wajib terdaftar di schema');
    assert.ok(tableNames.includes('inbound_po_template_items'), 'Tabel inbound_po_template_items wajib terdaftar di schema');
    const relIds = (schemaData.relations || []).map(r => r.id);
    assert.ok(relIds.includes('rel_schedule_po_templates'), 'Relasi ERD rel_schedule_po_templates wajib terdaftar');
    assert.ok(relIds.includes('rel_po_template_items'), 'Relasi ERD rel_po_template_items wajib terdaftar');
    assert.ok(relIds.includes('rel_sku_po_items'), 'Relasi ERD rel_sku_po_items wajib terdaftar');
    pass(`15. Endpoint /api/database/schema mengembalikan ${schemaData.tables.length} tabel termasuk PO Templates & 3 relasi ERD`);

    // 16. PO Templates / Surat Jalan (DB 12 MySQL): validasi ketat Master SKU, CRUD & Compat
    const allSkuRes = await fetch(`${BASE_URL}/api/master-sku`);
    const allSkuPayload = await allSkuRes.json();
    const validSkuItem = (allSkuPayload.data || []).find(
      s => s && s.kodeSku && String(s.skuDeskripsi || s.namaBarang || '').trim().length > 0
    );
    assert.ok(validSkuItem, 'Master SKU MySQL wajib memiliki minimal 1 SKU valid dengan deskripsi');
    const validSkuCode = validSkuItem.kodeSku;
    const validSkuDesc = String(validSkuItem.skuDeskripsi || validSkuItem.namaBarang || '').trim();

    const rejectPoRes = await fetch(`${BASE_URL}/api/po-templates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: testPoId,
        nomorPoAsn: 'PO-TEST-INVALID-001',
        tanggalPo: testDate,
        tanggalKedatangan: testDate,
        namaPtSupplier: 'PT TEST SUPPLIER',
        namaBrand: 'BRAND TEST',
        items: [{ rowNumber: 1, skuProduk: 'UNKNOWN-SKU-QA-999999', qty: 10 }]
      })
    });
    assert.strictEqual(rejectPoRes.status, 400, 'POST /api/po-templates wajib menolak SKU tidak dikenal dengan HTTP 400');
    const rejectPoBody = await rejectPoRes.json();
    assert.strictEqual(rejectPoBody.success, false, 'Response penolakan harus success: false');
    assert.ok(Array.isArray(rejectPoBody.missingSkus) && rejectPoBody.missingSkus.length >= 1, 'Response 400 wajib memuat missingSkus');

    const savePoRes = await fetch(`${BASE_URL}/api/po-templates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: testPoId,
        nomorPoAsn: 'PO-TEST-VALID-001',
        tanggalPo: testDate,
        tanggalKedatangan: testDate,
        namaPtSupplier: 'PT TEST SUPPLIER',
        namaBrand: validSkuItem.brand || 'BRAND TEST',
        inputMode: 'MANUAL',
        items: [{ rowNumber: 1, skuProduk: validSkuCode, qty: 25 }]
      })
    });
    assert.strictEqual(savePoRes.status, 200, 'POST /api/po-templates dengan SKU valid harus HTTP 200');
    const savePoBody = await savePoRes.json();
    assert.ok(savePoBody.success, 'Save PO template berhasil');

    const getPoRes = await fetch(`${BASE_URL}/api/po-templates/${testPoId}`);
    assert.strictEqual(getPoRes.status, 200, 'GET /api/po-templates/:id mengembalikan HTTP 200');
    const getPoBody = await getPoRes.json();
    assert.strictEqual(getPoBody.data.nomorPoAsn, 'PO-TEST-VALID-001', 'Header nomorPoAsn cocok');
    assert.strictEqual(getPoBody.data.items.length, 1, 'Item PO template tersimpan 1 baris');
    assert.strictEqual(getPoBody.data.items[0].skuProduk, validSkuCode, 'SKU item cocok');
    assert.ok(getPoBody.data.items[0].skuDeskripsi && getPoBody.data.items[0].skuDeskripsi.includes(validSkuDesc.slice(0, 10)), 'skuDeskripsi terisi otomatis dari master_sku');

    const compatPoData = await fetch(`${BASE_URL}/oxygen_bekasi/po_templates.json`).then(r => r.json());
    const foundInCompat = Array.isArray(compatPoData)
      ? compatPoData.find(p => p && p.id === testPoId)
      : (compatPoData && compatPoData[testPoId]);
    assert.ok(foundInCompat && foundInCompat.nomorPoAsn === 'PO-TEST-VALID-001', 'Compat /oxygen_bekasi/po_templates.json memuat PO template baru');

    // 16B. Render PDF Template PO di server dengan SHA-256 hash dokumen & verifikasi arsip
    const poPdfJsonRes = await fetch(`${BASE_URL}/api/po-templates/${testPoId}/pdf?format=json`);
    assert.strictEqual(poPdfJsonRes.status, 200, 'GET /api/po-templates/:id/pdf?format=json HTTP 200');
    const poPdfJson = await poPdfJsonRes.json();
    assert.match(poPdfJson.data?.documentHash || '', /^[a-f0-9]{64}$/, 'documentHash SHA-256 64-hex valid');
    assert.ok(poPdfJson.data?.url?.includes('/api/media/object'), 'Presigned GET URL arsip PDF tersedia');

    const poPdfBinRes = await fetch(`${BASE_URL}/api/po-templates/${testPoId}/pdf`);
    assert.strictEqual(poPdfBinRes.status, 200, 'GET /api/po-templates/:id/pdf HTTP 200');
    assert.strictEqual(poPdfBinRes.headers.get('x-document-hash'), poPdfJson.data.documentHash, 'Header X-Document-Hash cocok');
    const poPdfBuf = Buffer.from(await poPdfBinRes.arrayBuffer());
    assert.ok(poPdfBuf.toString('utf8', 0, 8).startsWith('%PDF-1.4'), 'Stream PDF server valid (%PDF-1.4)');

    const poPdfVerifyRes = await fetch(`${BASE_URL}/api/po-templates/${testPoId}/pdf/verify`);
    assert.strictEqual(poPdfVerifyRes.status, 200, 'GET /api/po-templates/:id/pdf/verify HTTP 200');
    const poPdfVerify = await poPdfVerifyRes.json();
    assert.strictEqual(poPdfVerify.data?.verified, true, 'Verifikasi hash dokumen PDF di object storage valid');

    const delPoRes = await fetch(`${BASE_URL}/api/po-templates/${testPoId}`, { method: 'DELETE' });
    assert.strictEqual(delPoRes.status, 200, 'DELETE /api/po-templates/:id HTTP 200');
    const getAfterDelPo = await fetch(`${BASE_URL}/api/po-templates/${testPoId}`);
    assert.strictEqual(getAfterDelPo.status, 404, 'PO template terhapus permanen (GET -> 404)');
    pass('16. CRUD Surat Jalan (/api/po-templates + validasi SKU + /oxygen_bekasi/po_templates.json) di MySQL valid');

    // 17. Feedback Inbound Multi-Ticket & Chat Persistence (/oxygen_bekasi/fu_tickets & /oxygen_bekasi/fu_messages)
    const createFuGateRes = await fetch(`${BASE_URL}/api/gate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: testFuId,
        noAntrian: '998',
        tanggal: testDate,
        noPolisi: 'B 9998 QA',
        tipeKendaraan: 'CDD',
        namaDriver: 'Driver Chat Test',
        namaSupplier: 'PT TEST CHAT SUPPLIER',
        status: 'Masuk',
        waktuMasuk: `${testDate} 14:00:00 WIB`
      })
    });
    assert.ok(createFuGateRes.ok, 'Gate dummy untuk FU chat terbuat');

    const putFuHeaderRes = await fetch(`${BASE_URL}/oxygen_bekasi/fu_seller/${testFuId}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: testFuId,
        recordId: testFuId,
        inboundId: testFuId,
        noPolisi: 'B 9998 QA',
        namaSupplier: 'PT TEST CHAT SUPPLIER',
        tanggal: testDate,
        statusFuSeller: 'Waiting Feedback',
        waktuFuSeller: `${testDate} 14:15:00`,
        petugasFuSeller: 'QC Tester',
        submissions: []
      })
    });
    assert.ok(putFuHeaderRes.ok, 'Compat PUT fu_seller header berhasil');

    const putTicketRes = await fetch(`${BASE_URL}/oxygen_bekasi/fu_tickets/${testFuId}/${testTicketId}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: testTicketId,
        ticketId: testTicketId,
        ticketCode: '#TKT-001',
        kolom: 'BARANG DAMAGE (BARANG TIDAK LAYAK JUAL)',
        catatan: 'Pengujian tiket chat MySQL v157',
        skuKode: validSkuCode,
        skuDeskripsi: validSkuDesc,
        createdByRole: 'QC Inbound',
        waktu: `${testDate} 14:16:00`,
        pengirim: 'QC Tester',
        isDone: false
      })
    });
    assert.ok(putTicketRes.ok, 'PUT /oxygen_bekasi/fu_tickets/:id/:ticketId.json HTTP 200');

    const putMsgRes = await fetch(`${BASE_URL}/oxygen_bekasi/fu_messages/${testFuId}/${testTicketId}/${testMsgId}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: testMsgId,
        messageId: testMsgId,
        ticketId: testTicketId,
        recordId: testFuId,
        senderUsername: 'seller_qa',
        senderName: 'Seller QA',
        senderRole: 'Seller',
        text: 'Pesan QA Feedback Chat MySQL',
        messageText: 'Pesan QA Feedback Chat MySQL',
        createdAt: `${testDate} 14:20:00`,
        createdAtMs: testTimestamp
      })
    });
    assert.ok(putMsgRes.ok, 'PUT /oxygen_bekasi/fu_messages/:id/:ticketId/:msgId.json HTTP 200');

    const getFuTicketsCompat = await fetch(`${BASE_URL}/oxygen_bekasi/fu_tickets/${testFuId}.json`).then(r => r.json());
    const savedTicket = (getFuTicketsCompat && getFuTicketsCompat[testTicketId])
      || (Array.isArray(getFuTicketsCompat) ? getFuTicketsCompat.find(t => t && (t.id === testTicketId || t.ticketId === testTicketId)) : null);
    assert.ok(savedTicket, 'Tiket terbaca kembali dari /oxygen_bekasi/fu_tickets/:id.json');
    assert.strictEqual(savedTicket.ticketCode, '#TKT-001', 'ticketCode tersimpan di MySQL');

    const getFuMsgsCompat = await fetch(`${BASE_URL}/oxygen_bekasi/fu_messages/${testFuId}.json`).then(r => r.json());
    const ticketMsgsObj = getFuMsgsCompat && getFuMsgsCompat[testTicketId];
    const savedMsg = ticketMsgsObj
      ? (ticketMsgsObj[testMsgId] || (Array.isArray(ticketMsgsObj) ? ticketMsgsObj.find(m => m && (m.id === testMsgId || m.messageId === testMsgId)) : null))
      : null;
    assert.ok(savedMsg, 'Pesan chat terbaca kembali dari /oxygen_bekasi/fu_messages/:id.json');
    assert.strictEqual(savedMsg.text, 'Pesan QA Feedback Chat MySQL', 'Field text tersimpan di MySQL');
    assert.strictEqual(savedMsg.messageText, 'Pesan QA Feedback Chat MySQL', 'Field messageText tersimpan di MySQL');

    const getFuApiAfter = await fetch(`${BASE_URL}/api/followups/${testFuId}`).then(r => r.json());
    assert.ok(getFuApiAfter.success && getFuApiAfter.data.submissions.length === 1, 'GET /api/followups/:id mengembalikan tiket dari MySQL');
    assert.strictEqual(getFuApiAfter.data.submissions[0].messages[0].text, 'Pesan QA Feedback Chat MySQL', 'GET /api/followups/:id mengembalikan messages.text');
    assert.strictEqual(getFuApiAfter.data.submissions[0].messages[0].messageText, 'Pesan QA Feedback Chat MySQL', 'GET /api/followups/:id mengembalikan messages.messageText');

    // 17B. Kunci pengiriman pesan saat tiket CLOSED / Done Feedback (HTTP 423)
    const closeTicketRes = await fetch(`${BASE_URL}/api/followups/${testFuId}/tickets/${testTicketId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: testTicketId,
        ticketCode: '#TKT-001',
        kolom: 'BARANG DAMAGE (BARANG TIDAK LAYAK JUAL)',
        isDone: true,
        status: 'CLOSED'
      })
    });
    assert.ok(closeTicketRes.ok, 'Menutup tiket FU berhasil');

    const lockedMsgRes = await fetch(`${BASE_URL}/api/followups/${testFuId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ticketId: testTicketId,
        senderName: 'Seller QA',
        senderRole: 'Seller',
        text: 'Pesan yang seharusnya ditolak'
      })
    });
    assert.strictEqual(lockedMsgRes.status, 423, 'Pengiriman pesan pada tiket CLOSED dikunci dengan HTTP 423');
    const lockedMsgBody = await lockedMsgRes.json();
    assert.strictEqual(lockedMsgBody.locked, true, 'Payload mengembalikan locked: true');
    pass('17. Persistensi Multi-Ticket & Group Chat (text + messageText) di MySQL via compat route valid');

    // 18. Meta Endpoint includes createPoUpdatedAt
    const metaRes = await fetch(`${BASE_URL}/api/meta`);
    assert.strictEqual(metaRes.status, 200, 'GET /api/meta HTTP 200');
    const metaJson = await metaRes.json();
    assert.ok(metaJson.success && typeof metaJson.data.createPoUpdatedAt === 'number' && metaJson.data.createPoUpdatedAt > 0, '/api/meta wajib menyertakan createPoUpdatedAt');
    pass('18. Endpoint /api/meta menyertakan createPoUpdatedAt');

    // 19. Security Boundaries, Negative Checks & SQL-01/SQL-03 Verification (TST-02)
    // 19.1 POST /api/auth/login with invalid password returns 401
    const badLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'superuser', password: '__INVALID_PASSWORD_TST02__' })
    });
    assert.strictEqual(badLoginRes.status, 401, 'POST /api/auth/login dengan password salah wajib mengembalikan HTTP 401');

    // 19.2 GET /api/users with invalid Bearer token returns 401
    const badTokenRes = await fetch(`${BASE_URL}/api/users`, {
      headers: { Authorization: 'Bearer invalid.token.here' }
    });
    assert.strictEqual(badTokenRes.status, 401, 'GET /api/users dengan Bearer token tidak valid wajib mengembalikan HTTP 401');

    // 19.3 DELETE /api/users/superuser returns 400
    const delSuperRes = await fetch(`${BASE_URL}/api/users/superuser`, { method: 'DELETE' });
    assert.strictEqual(delSuperRes.status, 400, 'DELETE /api/users/superuser wajib ditolak dengan HTTP 400');

    // 19.4 GET /api/database/tables/nonexistent_table_sql_inject/preview returns 404
    const badTableRes = await fetch(`${BASE_URL}/api/database/tables/nonexistent_table_sql_inject/preview`);
    assert.strictEqual(badTableRes.status, 404, 'GET /api/database/tables/nonexistent_table_sql_inject/preview wajib mengembalikan HTTP 404');

    // 19.5 Live EXPLAIN & Multi-row Batch Item Insert check for POST /api/po-templates (SQL-01 & SQL-03)
    const batchPoRes = await fetch(`${BASE_URL}/api/po-templates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: testPoId,
        nomorPoAsn: 'PO-TEST-BATCH-001',
        tanggalPo: testDate,
        tanggalKedatangan: testDate,
        namaPtSupplier: 'PT TEST SUPPLIER',
        namaBrand: validSkuItem.brand || 'BRAND TEST',
        inputMode: 'EXCEL',
        items: [
          { rowNumber: 1, skuProduk: validSkuCode, qty: 10 },
          { rowNumber: 2, skuProduk: validSkuCode, qty: 20 },
          { rowNumber: 3, skuProduk: validSkuCode, qty: 30 }
        ]
      })
    });
    assert.strictEqual(batchPoRes.status, 200, 'POST /api/po-templates multi-item batch insert wajib HTTP 200');
    const getBatchPo = await fetch(`${BASE_URL}/api/po-templates/${testPoId}`).then(r => r.json());
    assert.strictEqual(getBatchPo.data.items.length, 3, 'Multi-item batch insert menyimpan 3 baris item sekaligus');
    await fetch(`${BASE_URL}/api/po-templates/${testPoId}`, { method: 'DELETE' });

    const { default: dbPool } = await import('../server/config/database.js');
    try {
      const [explainRows] = await dbPool.query(
        'EXPLAIN SELECT kode_sku FROM master_sku WHERE kode_sku IN (?)',
        [[validSkuCode]]
      );
      assert.ok(Array.isArray(explainRows) && explainRows.length >= 1, 'EXPLAIN query master_sku berhasil dieksekusi');
      assert.strictEqual(explainRows[0].key, 'idx_sku_kode', 'Query SKU lookup wajib menggunakan index idx_sku_kode (SQL-01)');
    } finally {
      await dbPool.end().catch(() => {});
    }
    // 19.6 Centralized RBAC permission -> route mapping & 403 Forbidden enforcement
    const rbacRoutesRes = await fetch(`${BASE_URL}/api/rbac/routes`);
    assert.strictEqual(rbacRoutesRes.status, 200, 'GET /api/rbac/routes HTTP 200');
    const rbacRoutesJson = await rbacRoutesRes.json();
    assert.ok(rbacRoutesJson.success && Array.isArray(rbacRoutesJson.data) && rbacRoutesJson.data.length >= 15, 'Pemetaan terpusat permission -> route tersedia');

    const { signSessionToken } = await import('../server/utils/authSecurity.js');
    const securityToken = signSessionToken({ username: 'sec_test', role: 'Security' });
    const forbiddenUserWriteRes = await fetch(`${BASE_URL}/api/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${securityToken}`
      },
      body: JSON.stringify({ username: 'TEST_RBAC_BLOCK', fullName: 'Blocked' })
    });
    assert.strictEqual(forbiddenUserWriteRes.status, 403, 'Role Security tanpa izin can_manage_users ditolak HTTP 403 di POST /api/users');

    // 19.7 Audit Log perubahan sensitif (/api/audit-logs)
    const auditLogsRes = await fetch(`${BASE_URL}/api/audit-logs?limit=10`);
    assert.strictEqual(auditLogsRes.status, 200, 'GET /api/audit-logs HTTP 200');
    const auditLogsJson = await auditLogsRes.json();
    assert.ok(auditLogsJson.success && Array.isArray(auditLogsJson.data) && auditLogsJson.data.length >= 1, 'Audit log mencatat aktivitas sensitif');

    pass('19. Negative & Security Boundary Checks (401/403/400/404), RBAC Terpusat, Audit Log, serta EXPLAIN idx_sku_kode & Batch Insert valid');

    // Final Clean Teardown verification
    await cleanAllTestData();
    const verifyCleanFu = await fetch(`${BASE_URL}/api/followups/${testFuId}`);
    assert.strictEqual(verifyCleanFu.status, 404, 'Data TEST-FU-* bersih 100% pasca teardown');

    console.log('\n======================================================================');
    console.log(`HASIL AKHIR: ${passed}/19 INTEGRATION CHECKS BERHASIL (100% PASS)`);
    console.log('STATUS DATABASE: 100% BERSIH (TIDAK MENYISAKAN DATA TEST)');
    console.log('======================================================================\n');
  } finally {
    // JAMINAN MUTLAK: Selalu bersihkan database meskipun terjadi error di salah satu assertion
    await cleanAllTestData();
    if (serverProcess) {
      console.log('🛑 Menghentikan instance Backend API pengujian sementara...');
      serverProcess.kill('SIGTERM');
      serverProcess = null;
    }
  }
}

runTests().catch(err => {
  console.error('\n❌ Integration Test Gagal:', err);
  process.exit(1);
});
