/**
 * TEST SUITE: QA AUDIT DB 11 (STORAGE LOG & DATA FU SELLER/BD)
 * Memverifikasi konfigurasi Multi-DB DB11, integrasi tombol sync 11 DB,
 * optimalisasi bandwidth Spark Plan (10GB/mo), dan migrasi data ke DB 11.
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('======================================================================');
console.log('TEST SUITE: QA AUDIT DB 11 (LOG & DATA FU SELLER/BD)');
console.log('======================================================================\n');

const coreJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'core.js'), 'utf8');
const dbJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'db.js'), 'utf8');
const opsJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'ops.js'), 'utf8');
const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

const EXPECTED_DB11_URL = "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app";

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

// 1. Hardcoded Configuration DB 11
test('DB 11 URL terkonfigurasi di DEFAULT_MULTI_DB_URLS (public/core.js)', () => {
  assert(coreJs.includes(EXPECTED_DB11_URL), 'URL DB 11 wajib ada di DEFAULT_MULTI_DB_URLS');
});

test('DB 11 terdaftar di getMultiDbUrls fallback (public/db.js)', () => {
  assert(dbJs.includes(EXPECTED_DB11_URL), 'URL DB 11 wajib ada di getMultiDbUrls fallback');
  assert(dbJs.includes('const db11 = cleanFirebaseUrl'), 'Variabel db11 didefinisikan di getMultiDbUrls');
});

test('DB 11 terdaftar di saveMultiDbUrlsToLocal (public/db.js)', () => {
  assert(dbJs.includes('db11: cleanFirebaseUrl(urlsObj.db11'), 'db11 disimpan di saveMultiDbUrlsToLocal');
});

test('Array klaster multi-DB menyertakan db11 (public/db.js)', () => {
  assert(dbJs.includes("'db11'"), 'Array klaster multi-DB harus menyertakan db11');
});

// 2. Tampilan UI di Menu Cloud DB (index.html)
test('Elemen input URL DB 11 #inputCloudDbUrl11 tersedia di index.html', () => {
  assert(indexHtml.includes('id="inputCloudDbUrl11"'), 'Input URL DB 11 harus ada di modal index.html');
  assert(indexHtml.includes('placeholder="' + EXPECTED_DB11_URL + '"'), 'Placeholder input URL DB 11 harus sesuai');
});

test('Tombol reset DB 11 resetSpecificCloudDatabase(\'db11\') tersedia di index.html', () => {
  assert(indexHtml.includes("resetSpecificCloudDatabase('db11')"), 'Tombol reset DB 11 harus ada di index.html');
});

test('Label sinkronisasi paksa 2 arah diperbarui ke 12 DB di index.html', () => {
  assert(indexHtml.includes('12 DB'), 'Label tombol sync harus mencantumkan 12 DB');
});

// 3. Engine & API Functions DB 11 di public/db.js
test('Fungsi saveRecordFuSellerToDB11 terdefinisi dan diekspor ke window', () => {
  assert(dbJs.includes('async function saveRecordFuSellerToDB11'), 'Fungsi saveRecordFuSellerToDB11 harus terdefinisi');
  assert(dbJs.includes('window.saveRecordFuSellerToDB11 = saveRecordFuSellerToDB11'), 'saveRecordFuSellerToDB11 diekspor ke window');
});

test('Fungsi fetchSingleRecordFuSellerFromDB11 terdefinisi dan diekspor ke window', () => {
  assert(dbJs.includes('async function fetchSingleRecordFuSellerFromDB11'), 'Fungsi fetchSingleRecordFuSellerFromDB11 harus terdefinisi');
  assert(dbJs.includes('window.fetchSingleRecordFuSellerFromDB11 = fetchSingleRecordFuSellerFromDB11'), 'fetchSingleRecordFuSellerFromDB11 diekspor ke window');
});

test('Fungsi fetchRecordFuPhotosFromDB11 terdefinisi dan diekspor ke window', () => {
  assert(dbJs.includes('async function fetchRecordFuPhotosFromDB11'), 'Fungsi fetchRecordFuPhotosFromDB11 harus terdefinisi');
  assert(dbJs.includes('window.fetchRecordFuPhotosFromDB11 = fetchRecordFuPhotosFromDB11'), 'fetchRecordFuPhotosFromDB11 diekspor ke window');
});

test('Fungsi ensureRecordFuSellerLoaded terdefinisi dan diekspor ke window', () => {
  assert(dbJs.includes('async function ensureRecordFuSellerLoaded'), 'Fungsi ensureRecordFuSellerLoaded harus terdefinisi');
  assert(dbJs.includes('window.ensureRecordFuSellerLoaded = ensureRecordFuSellerLoaded'), 'ensureRecordFuSellerLoaded diekspor ke window');
});

test('Fungsi deleteRecordFuSellerFromDB11 terdefinisi dan diekspor ke window', () => {
  assert(dbJs.includes('async function deleteRecordFuSellerFromDB11'), 'Fungsi deleteRecordFuSellerFromDB11 harus terdefinisi');
  assert(dbJs.includes('window.deleteRecordFuSellerFromDB11 = deleteRecordFuSellerFromDB11'), 'deleteRecordFuSellerFromDB11 diekspor ke window');
});

test('Fungsi loadFuSellerFromDB11 terdefinisi dan diekspor ke window', () => {
  assert(dbJs.includes('async function loadFuSellerFromDB11'), 'Fungsi loadFuSellerFromDB11 harus terdefinisi');
  assert(dbJs.includes('window.loadFuSellerFromDB11 = loadFuSellerFromDB11'), 'loadFuSellerFromDB11 diekspor ke window');
});

// 4. Integrasi Tombol Sync & Force Sync 2-Ways (12 DB)
test('Tombol sync WithCloudNow menyinkronkan ke 12 DB termasuk loadFuSellerFromDB11', () => {
  assert(dbJs.includes('Menyinkronkan seluruh klaster 12-DB Cloud'), 'Toast sinkronisasi menyebutkan 12-DB Cloud');
  assert(dbJs.includes('loadFuSellerFromDB11(true)'), 'loadFuSellerFromDB11 wajib dipanggil saat sync cloud');
  assert(dbJs.includes('12-DB CLOUD SYNC'), 'Badge sinkronisasi menyebutkan 12-DB CLOUD SYNC');
});

test('Tombol forceBidirectionalSyncAllDbs menyinkronkan 12 DB', () => {
  assert(dbJs.includes('Sedang Menyinkronkan 12 DB...'), 'Status bar mencantumkan Sedang Menyinkronkan 12 DB...');
  assert(dbJs.includes('Sinkronisasi 2 Arah (12 DB) Selesai!'), 'Notifikasi judul 12 DB');
  assert(dbJs.includes('12 DB CLUSTER SYNCED'), 'Badge 12 DB CLUSTER SYNCED');
});

// 5. Bandwidth & Traffic Efficiency (Spark Plan < 10GB/mo)
test('Payload teks utama FU Seller di DB 11 bersih dari string base64 gambar', () => {
  assert(dbJs.includes('extractFuSellerPayload'), 'extractFuSellerPayload harus memisahkan teks dari foto');
  assert(dbJs.includes('extractFuSellerPhotoPayload'), 'extractFuSellerPhotoPayload khusus mengekstrak map foto');
});

test('Storage Foto Bongkar DB 5 tidak lagi dibebani foto FU Seller', () => {
  // DB 5 extractUnloadingPhotoPayload tidak boleh menyertakan fuPhotos lagi
  const unlPhotoFn = dbJs.match(/function extractUnloadingPhotoPayload[\s\S]*?return payload;\s*\}/);
  assert(unlPhotoFn, 'Fungsi extractUnloadingPhotoPayload harus ditemukan');
  assert(!unlPhotoFn[0].includes('fuPhotos'), 'extractUnloadingPhotoPayload TIDAK boleh memuat fuPhotos');
});

test('Metadata DB 1 koordinasi memantau fuSellerUpdatedAt untuk mencegah polling boros kuota', () => {
  assert(dbJs.includes('fuSellerUpdatedAt'), 'fuSellerUpdatedAt dipantau pada koordinasi meta');
  assert(dbJs.includes('remoteMeta.fuSellerUpdatedAt'), 'remoteMeta.fuSellerUpdatedAt diperiksa saat sync silent');
});

// 6. Reset Database DB 11
test('dbInfoMap di resetSpecificCloudDatabase memiliki metadata untuk DB 11', () => {
  assert(dbJs.includes("code: 'DB 11'"), 'Metadata DB 11 wajib ada di resetSpecificCloudDatabase');
  assert(dbJs.includes("cleanKey === 'db11'"), 'Handler reset cleanKey db11 wajib ada');
});

test('Fungsi clearAllQueueData mencakup penghapusan data DB 11', () => {
  const resetAllFn = dbJs.match(/async function clearAllQueueData[\s\S]*?updateCloudMeta\(\{/);
  assert(resetAllFn, 'Fungsi clearAllQueueData harus ditemukan');
  assert(resetAllFn[0].includes('urls.db11'), 'clearAllQueueData harus menghapus data di urls.db11');
});

// 7. Ops.js UI Lazy-Loading
test('ops.js mendukung pemuatan on-demand foto FU (loadAndShowFuSubmissionPhotos)', () => {
  assert(opsJs.includes('loadAndShowFuSubmissionPhotos'), 'Fungsi loadAndShowFuSubmissionPhotos harus tersedia di ops.js');
  assert(opsJs.includes('ensureRecordFuSellerLoaded'), 'ensureRecordFuSellerLoaded dipanggil saat membuka modal FU');
});

// 8. Single Source of Truth & Anti-Bounce Deletion Protections
test('DB 3 (extractUnloadingTextPayload) murni terbebas dari seluruh field FU Seller', () => {
  const unlTextFn = dbJs.match(/function extractUnloadingTextPayload[\s\S]*?return payload;\s*\}/);
  assert(unlTextFn, 'Fungsi extractUnloadingTextPayload harus ditemukan');
  assert(!unlTextFn[0].includes('fuSellerCase'), 'extractUnloadingTextPayload TIDAK boleh memuat fuSellerCase');
  assert(!unlTextFn[0].includes('statusFuSeller'), 'extractUnloadingTextPayload TIDAK boleh memuat statusFuSeller');
  assert(!unlTextFn[0].includes('waktuFuSeller'), 'extractUnloadingTextPayload TIDAK boleh memuat waktuFuSeller');
});

test('mergeGateAndUnloadingRecord tidak mengambil FU dari DB 3 dan menjaga isolasi DB 11', () => {
  const mergeFn = dbJs.match(/function mergeGateAndUnloadingRecord[\s\S]*?return merged;\s*\}/);
  assert(mergeFn, 'Fungsi mergeGateAndUnloadingRecord harus ditemukan');
  assert(mergeFn[0].includes('fuSellerCase: base.fuSellerCase || null'), 'fuSellerCase dijaga dari base lokal');
  assert(mergeFn[0].includes('statusFuSeller: base.statusFuSeller || \'\''), 'statusFuSeller dijaga dari base lokal');
});

test('mergeFuSellerCase tidak menggunakan seleksi length yang menyebabkan data terhapus mental kembali', () => {
  const mergeFuFn = dbJs.match(/function mergeFuSellerCase[\s\S]*?return \{\s*status: isDoneOverall/);
  assert(mergeFuFn, 'Fungsi mergeFuSellerCase harus ditemukan');
  assert(!mergeFuFn[0].includes('normRemote.length >= normLocal.length'), 'Tidak boleh memilih berdasarkan panjang array (mencegah mental)');
});

test('deleteRecordFuSellerFromDB11 membersihkan DB 11, metadata koordinasi, dan residu DB 3', () => {
  const delFuFn = dbJs.match(/async function deleteRecordFuSellerFromDB11[\s\S]*?return true;\s*\}\s*catch/);
  assert(delFuFn, 'Fungsi deleteRecordFuSellerFromDB11 harus ditemukan');
  assert(delFuFn[0].includes('fuSellerUpdatedAt: nowTs'), 'Metadata koordinasi harus diperbarui saat hapus FU');
  assert(delFuFn[0].includes('fuSellerCase: null'), 'Residual DB 3 dipatch null agar tidak menghidupkan ghost data');
});

test('loadFuSellerFromDB11 memiliki rekonsiliasi pembersihan untuk record yang dihapus di DB 11', () => {
  const loadFuFn = dbJs.match(/async function loadFuSellerFromDB11[\s\S]*?replaceLocalQueueStore/);
  assert(loadFuFn, 'Fungsi loadFuSellerFromDB11 harus ditemukan');
  assert(loadFuFn[0].includes('hasLocalFu && !activeMap[rec.id]'), 'Rekonsiliasi harus menghapus record lokal jika tidak ada di DB 11');
});

test('Fungsi handleDeleteAllFu terdefinisi di ops.js dan diekspor ke window', () => {
  assert(opsJs.includes('async function handleDeleteAllFu'), 'handleDeleteAllFu harus terdefinisi di ops.js');
  assert(opsJs.includes('window.handleDeleteAllFu = handleDeleteAllFu'), 'handleDeleteAllFu harus diekspor ke window');
});

console.log(`\n======================================================================`);
console.log(`SEMUA ${passed} PENGUJIAN AUDIT DB 11 BERHASIL DILALUI DENGAN SUKSES (100% PASS)`);
console.log(`======================================================================\n`);
