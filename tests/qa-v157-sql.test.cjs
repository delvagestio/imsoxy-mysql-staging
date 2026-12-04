/**
 * QA / QC AUDIT TEST SUITE — IMS SQL v1.5.7 + DB12 MySQL Upgrade
 * Memverifikasi secara menyeluruh:
 * 1. Upgrade Global v1.5.7 across package.json, index.html, public/core.js.
 * 2. Integritas HTML & Arsitektur MySQL: 0 duplicate IDs, 0 crypto-engine.js / OxyCrypto / RTDB-only modals,
 *    MySQL Database Schema & ERD Explorer utuh (#viewCloudDb & #modalTablePreview), 12-cluster sync ready.
 * 3. Surat Jalan (#viewCreatePo): layout bersih tanpa DB labels di header & tanpa 4 kartu metrik, accordion SKU,
 *    parseCreatePoWorkbookRows, validateCreatePoItemsAgainstMasterSku, buildCreatePoPdfDoc (RECEIVING (ASN),
 *    anti-orphan continuation header, kolom CHECK FISIK bersih), PDF Preview modal & DB12 MySQL compat.
 * 4. Feedback Inbound (#viewFeedbackInbound): armada dropdown di #fuSellerModal, Group Chat text/messageText sync,
 *    RBAC 9 roles + 10 permission baru, multi-ticket SLA calculation, tanpa DB labels.
 * 5. Data BA Inbound Preview PDF (previewBaInboundPdf, #baInboundPdfPreviewModal).
 * 6. Verifikasi sintaks `node --check` pada SELURUH file JS (public, server, scripts).
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const { execFileSync } = require('child_process');

console.log('======================================================================');
console.log('TEST SUITE: QA / QC AUDIT IMS SQL v1.5.7 + DB12 MYSQL UPGRADE');
console.log('======================================================================\n');

const rootDir = path.join(__dirname, '..');
const pkgJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const coreJs = fs.readFileSync(path.join(rootDir, 'public', 'core.js'), 'utf8');
const dbJs = fs.readFileSync(path.join(rootDir, 'public', 'db.js'), 'utf8');
const authJs = fs.readFileSync(path.join(rootDir, 'public', 'auth.js'), 'utf8');
const opsJs = fs.readFileSync(path.join(rootDir, 'public', 'ops.js'), 'utf8');
const monitorJs = fs.readFileSync(path.join(rootDir, 'public', 'monitor.js'), 'utf8');
const exportJs = fs.readFileSync(path.join(rootDir, 'public', 'export.js'), 'utf8');
const scheduleJs = fs.readFileSync(path.join(rootDir, 'public', 'schedule-inbound.js'), 'utf8');
const masterSkuJs = fs.readFileSync(path.join(rootDir, 'public', 'master-sku.js'), 'utf8');
const syncScriptJs = fs.readFileSync(path.join(rootDir, 'scripts', 'sync-firebase-to-mysql.js'), 'utf8');

const EXPECTED_DB12_URL = 'https://ims-oxy-db12-createpo-default-rtdb.asia-southeast1.firebasedatabase.app';

let passed = 0;
function test(desc, fn) {
  try {
    fn();
    console.log(`  [PASS] ${desc}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${desc}: ${err.message}`);
    process.exit(1);
  }
}

async function testAsync(desc, fn) {
  try {
    await fn();
    console.log(`  [PASS] ${desc}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${desc}: ${err.message}`);
    process.exit(1);
  }
}

function getSlice(html, startMarker, endMarker) {
  const s = html.indexOf(startMarker);
  const e = html.indexOf(endMarker, s);
  assert(s !== -1 && e > s, `Blok HTML antara "${startMarker}" dan "${endMarker}" harus ditemukan`);
  return html.slice(s, e);
}

function collectFilesRecursive(dir, exts) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursive(full, exts));
    } else if (exts.some(ext => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

(async () => {
// ============================================================================
// BAGIAN 1: UPGRADE VERSI v1.5.7 & INTEGRITAS ARSITEKTUR MYSQL
// ============================================================================
console.log('--- BAGIAN 1: UPGRADE VERSI v1.5.7 & ARSITEKTUR MYSQL ---');

test('package.json memiliki version "1.5.7", script db:migrate, dan test suite lengkap', () => {
  assert.strictEqual(pkgJson.version, '1.5.7', 'package.json version wajib 1.5.7');
  assert(pkgJson.scripts && pkgJson.scripts['db:migrate'], 'package.json wajib memiliki script db:migrate');
  assert(pkgJson.scripts['db:migrate'].includes('migrate-v157-db12.js'), 'db:migrate wajib menjalankan scripts/migrate-v157-db12.js');
  const testScript = String(pkgJson.scripts.test || '');
  ['qa-v157-sql.test.cjs', 'qa-mobile-ui.test.cjs', 'qa-mobile-schedule.test.cjs', 'qa-mobile-modals.test.cjs'].forEach(t => {
    assert(testScript.includes(t), `npm test wajib menjalankan ${t}`);
  });
});

test('public/core.js dan index.html sinkron pada versi v1.5.7 dan cache-buster v1.5.7-mob6', () => {
  assert(coreJs.includes('APP_VERSION = "1.5.7"') || coreJs.includes("APP_VERSION = '1.5.7'"), 'APP_VERSION wajib 1.5.7 di public/core.js');
  assert(coreJs.includes('APP_RELEASE_VERSION = "1.5.7"') || coreJs.includes("APP_RELEASE_VERSION = '1.5.7'"), 'APP_RELEASE_VERSION wajib 1.5.7 di public/core.js');
  assert(indexHtml.includes('<span id="sidebarVersionLabel">Version 1.5.7</span>'), 'Sidebar version label wajib Version 1.5.7');
  assert(indexHtml.includes('/styles.css?v=1.5.7-mob6'), 'styles.css wajib cache-buster ?v=1.5.7-mob6');
  assert(indexHtml.includes('/core.js?v=1.5.7-mob6'), 'core.js wajib cache-buster ?v=1.5.7-mob6');
  assert(indexHtml.includes('/auth.js?v=1.5.7-mob6'), 'auth.js wajib cache-buster ?v=1.5.7-mob6');
  assert(indexHtml.includes('/schedule-inbound.js?v=1.5.7-mob6'), 'schedule-inbound.js wajib cache-buster ?v=1.5.7-mob6');
  assert(indexHtml.includes('/speaker-alert.js?v=1.5.7-mob1'), 'speaker-alert.js wajib cache-buster ?v=1.5.7-mob1');
});

test('Zero duplicate IDs di seluruh index.html', () => {
  const allIds = [...indexHtml.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  const counts = {};
  for (const id of allIds) counts[id] = (counts[id] || 0) + 1;
  const duplicates = Object.entries(counts).filter(([, c]) => c > 1);
  assert.strictEqual(duplicates.length, 0, `Ditemukan ID duplikat di index.html: ${JSON.stringify(duplicates)}`);
});

test('Zero crypto-engine.js, zero OxyCrypto, dan zero modal/banner khusus RTDB di IMS SQL', () => {
  assert(!fs.existsSync(path.join(rootDir, 'public', 'crypto-engine.js')), 'public/crypto-engine.js tidak boleh ada di IMS SQL');
  assert(!indexHtml.includes('crypto-engine.js'), 'index.html tidak boleh memuat crypto-engine.js');

  const frontendFiles = collectFilesRecursive(path.join(rootDir, 'public'), ['.js']);
  for (const f of frontendFiles) {
    const content = fs.readFileSync(f, 'utf8');
    assert(!content.includes('OxyCrypto'), `File ${path.basename(f)} tidak boleh mereferensikan OxyCrypto`);
  }
  assert(!indexHtml.includes('OxyCrypto'), 'index.html tidak boleh mereferensikan OxyCrypto');

  ['archiveModeBanner', 'gdriveSetupModal', 'firstTimeSetupModal', 'firstTimeSetupBanner'].forEach(rtdbOnlyId => {
    assert(!indexHtml.includes(`id="${rtdbOnlyId}"`), `Element RTDB-only #${rtdbOnlyId} tidak boleh ada di IMS SQL index.html`);
  });

  ['schedule-inbound.js', 'ops.js', 'master-sku.js'].forEach(modName => {
    const modContent = fs.readFileSync(path.join(rootDir, 'public', modName), 'utf8');
    assert(!modContent.includes('fetchFirebaseJson'), `public/${modName} tidak boleh memakai fetchFirebaseJson`);
    assert(!modContent.includes('prepareEncryptedWireObject'), `public/${modName} tidak boleh memakai prepareEncryptedWireObject`);
  });
});

test('MySQL ERD Explorer (#viewCloudDb, #modalTablePreview) & DB12 12-Cluster Config utuh', () => {
  const erdIds = [
    'viewCloudDb', 'erdDbNameText', 'btnRefreshErdSchema', 'erdTotalTablesCount',
    'erdTotalRowsCount', 'erdTotalSizeFormatted', 'erdHostPortText',
    'btnTabErdDiagram', 'btnTabErdTables', 'btnTabErdSyncConfig',
    'panelErdDiagram', 'erdVisualContainer', 'panelErdTables', 'erdTableSearchInput',
    'erdTableListBody', 'panelErdSyncConfig', 'modalTablePreview', 'inputCloudDbUrl12'
  ];
  erdIds.forEach(id => {
    assert(indexHtml.includes(`id="${id}"`), `Elemen MySQL ERD Explorer #${id} wajib tetap ada di index.html`);
  });

  assert(dbJs.includes('function detectMysqlBackend') || dbJs.includes('async function detectMysqlBackend'), 'detectMysqlBackend wajib ada di db.js');
  assert(dbJs.includes('window.isMysqlMode') || dbJs.includes('let isMysqlMode') || dbJs.includes('function isMysqlMode'), 'isMysqlMode wajib ada di db.js');
  assert(dbJs.includes('function startCloudStream'), 'startCloudStream SSE wajib ada di db.js');
  assert(dbJs.includes('loadDatabaseSchemaAndErd'), 'loadDatabaseSchemaAndErd wajib ada di db.js');
  assert(dbJs.includes('renderErdAll'), 'renderErdAll wajib ada di db.js');
  assert(dbJs.includes('openTablePreviewModal'), 'openTablePreviewModal wajib ada di db.js');
  assert(dbJs.includes('Surat Jalan & Template PO'), 'DOMAIN_STYLES di db.js wajib memuat Surat Jalan & Template PO');
  assert(authJs.includes("clouddb:") && authJs.includes('loadDatabaseSchemaAndErd'), 'auth.js wajib mempertahankan tab clouddb -> loadDatabaseSchemaAndErd');

  assert(coreJs.includes(EXPECTED_DB12_URL), 'DEFAULT_MULTI_DB_URLS.db12 wajib ada di core.js');
  assert(dbJs.includes(EXPECTED_DB12_URL), 'Fallback db12 wajib ada di db.js');
  assert(dbJs.includes('createPoUpdatedAt'), 'db.js wajib memantau createPoUpdatedAt');
  assert(syncScriptJs.includes(EXPECTED_DB12_URL) && syncScriptJs.includes('inbound_po_templates'), 'scripts/sync-firebase-to-mysql.js wajib mendukung cluster db12 & inbound_po_templates');
});

// ============================================================================
// INISIALISASI SANDBOX VM UNTUK UJI FUNGSIONAL SURAT JALAN, FEEDBACK & BA PDF
// ============================================================================
const storageMap = new Map();
const localStorageMock = {
  getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
  setItem: (k, v) => storageMap.set(k, String(v)),
  removeItem: (k) => storageMap.delete(k),
  clear: () => storageMap.clear()
};

const domElements = new Map();
function makeMockEl(id) {
  const classes = new Set();
  return {
    id,
    value: '',
    innerText: '',
    innerHTML: '',
    textContent: '',
    src: '',
    disabled: false,
    options: [{ value: 'ALL' }],
    dataset: {},
    style: {},
    scrollTop: 0,
    scrollHeight: 200,
    classList: {
      contains: (c) => classes.has(c),
      add: (...c) => c.forEach(x => x && classes.add(x)),
      remove: (...c) => c.forEach(x => classes.delete(x)),
      toggle: (c, f) => {
        const want = f === undefined ? !classes.has(c) : !!f;
        if (want) classes.add(c); else classes.delete(c);
        return want;
      }
    },
    setAttribute: () => {},
    getAttribute: () => null,
    addEventListener: () => {},
    querySelector: () => null,
    querySelectorAll: () => [],
    focus: () => {},
    click: () => {}
  };
}

const documentMock = {
  hidden: false,
  getElementById: (id) => {
    if (!domElements.has(id)) domElements.set(id, makeMockEl(id));
    return domElements.get(id);
  },
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener: () => {},
  removeEventListener: () => {},
  body: { style: {}, classList: { add: () => {}, remove: () => {}, contains: () => false }, appendChild: () => {}, removeChild: () => {} },
  documentElement: { style: { setProperty: () => {} }, setAttribute: () => {}, removeAttribute: () => {} }
};

const sandbox = {
  console: { log: () => {}, warn: () => {}, error: console.error, info: () => {} },
  window: {},
  document: documentMock,
  localStorage: localStorageMock,
  sessionStorage: localStorageMock,
  navigator: { onLine: true },
  addEventListener: () => {},
  removeEventListener: () => {},
  setTimeout: (fn) => (typeof fn === 'function' ? 0 : 0),
  clearTimeout: () => {},
  setInterval: () => 1,
  clearInterval: () => {},
  fetch: async () => ({ ok: true, status: 200, json: async () => ({}) }),
  fetchNoCache: async () => ({ ok: true, status: 200, json: async () => ({}) }),
  isMysqlMode: () => true,
  URL: { createObjectURL: () => 'blob:mock-pdf-url', revokeObjectURL: () => {} },
  alert: () => {},
  confirm: () => true,
  Math, Date, parseInt, parseFloat, isNaN, Number, String, Array, Object, Boolean, Map, Set, RegExp, JSON, Promise, Error,
  encodeURIComponent, decodeURIComponent,
  SLA_ANTRIAN_LIMIT_SECONDS: 7200,
  SLA_ANTRIAN_WARN_SECONDS: 5400,
  SLA_BONGKAR_LIMIT_SECONDS: 14400,
  SLA_BONGKAR_WARN_SECONDS: 10800,
  SLA_ARMADA_LIMIT_SECONDS: 57600,
  SLA_ARMADA_WARN_SECONDS: 50400
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
sandbox.getEl = (id) => documentMock.getElementById(id);

vm.createContext(sandbox);
vm.runInContext(coreJs, sandbox);
vm.runInContext(monitorJs, sandbox);
vm.runInContext(scheduleJs, sandbox);
vm.runInContext(opsJs, sandbox);
vm.runInContext(exportJs, sandbox);

// ============================================================================
// BAGIAN 2: SURAT JALAN (#viewCreatePo, ACCORDION, VALIDASI SKU, PDF)
// ============================================================================
console.log('\n--- BAGIAN 2: SURAT JALAN (PO/ASN, ACCORDION, VALIDASI SKU & PDF) ---');

test('View Surat Jalan (#viewCreatePo), Modal & tab auth.js bersih dari label DB dan 4 kartu metrik', () => {
  assert(indexHtml.includes('id="tabBtnCreatePo"'), '#tabBtnCreatePo wajib ada di Sidebar');
  assert(indexHtml.includes('id="viewCreatePo"'), '#viewCreatePo wajib ada di index.html');
  assert(indexHtml.includes('id="createPoFormModal"'), '#createPoFormModal wajib ada di index.html');
  assert(indexHtml.includes('id="createPoSkuRejectModal"'), '#createPoSkuRejectModal wajib ada di index.html');
  assert(indexHtml.includes('id="createPoPdfPreviewModal"'), '#createPoPdfPreviewModal wajib ada di index.html');
  assert(authJs.includes("createpo:") && authJs.includes("Surat Jalan"), 'DESKTOP_TAB_META.createpo wajib berlabel Surat Jalan');

  const viewCreatePoSlice = getSlice(indexHtml, 'id="viewCreatePo"', 'id="viewFeedbackInbound"');
  assert(!viewCreatePoSlice.includes('createPoStatTotalDocs'), '#viewCreatePo tidak boleh memiliki 4 kartu metrik ringkasan (mengikuti layout Kelola & Hapus Data)');

  const headerEndIdx = viewCreatePoSlice.indexOf('FILTER & PENCARIAN');
  const headerSlice = headerEndIdx > 0 ? viewCreatePoSlice.slice(0, headerEndIdx) : viewCreatePoSlice.slice(0, 1500);
  assert(!/\bDB\s*(?:8|9|10|11|12)\b/i.test(headerSlice), 'Header #viewCreatePo tidak boleh menampilkan label angka DB (DB 8/9/12)');
  assert(headerSlice.includes('Surat Jalan'), 'Header #viewCreatePo wajib berjudul Surat Jalan');
});

test('Accordion SKU Surat Jalan (toggleCreatePoDocDetail) merender sub-row rincian SKU saat diklik', () => {
  assert(scheduleJs.includes('function toggleCreatePoDocDetail'), 'toggleCreatePoDocDetail wajib ada di schedule-inbound.js');
  vm.runInContext(`
    createPoRecords = [{
      id: 'PO-ACC-1',
      nomorPoAsn: 'IN-ACC-001',
      tanggalPo: '2026-11-21',
      namaPtSupplier: 'PT PARAMA GLOBAL INSPIRA',
      namaBrand: 'SKINTIFIC',
      inputMode: 'MANUAL',
      totalSkuLines: 2,
      totalQty: 300,
      createdBy: 'Admin',
      items: [
        { skuProduk: 'SKU-1', skuDeskripsi: 'Produk Satu', skuVarian: '30g', qty: 100 },
        { skuProduk: 'SKU-2', skuDeskripsi: 'Produk Dua', skuVarian: '50ml', qty: 200 }
      ]
    }];
    window.createPoRecords = createPoRecords;
  `, sandbox);

  sandbox.renderCreatePoSection();
  const tbodyEl = documentMock.getElementById('createPoTableTbody');
  assert(!tbodyEl.innerHTML.includes('Rincian SKU Surat Jalan'), 'Sebelum toggle, sub-row accordion SKU belum terbuka');

  sandbox.toggleCreatePoDocDetail('PO-ACC-1');
  assert(tbodyEl.innerHTML.includes('Rincian SKU Surat Jalan') && tbodyEl.innerHTML.includes('Produk Satu') && tbodyEl.innerHTML.includes('Produk Dua'), 'Setelah toggleCreatePoDocDetail, sub-row rincian SKU wajib tampil');
});

test('Parser Excel Surat Jalan (parseCreatePoWorkbookRows) mempertahankan baris duplikat multi-batch & menjumlahkan Qty akurat', () => {
  const sampleSheetRows = [
    { 'SKU Produk': '72409052122', 'Qty': 200, 'Base Price': '', 'Tanggal Kadaluarsa': '' },
    { 'SKU Produk': '72409052108', 'Qty': 200, 'Base Price': '', 'Tanggal Kadaluarsa': '' },
    { 'SKU Produk': '72409052122', 'Qty': 250, 'Base Price': '', 'Tanggal Kadaluarsa': '' },
    { 'SKU Produk': '72409052108', 'Qty': 250, 'Base Price': '', 'Tanggal Kadaluarsa': '' },
    { 'SKU Produk': '72409052146', 'Qty': 440, 'Base Price': '', 'Tanggal Kadaluarsa': '' }
  ];
  const parsed = sandbox.parseCreatePoWorkbookRows(sampleSheetRows);
  assert.strictEqual(Boolean(parsed.error), false, 'Tidak boleh ada error pada format valid');
  assert.strictEqual(parsed.items.length, 5, 'Wajib mempertahankan seluruh 5 baris multi-batch');
  const totalQty = parsed.items.reduce((acc, it) => acc + it.qty, 0);
  assert.strictEqual(totalQty, 1340, 'Total Qty harus akurat 1340');
});

test('Validasi Ketat Master SKU (validateCreatePoItemsAgainstMasterSku) menolak SKU tidak terdaftar atau deskripsi kosong', () => {
  vm.runInContext(`
    masterSkuRecords = [
      { kodeSku: '72409052122', skuDeskripsi: 'Skintific 5X Ceramide Barrier Moisture Gel 30g', skuVarian: '30g' },
      { kodeSku: '72409052108', skuDeskripsi: 'Skintific 5X Ceramide Soothing Toner 80ml', skuVarian: '80ml' },
      { kodeSku: 'SKU-KOSONG-DESC', skuDeskripsi: '   ', skuVarian: '10ml' }
    ];
    window.masterSkuRecords = masterSkuRecords;
  `, sandbox);

  const validCheck = sandbox.validateCreatePoItemsAgainstMasterSku([
    { rowNumber: 2, skuProduk: '72409052122', qty: 200 },
    { rowNumber: 3, skuProduk: '72409052108', qty: 250 }
  ]);
  assert.strictEqual(validCheck.valid, true, 'Semua SKU valid harus lolos');
  assert.strictEqual(validCheck.resolvedItems[0].skuDeskripsi, 'Skintific 5X Ceramide Barrier Moisture Gel 30g');
  assert.strictEqual(validCheck.resolvedItems[0].skuVarian, '30g');

  const invalidCheck = sandbox.validateCreatePoItemsAgainstMasterSku([
    { rowNumber: 2, skuProduk: '72409052122', qty: 200 },
    { rowNumber: 3, skuProduk: 'SKU-TIDAK-ADA-999', qty: 100 },
    { rowNumber: 4, skuProduk: 'SKU-KOSONG-DESC', qty: 50 }
  ]);
  assert.strictEqual(invalidCheck.valid, false, 'Harus ditolak penuh jika ada SKU asing atau deskripsi kosong');
  assert.strictEqual(invalidCheck.missingList.length, 2, 'Harus mencatat tepat 2 baris gagal');
});

test('Generator PDF Surat Jalan (buildCreatePoPdfDoc): RECEIVING (ASN), kolom CHECK FISIK bersih, & anti-orphan continuation header', () => {
  assert(scheduleJs.includes('function buildCreatePoPdfDoc'), 'buildCreatePoPdfDoc wajib terdefinisi');
  assert(scheduleJs.includes('PT TIRTA MAKMUR GEMILANG'), 'Header PDF wajib memuat PT TIRTA MAKMUR GEMILANG');
  assert(scheduleJs.includes('RECEIVING (ASN)'), 'Judul PDF wajib RECEIVING (ASN)');
  assert(scheduleJs.includes('TOTAL KESELURUHAN (QTY)'), 'Baris penutup wajib TOTAL KESELURUHAN (QTY)');
  assert(scheduleJs.includes('drawContinuationPoBanner'), 'Anti-orphan continuation header wajib menggunakan drawContinuationPoBanner di didDrawPage');

  function runPdfSimulation(finalTableY, simulateTableSpanningPage2) {
    const pageTexts = { 1: [], 2: [] };
    let capturedAutoTableOpts = null;
    let currentPage = 1;
    let totalPages = 1;

    class MockJsPDF {
      constructor() {
        this.lastAutoTable = { finalY: finalTableY };
        this.internal = { getNumberOfPages: () => totalPages };
      }
      setProperties() {}
      setFont() {}
      setFontSize() {}
      setTextColor() {}
      setFillColor() {}
      setDrawColor() {}
      setLineWidth() {}
      rect() {}
      roundedRect() {}
      line() {}
      addImage() {}
      splitTextToSize(str) { return [String(str)]; }
      addPage() { totalPages++; currentPage = totalPages; }
      setPage(p) { currentPage = p; }
      text(txt) {
        const str = Array.isArray(txt) ? txt.join(' ') : String(txt);
        if (!pageTexts[currentPage]) pageTexts[currentPage] = [];
        pageTexts[currentPage].push(str);
      }
      output() { return { size: 100 }; }
      autoTable(opts) {
        capturedAutoTableOpts = opts;
        if (opts && typeof opts.didDrawPage === 'function') {
          opts.didDrawPage({ pageNumber: 1 });
          if (simulateTableSpanningPage2) {
            this.addPage();
            opts.didDrawPage({ pageNumber: 2 });
          }
        }
        this.lastAutoTable = { finalY: finalTableY };
      }
    }

    sandbox.jspdf = { jsPDF: MockJsPDF };
    sandbox.buildCreatePoPdfDoc({
      id: 'PO-TEST-01',
      nomorPoAsn: 'IN26111400123',
      tanggalPo: '2026-11-14',
      namaPtSupplier: 'PT PARAMA GLOBAL INSPIRA',
      namaBrand: 'SKINTIFIC',
      items: [
        { skuProduk: '72409052122', skuDeskripsi: 'Skintific 5X Ceramide Gel', skuVarian: '30g', qty: 200 },
        { skuProduk: '72409052108', skuDeskripsi: 'Skintific 5X Ceramide Toner', skuVarian: '80ml', qty: 250 }
      ]
    });
    return { pageTexts, totalPages, capturedAutoTableOpts };
  }

  // Verifikasi kolom CHECK FISIK bersih (tanpa checkbox di cell) & judul RECEIVING (ASN)
  const orphanSigTest = runPdfSimulation(240, false);
  assert((orphanSigTest.pageTexts[1] || []).some(t => t.includes('RECEIVING (ASN)')), 'Halaman 1 mencetak judul RECEIVING (ASN)');
  const headers = orphanSigTest.capturedAutoTableOpts.head[0];
  assert.strictEqual(headers[4], 'CHECK FISIK', 'Kolom ke-5 tabel PDF wajib berjudul CHECK FISIK');
  assert.strictEqual(orphanSigTest.capturedAutoTableOpts.body[0][4], '', 'Isi kolom CHECK FISIK wajib string kosong bersih tanpa simbol checkbox');

  // Verifikasi tidak ada gambar kotak checkbox di didDrawCell pada kolom CHECK FISIK
  let checkboxRectCalled = false;
  if (typeof orphanSigTest.capturedAutoTableOpts.didDrawCell === 'function') {
    const fakePdfCheck = sandbox.jspdf.jsPDF.prototype.rect;
    sandbox.jspdf.jsPDF.prototype.rect = () => { checkboxRectCalled = true; };
    orphanSigTest.capturedAutoTableOpts.didDrawCell({
      section: 'body',
      row: { index: 0 },
      column: { index: 4 },
      cell: { x: 10, y: 10, width: 22, height: 8 }
    });
    sandbox.jspdf.jsPDF.prototype.rect = fakePdfCheck;
  }
  assert.strictEqual(checkboxRectCalled, false, 'Kolom CHECK FISIK wajib bersih tanpa gambar kotak checkbox di didDrawCell');

  // Anti-orphan header
  assert.strictEqual(orphanSigTest.totalPages, 2, 'Harus pindah ke Halaman 2 untuk blok SOP & tanda tangan saat Y=240mm');
  const page2HasContBanner = (orphanSigTest.pageTexts[2] || []).some(t => t.includes('NO. PO / ASN : IN26111400123'));
  assert.strictEqual(page2HasContBanner, false, 'Halaman 2 yang hanya berisi tanda tangan tidak boleh mencetak strip header lanjutan');

  const multiPageTableTest = runPdfSimulation(120, true);
  assert.strictEqual(multiPageTableTest.totalPages, 2);
  const page2WithRowsHasBanner = (multiPageTableTest.pageTexts[2] || []).some(t => t.includes('NO. PO / ASN : IN26111400123'));
  assert.strictEqual(page2WithRowsHasBanner, true, 'Halaman 2 yang memiliki baris SKU wajib mencetak strip NO. PO / ASN');
});

test('PDF Preview Modal Surat Jalan (previewCreatePoPdf & closeCreatePoPdfPreviewModal) & engine MySQL DB12 di db.js', () => {
  vm.runInContext(`
    currentUser = { username: 'admin', fullName: 'Admin', role: 'Superuser' };
    createPoRecords = [{
      id: 'PO-PRV-1', nomorPoAsn: 'IN-PRV-001', tanggalPo: '2026-11-21',
      namaPtSupplier: 'PT PRV', namaBrand: 'BRAND', totalSkuLines: 1, totalQty: 10,
      items: [{ skuProduk: 'SKU-1', skuDeskripsi: 'Desc', skuVarian: '10g', qty: 10 }]
    }];
    window.createPoRecords = createPoRecords;
  `, sandbox);

  sandbox.previewCreatePoPdf('PO-PRV-1');
  const modal = documentMock.getElementById('createPoPdfPreviewModal');
  const frame = documentMock.getElementById('createPoPdfPreviewIframe');
  const title = documentMock.getElementById('createPoPdfPreviewTitle');
  assert(!modal.classList.contains('hidden') && modal.classList.contains('flex'), 'previewCreatePoPdf wajib membuka #createPoPdfPreviewModal');
  assert(frame.src.startsWith('blob:'), 'Iframe PDF preview terisi blob URL');
  assert(title.textContent.includes('IN-PRV-001'), 'Judul preview memuat nomor PO/ASN');

  sandbox.closeCreatePoPdfPreviewModal();
  assert(modal.classList.contains('hidden'), 'closeCreatePoPdfPreviewModal menutup modal');
  assert.strictEqual(frame.src, 'about:blank', 'closeCreatePoPdfPreviewModal mereset iframe src');

  assert(dbJs.includes('async function saveSingleCreatePoToDB12') && dbJs.includes('/api/po-templates'), 'db.js memakai /api/po-templates untuk saveSingleCreatePoToDB12');
  assert(dbJs.includes('async function deleteCreatePoFromDB12'), 'deleteCreatePoFromDB12 tersedia di db.js');
  assert(dbJs.includes('async function loadCreatePoFromDB12'), 'loadCreatePoFromDB12 tersedia di db.js');
});

// ============================================================================
// BAGIAN 3: FEEDBACK INBOUND (#viewFeedbackInbound, ARMADA DROPDOWN, CHAT SYNC, RBAC)
// ============================================================================
console.log('\n--- BAGIAN 3: FEEDBACK INBOUND, ARMADA DROPDOWN, GROUP CHAT & RBAC ---');

test('Menu Feedback Inbound (#viewFeedbackInbound), Modal Chat & Armada Dropdown bebas label DB', () => {
  assert(indexHtml.includes('id="tabBtnFeedbackInbound"'), '#tabBtnFeedbackInbound wajib ada di Sidebar');
  assert(indexHtml.includes('id="viewFeedbackInbound"'), '#viewFeedbackInbound wajib ada di index.html');
  assert(indexHtml.includes('id="feedbackInboundChatModal"'), '#feedbackInboundChatModal wajib ada di index.html');
  assert(indexHtml.includes('id="fuSellerArmadaSelectWrap"') && indexHtml.includes('id="inputArmadaFuSeller"'), '#fuSellerModal wajib memuat #fuSellerArmadaSelectWrap & #inputArmadaFuSeller');
  assert(authJs.includes('feedbackinbound:') && authJs.includes('Feedback Inbound'), 'DESKTOP_TAB_META.feedbackinbound wajib terdaftar di auth.js');

  const viewFbSlice = getSlice(indexHtml, 'id="viewFeedbackInbound"', 'id="mobileBottomNav"');
  assert(!/\bDB\s*(?:8|9|10|11|12)\b/i.test(viewFbSlice), '#viewFeedbackInbound tidak boleh menampilkan label angka DB');
  const chatModalSlice = getSlice(indexHtml, 'id="feedbackInboundChatModal"', 'id="releaseNotesModal"');
  assert(!/\bDB\s*(?:8|9|10|11|12)\b/i.test(chatModalSlice), '#feedbackInboundChatModal tidak boleh menampilkan label angka DB');
});

test('Role Matrix (9 Roles) & 10 Permission Baru Surat Jalan + Feedback Inbound lengkap di core.js & auth.js', () => {
  const roleNames = sandbox.INITIAL_ROLES.map(r => r.roleName);
  assert(roleNames.length >= 9, 'INITIAL_ROLES minimal memuat 9 role');
  assert(roleNames.includes('Leader Inbound'), 'INITIAL_ROLES wajib memuat Leader Inbound');
  assert(roleNames.includes('BD Partnership'), 'INITIAL_ROLES wajib memuat BD Partnership');

  const requiredNewPerms = [
    'canViewCreatePo', 'canCreatePoManual', 'canBulkUploadPo', 'canEditDeletePo', 'canDownloadPdfPo',
    'canViewFeedbackInbound', 'canCreateFuTicket', 'canReplyFeedbackChat', 'canCloseFuTicket', 'canDeleteFuTicket'
  ];
  sandbox.INITIAL_ROLES.forEach(role => {
    requiredNewPerms.forEach(perm => {
      assert.strictEqual(typeof role[perm], 'boolean', `Role ${role.roleName} wajib punya boolean permission ${perm}`);
    });
  });

  const authHelpers = [
    'canCurrentUserViewCreatePo', 'canCurrentUserCreatePoManual', 'canCurrentUserBulkUploadPo',
    'canCurrentUserEditDeletePo', 'canCurrentUserDownloadPdfPo', 'canCurrentUserViewFeedbackInbound',
    'canCurrentUserCreateFuTicket', 'canCurrentUserReplyFeedbackChat', 'canCurrentUserCloseFuTicket',
    'canCurrentUserDeleteFuTicket'
  ];
  authHelpers.forEach(fn => {
    assert(authJs.includes(`function ${fn}`), `auth.js wajib mendefinisikan ${fn}`);
  });
});

test('Armada Dropdown #fuSellerModal (populateFuModalArmadaOptions & handleFuModalArmadaChange)', () => {
  vm.runInContext(`
    allRecords = [
      { id: 'INB-ELIG-1', noAntrian: '001', noPolisi: 'B 1111 AA', namaSupplier: 'PT ALPHA', tipeKendaraan: 'CDD', namaBrand: 'BR1', waktuMasuk: '2026-11-21 08:00:00', waktuStartUnloading: '2026-11-21 08:15:00', status: 'Masuk' },
      { id: 'INB-REJ-2', noAntrian: '002', noPolisi: 'B 2222 BB', namaSupplier: 'PT BETA', waktuMasuk: '2026-11-21 08:05:00', status: 'Tolak' }
    ];
    window.allRecords = allRecords;
  `, sandbox);

  sandbox.populateFuModalArmadaOptions();
  const sel = documentMock.getElementById('inputArmadaFuSeller');
  assert(sel.innerHTML.includes('INB-ELIG-1') && !sel.innerHTML.includes('INB-REJ-2'), 'Dropdown hanya memuat armada eligible (tidak Tolak)');

  sandbox.handleFuModalArmadaChange('INB-ELIG-1');
  assert.strictEqual(documentMock.getElementById('fuSellerRecordId').value, 'INB-ELIG-1');
  assert.strictEqual(documentMock.getElementById('fuSellerBannerNopol').textContent, 'B 1111 AA');
});

await testAsync('Group Chat Feedback Inbound menyinkronkan text & messageText saat kirim pesan dan normalisasi', async () => {
  const savedTickets = [];
  const savedMessages = [];
  sandbox.saveRecordToDB = async () => {};
  sandbox.saveFuTicketToDB11 = async (recId, ticket) => { savedTickets.push({ recId, ticket }); };
  sandbox.saveFuChatMessageToDB11 = async (recId, tId, msg) => { savedMessages.push({ recId, tId, msg }); };
  sandbox.canCurrentUserReplyFeedbackChat = () => true;
  sandbox.canCurrentUserTriggerFuSeller = () => true;
  sandbox.canCurrentUserCompleteFuSeller = () => true;
  sandbox.canCurrentUserCreateFuTicket = () => true;
  sandbox.canCurrentUserCloseFuTicket = () => true;
  sandbox.canCurrentUserDeleteFuTicket = () => true;

  vm.runInContext(`
    currentUser = { username: 'bd1', fullName: 'Tim BD', role: 'BD Partnership' };
    allRecords = [{
      id: 'INB-CHAT-1',
      noAntrian: '005',
      noPolisi: 'B 5555 XX',
      namaSupplier: 'PT CHAT SUPPLIER',
      status: 'Masuk',
      waktuStartUnloading: '2026-11-21 09:00:00',
      waktuFuSeller: '2026-11-21 09:10:00',
      fuSellerCase: {
        status: 'PENDING',
        submissions: [{
          id: 'TKT-CHAT-1',
          ticketId: 'TKT-CHAT-1',
          ticketCode: '#TKT-001',
          kolom: 'BARANG DAMAGE',
          catatan: 'Dus basah',
          isDone: false,
          messages: []
        }]
      }
    }];
    window.allRecords = allRecords;
    activeFeedbackChatRecordId = 'INB-CHAT-1';
    activeFeedbackChatTicketId = 'TKT-CHAT-1';
  `, sandbox);

  const msgInput = documentMock.getElementById('feedbackChatMessageInput');
  msgInput.value = 'Mohon retur 2 dus ke driver';

  await sandbox.handleSendFeedbackChatMessage({ preventDefault: () => {} });

  assert.strictEqual(savedMessages.length, 1, 'saveFuChatMessageToDB11 wajib dipanggil 1 kali');
  const sentMsg = savedMessages[0].msg;
  assert.strictEqual(sentMsg.text, 'Mohon retur 2 dus ke driver', 'Field text tersimpan');
  assert.strictEqual(sentMsg.messageText, 'Mohon retur 2 dus ke driver', 'Field messageText tersinkron identik dengan text');
  assert.strictEqual(savedTickets.length, 1, 'saveFuTicketToDB11 ikut dipanggil untuk update submission');

  const normMsgs = sandbox.normalizeFuTicketMessages([
    { id: 'M1', messageText: 'Pesan dari messageText saja', senderName: 'Seller', createdAt: '2026-11-21 10:00:00' }
  ]);
  assert.strictEqual(normMsgs[0].text, 'Pesan dari messageText saja', 'normalizeFuTicketMessages menyinkronkan text dari messageText');
  assert.strictEqual(normMsgs[0].messageText, 'Pesan dari messageText saja', 'normalizeFuTicketMessages mempertahankan messageText');
});

// ============================================================================
// BAGIAN 4: DATA BA INBOUND PREVIEW PDF
// ============================================================================
console.log('\n--- BAGIAN 4: DATA BA INBOUND PREVIEW PDF ---');

await testAsync('Data BA Inbound Preview PDF (#baInboundPdfPreviewModal, previewBaInboundPdf, closeBaInboundPdfPreviewModal)', async () => {
  assert(indexHtml.includes('id="baInboundPdfPreviewModal"'), '#baInboundPdfPreviewModal wajib ada di index.html');
  assert(indexHtml.includes('id="baInboundPdfPreviewTitle"'), '#baInboundPdfPreviewTitle wajib ada di index.html');
  assert(indexHtml.includes('id="baInboundPdfPreviewIframe"'), '#baInboundPdfPreviewIframe wajib ada di index.html');
  assert(exportJs.includes('async function previewBaInboundPdf'), 'previewBaInboundPdf wajib ada di public/export.js');
  assert(exportJs.includes('function closeBaInboundPdfPreviewModal'), 'closeBaInboundPdfPreviewModal wajib ada di public/export.js');
  assert(exportJs.includes('function downloadCurrentPreviewBaInboundPdf'), 'downloadCurrentPreviewBaInboundPdf wajib ada di public/export.js');
  assert(exportJs.includes('window.previewBaInboundPdf = previewBaInboundPdf'), 'previewBaInboundPdf wajib diekspor ke window');

  sandbox.canCurrentUserExportBaInboundPdf = () => true;
  sandbox.ensureBaDocPhotosLoaded = async () => {};
  vm.runInContext(`
    baInboundDocuments = [{
      id: 'BA-PRV-1',
      tanggal: '2026-11-21',
      namaSupplier: 'PT BA TEST',
      lines: [{ sku: 'SKU-1', namaBarang: 'Barang BA', qtySuratJalan: 10, qtyFisik: 9, selisih: -1, kondisiBarang: 'Kurang' }]
    }];
    window.baInboundDocuments = baInboundDocuments;
    generateBaInboundPdfReportBySj = async () => ({ output: () => ({ size: 128 }) });
  `, sandbox);

  await sandbox.previewBaInboundPdf('BA-PRV-1');
  const modal = documentMock.getElementById('baInboundPdfPreviewModal');
  const title = documentMock.getElementById('baInboundPdfPreviewTitle');
  const frame = documentMock.getElementById('baInboundPdfPreviewIframe');
  assert(!modal.classList.contains('hidden') && modal.classList.contains('flex'), 'previewBaInboundPdf membuka #baInboundPdfPreviewModal');
  assert(title.textContent.includes('PT BA TEST'), 'Judul preview memuat nama supplier BA');
  assert(frame.src.startsWith('blob:'), 'Iframe BA PDF preview memuat blob URL');

  sandbox.closeBaInboundPdfPreviewModal();
  assert(modal.classList.contains('hidden'), 'closeBaInboundPdfPreviewModal menutup modal');
  assert.strictEqual(frame.src, 'about:blank', 'closeBaInboundPdfPreviewModal mereset iframe src');
});

// ============================================================================
// BAGIAN 5: VERIFIKASI SINTAKS NODE --CHECK SELURUH FILE JS
// ============================================================================
console.log('\n--- BAGIAN 5: VERIFIKASI SINTAKS NODE --CHECK SELURUH FILE JS ---');

test('Seluruh file JS (public/*.js, server/**/*.js, scripts/*.js) lulus node --check tanpa syntax error', () => {
  const publicJsFiles = collectFilesRecursive(path.join(rootDir, 'public'), ['.js']);
  const serverJsFiles = collectFilesRecursive(path.join(rootDir, 'server'), ['.js']);
  const scriptJsFiles = collectFilesRecursive(path.join(rootDir, 'scripts'), ['.js', '.mjs']);
  const allTargets = [...publicJsFiles, ...serverJsFiles, ...scriptJsFiles];

  assert(publicJsFiles.length >= 10, `public/*.js minimal 10 file (ditemukan ${publicJsFiles.length})`);
  assert(serverJsFiles.length >= 10, `server/**/*.js minimal 10 file (ditemukan ${serverJsFiles.length})`);
  assert(scriptJsFiles.length >= 5, `scripts/*.js minimal 5 file (ditemukan ${scriptJsFiles.length})`);

  for (const filePath of allTargets) {
    execFileSync(process.execPath, ['--check', filePath], { stdio: 'pipe' });
  }
  console.log(`    (Terverifikasi ${allTargets.length} file JS lulus node --check)`);
});

console.log(`\n======================================================================`);
console.log(`SEMUA ${passed} PENGUJIAN QA / QC IMS SQL v1.5.7 LULUS (100% PASS)`);
console.log(`======================================================================\n`);
})();
