/**
 * QA / QC AUDIT TEST SUITE — MOBILE SCHEDULE INBOUND (< 640px ONLY) (IMS SQL)
 * Memverifikasi perubahan khusus tampilan mobile (< 640px) Schedule Inbound tanpa mengubah desktop (>= 640px) atau logic/RBAC/sync:
 * 1. Default mode DAILY di viewport <= 640px saat init pertama kali tanpa pilihan user, tanpa memaksa ulang pasca pilihan user; desktop tetap WEEKLY.
 * 2. Header kalender super compact + panel filter #scheduleSearchFilter collapsible via #mobileScheduleFilterToggle (scope 'schedule' core.js).
 * 3. Slim mobile top bar dengan navigasi [‹] [judul] [›] [Hari Ini] [Filter] [+] & tab "Hari | Minggu | Bulan" tanpa merusak label desktop.
 * 4. Tampilan DAILY, WEEKLY (7-day strip + tapped day agenda, tetap WEEKLY saat tap tanggal), dan MONTHLY (7-col dot grid ~44px + scrollable agenda) khusus mobile.
 * 5. Tabel Jadwal Inbound (#scheduleTableSection): header ringkas + stacked 2-line card #scheduleReportMobileList pada < 640px sementara tabel desktop >= 640px utuh.
 * 6. Padding bawah #viewMonitorSchedule (pb-20 sm:pb-0), zero rounded-3xl, zero duplicate IDs, dan kompatibilitas MySQL / compat API tetap utuh.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

console.log('======================================================================');
console.log('TEST SUITE: QA / QC MOBILE SCHEDULE INBOUND (< 640px ONLY) (IMS SQL)');
console.log('======================================================================\n');

const rootDir = path.join(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const stylesCss = fs.readFileSync(path.join(rootDir, 'public', 'styles.css'), 'utf8');
const coreJs = fs.readFileSync(path.join(rootDir, 'public', 'core.js'), 'utf8');
const dbJs = fs.readFileSync(path.join(rootDir, 'public', 'db.js'), 'utf8');
const scheduleJs = fs.readFileSync(path.join(rootDir, 'public', 'schedule-inbound.js'), 'utf8');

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

function getTagAttributes(html, id) {
  const re = new RegExp(`<([a-z0-9]+)[^>]*\\bid="${id}"[^>]*>`, 'i');
  const m = html.match(re);
  return m ? m[0] : '';
}

function getClassList(tag) {
  const m = tag.match(/\bclass="([^"]*)"/i);
  return m ? m[1].trim().split(/\s+/) : [];
}

// ============================================================================
// 1. VERIFIKASI MARKUP, ID UNIK, CACHE-BUSTER & KEAMANAN KONTRAK DESKTOP
// ============================================================================
test('Cache-buster ?v=1.5.7-mob6 terpasang pada styles.css, auth.js, dan schedule-inbound.js', () => {
  assert(indexHtml.includes('/styles.css?v=1.5.7-mob6'), 'styles.css wajib cache-buster ?v=1.5.7-mob6');
  assert(indexHtml.includes('/auth.js?v=1.5.7-mob6'), 'auth.js wajib cache-buster ?v=1.5.7-mob6');
  assert(indexHtml.includes('/schedule-inbound.js?v=1.5.7-mob6'), 'schedule-inbound.js wajib cache-buster ?v=1.5.7-mob6');
});

test('Kontainer #viewMonitorSchedule memiliki pb-20 sm:pb-0 untuk jarak aman di atas #mobileBottomNav & speaker', () => {
  const tag = getTagAttributes(indexHtml, 'viewMonitorSchedule');
  assert(tag, '#viewMonitorSchedule wajib ada');
  const classes = getClassList(tag);
  assert(classes.includes('pb-20') && classes.includes('sm:pb-0'), '#viewMonitorSchedule wajib berclass pb-20 sm:pb-0');
});

test('Header kalender compact mobile (#scheduleMobileSlimHeader, #mobileScheduleFilterToggle, #scheduleSearchFilter, #btnCalNewScheduleMobile)', () => {
  const slimTag = getTagAttributes(indexHtml, 'scheduleMobileSlimHeader');
  assert(slimTag && getClassList(slimTag).includes('sm:hidden'), '#scheduleMobileSlimHeader wajib sm:hidden');

  const toggleTag = getTagAttributes(indexHtml, 'mobileScheduleFilterToggle');
  assert(toggleTag, '#mobileScheduleFilterToggle wajib ada');
  assert(toggleTag.includes("toggleCompactFilter('schedule')"), "Toggle wajib memanggil toggleCompactFilter('schedule')");
  assert(getClassList(toggleTag).includes('monitor-filter-toggle'), 'Toggle wajib berclass monitor-filter-toggle');

  const panelTag = getTagAttributes(indexHtml, 'scheduleSearchFilter');
  assert(panelTag, '#scheduleSearchFilter wajib ada');
  assert(getClassList(panelTag).includes('compact-filter-panel'), '#scheduleSearchFilter wajib berclass compact-filter-panel');

  const newBtnMobTag = getTagAttributes(indexHtml, 'btnCalNewScheduleMobile');
  assert(newBtnMobTag && newBtnMobTag.includes('openScheduleInputModal()'), '#btnCalNewScheduleMobile wajib memanggil openScheduleInputModal()');

  assert(stylesCss.includes('#scheduleSearchFilter.compact-filter-panel'), 'styles.css wajib menormalkan #scheduleSearchFilter di desktop & mobile');
  assert(stylesCss.includes('#mobileScheduleFilterToggle.monitor-filter-toggle'), 'styles.css wajib menata #mobileScheduleFilterToggle agar sejajar di slim header');
});

test('Label mode desktop utuh (Harian/Mingguan/Bulanan) dan tab ringkas mobile "Hari | Minggu | Bulan" terpasang', () => {
  ['DAILY', 'WEEKLY', 'MONTHLY'].forEach(mode => {
    assert(indexHtml.includes(`id="btnCalMode_${mode}"`), `#btnCalMode_${mode} wajib ada`);
  });
  assert(indexHtml.includes('>Hari<') && indexHtml.includes('Harian (Daily)'), 'Mode DAILY mendukung mobile "Hari" & desktop "Harian (Daily)"');
  assert(indexHtml.includes('>Minggu<') && indexHtml.includes('Mingguan (Weekly)'), 'Mode WEEKLY mendukung mobile "Minggu" & desktop "Mingguan (Weekly)"');
  assert(indexHtml.includes('>Bulan<') && indexHtml.includes('Bulanan (Monthly)'), 'Mode MONTHLY mendukung mobile "Bulan" & desktop "Bulanan (Monthly)"');
  assert(indexHtml.includes('Filter Kalender (Independen)'), 'Badge desktop Filter Kalender (Independen) tetap ada');
});

test('Tabel Jadwal Inbound memiliki #scheduleReportMobileList (sm:hidden) dan mempertahankan #scheduleReportTableBody (desktop)', () => {
  const mobListTag = getTagAttributes(indexHtml, 'scheduleReportMobileList');
  assert(mobListTag && getClassList(mobListTag).includes('sm:hidden'), '#scheduleReportMobileList wajib sm:hidden');
  assert(indexHtml.includes('id="scheduleReportTableBody"'), '#scheduleReportTableBody wajib tetap ada');
  assert(indexHtml.includes('id="scheduleTableStatusFilterBar"'), '#scheduleTableStatusFilterBar wajib tetap ada');
});

test('Zero rounded-3xl di public/schedule-inbound.js dan nol ID duplikat di #viewMonitorSchedule', () => {
  assert(!scheduleJs.includes('rounded-3xl'), 'public/schedule-inbound.js dilarang memakai rounded-3xl');
  const startIdx = indexHtml.indexOf('id="viewMonitorSchedule"');
  const endIdx = indexHtml.indexOf('id="viewCreatePo"');
  assert(startIdx > 0 && endIdx > startIdx, 'Rentang #viewMonitorSchedule ditemukan');
  const sectionHtml = indexHtml.slice(startIdx, endIdx);
  const ids = [...sectionHtml.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  const seen = new Set();
  for (const id of ids) {
    assert(!seen.has(id), `Duplicate ID ditemukan di #viewMonitorSchedule: ${id}`);
    seen.add(id);
  }
});

test('Fungsi inti DB 9 / MySQL compat & kalender tetap utuh dan bebas RTDB OxyCrypto/fetchFirebaseJson', () => {
  const dbFns = ['loadScheduleInboundFromDB9', 'upsertSingleScheduleToDB9'];
  dbFns.forEach(fn => assert(scheduleJs.includes(`function ${fn}`) || scheduleJs.includes(`window.${fn}`), `${fn} wajib ada di schedule-inbound.js`));
  assert(!scheduleJs.includes('OxyCrypto'), 'schedule-inbound.js IMS SQL dilarang memakai OxyCrypto');
  assert(!scheduleJs.includes('fetchFirebaseJson'), 'schedule-inbound.js IMS SQL dilarang memakai fetchFirebaseJson');
  assert(!scheduleJs.includes('prepareEncryptedWireObject'), 'schedule-inbound.js IMS SQL dilarang memakai prepareEncryptedWireObject');
  assert(scheduleJs.includes('/api/holidays'), 'schedule-inbound.js mempertahankan endpoint MySQL /api/holidays');

  const schedFns = [
    'openScheduleInputModal',
    'navigateScheduleCalendar',
    'setScheduleCalendarMode',
    'handleScheduleCalendarDatePickerChange',
    'handleScheduleMonitorFilterChange',
    'renderScheduleCalendarView',
    'renderScheduleInboundSection',
    'selectMobileScheduleFocusDate'
  ];
  schedFns.forEach(fn => assert(scheduleJs.includes(`window.${fn}`), `window.${fn} wajib diekspor di schedule-inbound.js`));
});

// ============================================================================
// 2. SIMULASI RUNTIME SANDBOX (DEFAULT MOBILE DAILY, FILTER COLLAPSE, WEEKLY/MONTHLY/TABLE)
// ============================================================================
function createScheduleSandbox(isMobile) {
  const elements = {};
  const lsStore = new Map();
  const makeEl = (id, tagName = 'DIV') => {
    const classSet = new Set();
    const attrs = {};
    const listeners = {};
    return {
      id,
      tagName,
      value: '',
      min: '',
      type: 'text',
      innerHTML: '',
      textContent: '',
      style: {},
      classList: {
        add: (...c) => c.forEach(x => x && classSet.add(x)),
        remove: (...c) => c.forEach(x => classSet.delete(x)),
        toggle: (c, force) => {
          const want = force === undefined ? !classSet.has(c) : !!force;
          if (want) classSet.add(c); else classSet.delete(c);
          return want;
        },
        contains: (c) => classSet.has(c)
      },
      set className(v) {
        classSet.clear();
        String(v || '').split(/\s+/).filter(Boolean).forEach(x => classSet.add(x));
      },
      get className() {
        return Array.from(classSet).join(' ');
      },
      setAttribute: (k, v) => { attrs[k] = String(v); },
      getAttribute: (k) => (Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null),
      addEventListener: (ev, fn) => { listeners[ev] = listeners[ev] || []; listeners[ev].push(fn); },
      dispatchEvent: (evObj) => { (listeners[evObj.type] || []).forEach(fn => fn(evObj)); },
      focus: () => {},
      querySelectorAll: () => [],
      querySelector: () => null,
      closest: () => null
    };
  };

  [
    'viewMonitorSchedule', 'scheduleCalendarSection', 'scheduleTableSection', 'scheduleNoAccessNotice',
    'scheduleSearchFilter', 'mobileScheduleFilterToggle', 'mobileScheduleFilterActiveDot',
    'scheduleCalendarMobileTitle', 'scheduleCalendarMobileCountBadge',
    'scheduleCalendarGridContainer', 'scheduleCalendarPeriodTitle', 'scheduleCalendarPeriodBadge',
    'scheduleCalendarPeriodSubtitle', 'scheduleCalendarStatusFilterBar', 'scheduleTableStatusFilterBar',
    'btnCalMode_DAILY', 'btnCalMode_WEEKLY', 'btnCalMode_MONTHLY',
    'btnCalNavCurrent', 'iconCalNavCurrent', 'textCalNavCurrent',
    'scheduleCalendarJumpDate', 'iconScheduleCalendarJumpDate', 'labelScheduleCalendarJumpDate',
    'monitorScheduleSearchInput', 'btnCalNewSchedule', 'btnCalNewScheduleMobile',
    'scheduleReportTableBody', 'scheduleReportMobileList', 'scheduleReportGrandTotalPcs',
    'scheduleReportTotalRowsBadge', 'scheduleReportTargetDateLabel', 'scheduleReportSearchInput',
    'scheduleReportDateModeSelect', 'scheduleReportCustomDateInput', 'thScheduleArrivalDate',
    'schedSummaryCount_SemuaStatus', 'schedSummaryCount_BelumDatang', 'schedSummaryCount_SudahDiGudang',
    'schedSummaryCount_SedangBongkar', 'schedSummaryCount_SelesaiBongkar', 'schedSummaryCount_Done',
    'schedSummaryCount_Reschedule', 'schedSummaryCount_AdaDiJadwal', 'schedSummaryCount_DiluarJadwal'
  ].forEach(id => { elements[id] = makeEl(id); });

  const sandbox = {
    console,
    Date,
    Math,
    Array,
    Map,
    Set,
    JSON,
    Object,
    String,
    Number,
    Boolean,
    Promise,
    setTimeout: () => 0,
    clearTimeout: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    innerWidth: isMobile ? 390 : 1440,
    innerHeight: isMobile ? 844 : 900,
    matchMedia: (query) => ({
      matches: query.includes('640px') ? !!isMobile : false,
      media: query,
      addEventListener: () => {}
    }),
    fetch: async () => ({ ok: true, status: 200, json: async () => ({}) }),
    fetchNoCache: async () => ({ ok: true, status: 200, json: async () => ({}) }),
    isMysqlMode: () => true,
    localStorage: {
      getItem: (k) => (lsStore.has(k) ? lsStore.get(k) : null),
      setItem: (k, v) => { lsStore.set(k, String(v)); },
      removeItem: (k) => { lsStore.delete(k); }
    },
    document: {
      documentElement: makeEl('html'),
      getElementById: (id) => elements[id] || null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    navigator: { userAgent: 'node-test' },
    alert: () => {},
    confirm: () => true,
    currentUser: { username: 'admin.sched', fullName: 'Admin Schedule', role: 'Superuser' },
    allRecords: [],
    scheduleInboundRecords: [],
    masterSkuRecords: [],
    getTodayDateStr: () => '2026-11-17',
    formatIndonesianDateDisplay: (ymd) => {
      if (!ymd) return '-';
      const parts = String(ymd).split('-');
      const months = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      return `${Number(parts[2])} ${months[Number(parts[1])] || parts[1]} ${parts[0]}`;
    },
    formatDateTimeFull: (d) => d.toISOString(),
    reconcileScheduleAndInboundRecords: () => {},
    loadIndonesianHolidays: () => Promise.resolve({}),
    getIndonesianHolidayInfo: () => null,
    getNextValidScheduleDate: (d) => d,
    getEarliestAllowedScheduleDate: () => '2026-11-17',
    handleScheduleInputDateChange: () => {},
    canCurrentUserViewScheduleCalendar: () => true,
    canCurrentUserViewScheduleTable: () => true,
    canCurrentUserInputScheduleInbound: () => true,
    canCurrentUserViewCreatePo: () => true,
    canCurrentUserEditSchedule: () => true,
    canCurrentUserDeleteSchedule: () => false,
    updateScheduleInboundBadges: () => {},
    renderInputScheduleRecentList: () => {},
    upsertSingleScheduleToDB9: () => Promise.resolve(),
    loadScheduleInboundFromDB9: () => Promise.resolve([]),
    isScheduleDraggable: () => false,
    getSchedulePdfSjRecord: (item) => (item && item.hasPdf ? { id: `REC-${item.id}`, pdfSjDoFileName: 'SJ.pdf' } : null)
  };
  sandbox.window = sandbox;
  sandbox.getEl = (id) => elements[id] || null;
  vm.createContext(sandbox);
  vm.runInContext(coreJs, sandbox);
  sandbox.getTodayDateStr = () => '2026-11-17';
  vm.runInContext(scheduleJs, sandbox);
  return { sandbox, elements, lsStore };
}

test('Runtime Mobile (<= 640px): initScheduleInboundView() otomatis set default DAILY + fokus hari ini + filter collapsed', () => {
  const { sandbox, elements } = createScheduleSandbox(true);
  sandbox.initScheduleInboundView();
  sandbox.renderScheduleCalendarView();

  assert(elements.btnCalMode_DAILY.className.includes('bg-[#1d236e]'), 'Tombol Hari (DAILY) aktif saat boot mobile');
  assert(!elements.btnCalMode_WEEKLY.className.includes('bg-[#1d236e]'), 'Tombol Minggu tidak aktif saat boot mobile DAILY');
  assert.strictEqual(elements.scheduleSearchFilter.getAttribute('data-collapsed'), 'true', 'Panel filter #scheduleSearchFilter default collapsed di mobile');
  assert.strictEqual(elements.mobileScheduleFilterToggle.getAttribute('aria-expanded'), 'false', 'aria-expanded default false');
  assert(elements.scheduleCalendarMobileTitle.textContent.includes('17 Nov 2026'), 'Judul slim mobile bar memuat tanggal hari ini');
});

test('Runtime Desktop (> 640px): initScheduleInboundView() mempertahankan default WEEKLY & panel filter terbuka', () => {
  const { sandbox, elements } = createScheduleSandbox(false);
  sandbox.initScheduleInboundView();
  sandbox.renderScheduleCalendarView();

  assert(elements.btnCalMode_WEEKLY.className.includes('bg-[#1d236e]'), 'Tombol Mingguan (WEEKLY) tetap default di desktop');
  assert.strictEqual(elements.scheduleSearchFilter.getAttribute('data-collapsed'), 'false', 'Panel filter #scheduleSearchFilter terbuka di desktop');
});

test('Runtime Mobile: Pilihan mode user (setScheduleCalendarMode) TIDAK ditimpa ulang saat initScheduleInboundView() dipanggil ulang', () => {
  const { sandbox, elements } = createScheduleSandbox(true);
  sandbox.initScheduleInboundView();
  sandbox.setScheduleCalendarMode('WEEKLY');
  assert(elements.btnCalMode_WEEKLY.className.includes('bg-[#1d236e]'), 'Mode berubah ke WEEKLY saat dipilih user');

  sandbox.initScheduleInboundView();
  assert(elements.btnCalMode_WEEKLY.className.includes('bg-[#1d236e]'), 'Mode WEEKLY pilihan user tetap dipertahankan pasca init ulang');
});

test('Runtime Mobile: toggleCompactFilter("schedule") persist state ke oxy_compact_filter_state_v151', () => {
  const { sandbox, elements, lsStore } = createScheduleSandbox(true);
  sandbox.initScheduleInboundView();
  assert.strictEqual(elements.scheduleSearchFilter.getAttribute('data-collapsed'), 'true');

  sandbox.toggleCompactFilter('schedule');
  assert.strictEqual(elements.scheduleSearchFilter.getAttribute('data-collapsed'), 'false', 'Panel terbuka pasca toggle');
  assert.strictEqual(elements.mobileScheduleFilterToggle.getAttribute('aria-expanded'), 'true');
  const saved = JSON.parse(lsStore.get('oxy_compact_filter_state_v151'));
  assert.strictEqual(saved.schedule.collapsed, false, 'State collapsed:false tersimpan di localStorage');

  sandbox.toggleCompactFilter('schedule');
  assert.strictEqual(elements.scheduleSearchFilter.getAttribute('data-collapsed'), 'true', 'Panel tertutup kembali pasca toggle ke-2');
});

test('Runtime Mobile DAILY, WEEKLY (7-day strip), MONTHLY (dot grid), & TABEL 2-line stacked cards ter-render lengkap', () => {
  const { sandbox, elements } = createScheduleSandbox(true);
  vm.runInContext(`scheduleInboundRecords = ${JSON.stringify([
    { id: 'S1', tanggalKedatangan: '2026-11-17', tanggalPoRelease: '2026-11-16', namaPtSupplier: 'PT Alpha Jaya', namaBrand: 'BrandA', nomorPo: 'PO-001', qtyPcs: 150, status: 'Belum Datang', createdBy: 'Admin', createdByRole: 'Admin' },
    { id: 'S2', tanggalKedatangan: '2026-11-19', tanggalPoRelease: '2026-11-17', namaPtSupplier: 'PT Beta Prima', namaBrand: 'BrandB', nomorPo: 'PO-002', qtyPcs: 240, status: 'Done', hasPdf: true, createdBy: 'Admin', createdByRole: 'Admin' },
    { id: 'S3', tanggalKedatangan: '2026-11-18', tanggalPoRelease: '2026-11-16', namaPtSupplier: 'PT Gamma Nusantara', namaBrand: 'BrandC', nomorPo: 'PO-003', qtyPcs: 100, status: 'Sedang Bongkar', createdBy: 'Admin', createdByRole: 'Admin' },
    { id: 'S4', tanggalKedatangan: '2026-11-18', tanggalPoRelease: '2026-11-16', namaPtSupplier: 'PT Delta Logistik', namaBrand: 'BrandD', qtyPcs: 80, status: 'Sudah di Gudang', createdBy: 'Admin', createdByRole: 'Admin' },
    { id: 'S5', tanggalKedatangan: '2026-11-18', tanggalPoRelease: '2026-11-16', namaPtSupplier: 'PT Epsilon Makmur', namaBrand: 'BrandE', qtyPcs: 60, status: 'Selesai Bongkar', createdBy: 'Admin', createdByRole: 'Admin' },
    { id: 'S6', tanggalKedatangan: '2026-11-18', tanggalPoRelease: '2026-11-16', namaPtSupplier: 'PT Zeta Mandiri', namaBrand: 'BrandF', qtyPcs: 90, status: 'Belum Datang', createdBy: 'Admin', createdByRole: 'Admin' }
  ])};`, sandbox);

  // 1. DAILY
  sandbox.renderScheduleInboundSection();
  const dailyHtml = elements.scheduleCalendarGridContainer.innerHTML;
  assert(dailyHtml.includes('PT Alpha Jaya') && dailyHtml.includes('min-h-[44px]'), 'DAILY mobile merender agenda compact min-h-[44px]');

  // Pindah ke tanggal kosong 2026-11-20 -> state kosong "Tidak ada jadwal"
  sandbox.selectMobileScheduleFocusDate('2026-11-20');
  assert(elements.scheduleCalendarGridContainer.innerHTML.includes('Tidak ada jadwal'), 'DAILY kosong menampilkan pesan ringkas "Tidak ada jadwal"');

  // 2. WEEKLY 7-day strip
  sandbox.selectMobileScheduleFocusDate('2026-11-17');
  sandbox.setScheduleCalendarMode('WEEKLY');
  const weeklyHtml = elements.scheduleCalendarGridContainer.innerHTML;
  assert(weeklyHtml.includes('bg-[#0077d8]') && weeklyHtml.includes('grid-cols-7'), 'WEEKLY mobile menampilkan 7-day strip & lingkaran biru hari ini');
  assert(weeklyHtml.includes('PT Alpha Jaya'), 'WEEKLY mobile menampilkan agenda hari terpilih');

  // Tap hari lain (2026-11-19) di Weekly strip -> tetap mode WEEKLY!
  sandbox.selectMobileScheduleFocusDate('2026-11-19');
  assert(elements.btnCalMode_WEEKLY.className.includes('bg-[#1d236e]'), 'Tap tanggal di Weekly strip tidak keluar dari mode WEEKLY');
  const weeklyFocusedHtml = elements.scheduleCalendarGridContainer.innerHTML;
  assert(weeklyFocusedHtml.includes('bg-[#1d236e] text-white') && weeklyFocusedHtml.includes('PT Beta Prima'), 'Tanggal terpilih bertanda lingkaran navy & menampilkan agenda 19 Nov');

  // 3. MONTHLY 7-col dot grid
  sandbox.setScheduleCalendarMode('MONTHLY');
  const monthlyHtml = elements.scheduleCalendarGridContainer.innerHTML;
  assert(monthlyHtml.includes('h-[44px]') && monthlyHtml.includes('opacity-40') && monthlyHtml.includes('+2'), 'MONTHLY mobile merender grid 44px, filler opacity-40, dan indikator +N saat > 3 jadwal');
  assert(monthlyHtml.includes('Kamis, 19 Nov') && monthlyHtml.includes('PT Beta Prima'), 'MONTHLY mobile menampilkan agenda scrollable di bawah kalender untuk tanggal fokus');

  // Swipe / Navigate next month -> tetap mode MONTHLY
  sandbox.navigateScheduleCalendar(1);
  assert(elements.btnCalMode_MONTHLY.className.includes('bg-[#1d236e]'), 'Navigasi bulan tetap di mode MONTHLY');

  // 4. Tabel H+1 -> #scheduleReportMobileList & #scheduleReportTableBody (tanggal besok = 2026-11-18)
  const mobTableHtml = elements.scheduleReportMobileList.innerHTML;
  const deskTableHtml = elements.scheduleReportTableBody.innerHTML;
  assert(mobTableHtml.includes('PT Gamma Nusantara') && mobTableHtml.includes('Buat PO') && mobTableHtml.includes('Detail'), 'Mobile table cards merender data H+1 & aksi');
  assert(deskTableHtml.includes('PT Gamma Nusantara') && deskTableHtml.includes('<tr'), 'Desktop table rows tetap ter-render utuh');
});

console.log('\n======================================================================');
console.log(`SEMUA ${passed} PENGUJIAN MOBILE SCHEDULE INBOUND (< 640px ONLY) LULUS (100% PASS)`);
console.log('======================================================================\n');
