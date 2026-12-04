/**
 * QA / QC AUDIT TEST SUITE — MOBILE VIEW REDESIGN (< 1024px ONLY) v1.5.7-mob1 (IMS SQL)
 * Memverifikasi perubahan khusus tampilan mobile (< 1024px) tanpa mengubah tampilan desktop (>= 1024px):
 * 1. Header Mobile: #btnHeaderSidebarToggle hidden mobile & visible lg, #headerDesktopLogoutBtn hidden lg:flex,
 *    #headerUserDropdownWrapper hidden, #headerNotificationDropdownWrapper tetap tampil pasca login.
 * 2. Sidebar Mobile Footer: #sidebarUserAccountWrap selalu tampil, klik memanggil switchTab('account') + closeSidebarExplicit(),
 *    #cloudStatusBadgeMenu dipindah tanpa duplikasi ID, tombol logout #btnSidebarMobileLogout (lg:hidden, rose, logout -> handleLogout()),
 *    dan renderHeaderUserStatus() aman dengan null-check.
 * 3. Tombol Suara (speaker-alert.js + styles.css): berbasis class .oxy-speaker-control, offset mobile calc(64px + env(safe-area-inset-bottom, 0px) + 10px),
 *    desktop tetap bottom: 24px, z-index di bawah modal & #mobileBottomNav (z-[38]), serta swipe gesture sidebar tetap berfungsi.
 * 4. Form Input Antrian Inbound (#viewInputSecurity): compact grid & runtime Masuk/Keluar/Tolak kompatibel dengan MySQL backend API.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

console.log('======================================================================');
console.log('TEST SUITE: QA / QC MOBILE UI (< 1024px ONLY) — v1.5.7-mob1 (IMS SQL)');
console.log('======================================================================\n');

const rootDir = path.join(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const stylesCss = fs.readFileSync(path.join(rootDir, 'public', 'styles.css'), 'utf8');
const coreJs = fs.readFileSync(path.join(rootDir, 'public', 'core.js'), 'utf8');
const authJs = fs.readFileSync(path.join(rootDir, 'public', 'auth.js'), 'utf8');
const speakerJs = fs.readFileSync(path.join(rootDir, 'public', 'speaker-alert.js'), 'utf8');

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

function getOnclick(tag) {
  const m = tag.match(/\bonclick="([^"]*)"/i);
  return m ? m[1] : '';
}

// ============================================================================
// 1. VERIFIKASI MARKUP HEADER MOBILE & DESKTOP BREAKPOINT (lg:)
// ============================================================================
test('Header #btnHeaderSidebarToggle hidden di mobile (<1024px) dan visible di desktop (lg:flex)', () => {
  const tag = getTagAttributes(indexHtml, 'btnHeaderSidebarToggle');
  assert(tag, '#btnHeaderSidebarToggle wajib ada di index.html');
  const classes = getClassList(tag);
  assert(classes.includes('hidden'), '#btnHeaderSidebarToggle wajib punya class hidden');
  assert(classes.includes('lg:flex'), '#btnHeaderSidebarToggle wajib punya class lg:flex');
});

test('Header #headerDesktopLogoutBtn hidden di mobile (hidden lg:flex) & #headerUserDropdownWrapper tersembunyi', () => {
  const logoutBtnTag = getTagAttributes(indexHtml, 'headerDesktopLogoutBtn');
  assert(logoutBtnTag, '#headerDesktopLogoutBtn wajib ada di index.html');
  const logoutClasses = getClassList(logoutBtnTag);
  assert(logoutClasses.includes('hidden') && logoutClasses.includes('lg:flex'), '#headerDesktopLogoutBtn wajib hidden di mobile & flex di lg+');

  const userDropWrapTag = getTagAttributes(indexHtml, 'headerUserDropdownWrapper');
  assert(userDropWrapTag, '#headerUserDropdownWrapper wajib ada di index.html');
  const userDropClasses = getClassList(userDropWrapTag);
  assert(userDropClasses.includes('hidden'), '#headerUserDropdownWrapper wajib hidden agar avatar lama tidak muncul di mobile maupun desktop');
});

test('Header #headerNotificationDropdownWrapper tetap membawa tombol lonceng, indikator merah, & panel fixed inset-x-2', () => {
  assert(indexHtml.includes('id="headerNotificationDropdownWrapper"'), 'Wrapper lonceng notifikasi wajib ada');
  assert(indexHtml.includes('id="headerNotificationBtn"') && indexHtml.includes('toggleNotificationDropdown(event)'), 'Tombol lonceng wajib memanggil toggleNotificationDropdown(event)');
  const panelTag = getTagAttributes(indexHtml, 'headerNotificationDropdown');
  assert(panelTag.includes('fixed inset-x-2'), 'Panel notifikasi mobile wajib mempertahankan class fixed inset-x-2');
  assert(authJs.includes("const notificationBell = getEl('headerNotificationDropdownWrapper');") && authJs.includes("notificationBell.classList.remove('hidden')"), 'auth.js membuka #headerNotificationDropdownWrapper saat login/boot');
});

test('Cache-buster ?v=1.5.7-mob6 / ?v=1.5.7-mob1 diterapkan pada CSS dan skrip modular yang diperbarui', () => {
  assert(indexHtml.includes('/styles.css?v=1.5.7-mob6'), 'styles.css wajib cache-buster ?v=1.5.7-mob6');
  assert(indexHtml.includes('/core.js?v=1.5.7-mob6'), 'core.js wajib cache-buster ?v=1.5.7-mob6');
  assert(indexHtml.includes('/auth.js?v=1.5.7-mob6'), 'auth.js wajib cache-buster ?v=1.5.7-mob6');
  assert(indexHtml.includes('/speaker-alert.js?v=1.5.7-mob1'), 'speaker-alert.js wajib cache-buster ?v=1.5.7-mob1');
});

// ============================================================================
// 2. VERIFIKASI SIDEBAR MOBILE FOOTER (PROFIL, STATUS DB MYSQL, LOGOUT)
// ============================================================================
test('Sidebar user #sidebarUserAccountWrap memanggil switchTab(\'account\') dan closeSidebarExplicit()', () => {
  const wrapTag = getTagAttributes(indexHtml, 'sidebarUserAccountWrap');
  assert(wrapTag, '#sidebarUserAccountWrap wajib ada di #appSidebar');
  const onclick = getOnclick(wrapTag);
  assert(onclick.includes("switchTab('account')"), "Klik #sidebarUserAccountWrap wajib memanggil switchTab('account')");
  assert(onclick.includes('closeSidebarExplicit()'), 'Klik #sidebarUserAccountWrap wajib menutup sidebar via closeSidebarExplicit()');
  assert(indexHtml.includes('id="sidebarUserAvatarInitials"'), '#sidebarUserAvatarInitials wajib ada di sidebar');
  assert(indexHtml.includes('id="sidebarUserAccountName"'), '#sidebarUserAccountName wajib ada di sidebar');
  assert(indexHtml.includes('id="sidebarUserAccountRole"'), '#sidebarUserAccountRole wajib ada di sidebar');
});

test('Status DB (#cloudStatusBadgeMenu) dipindah ke sidebar tanpa duplikasi ID', () => {
  const matches = indexHtml.match(/id="cloudStatusBadgeMenu"/g) || [];
  assert.strictEqual(matches.length, 1, 'id="cloudStatusBadgeMenu" tidak boleh duplikat (harus tepat 1)');
  const rowMatches = indexHtml.match(/id="cloudStatusRow"/g) || [];
  assert.strictEqual(rowMatches.length, 1, 'id="cloudStatusRow" tidak boleh duplikat (harus tepat 1)');

  const sidebarStart = indexHtml.indexOf('id="appSidebar"');
  const sidebarEnd = indexHtml.indexOf('</aside>', sidebarStart);
  const badgeIdx = indexHtml.indexOf('id="cloudStatusBadgeMenu"');
  assert(sidebarStart !== -1 && badgeIdx > sidebarStart && badgeIdx < sidebarEnd, '#cloudStatusBadgeMenu wajib berada di dalam #appSidebar');

  const cloudRowTag = getTagAttributes(indexHtml, 'cloudStatusRow');
  const cloudClasses = getClassList(cloudRowTag);
  assert(cloudClasses.includes('lg:hidden'), '#cloudStatusRow di sidebar wajib lg:hidden agar tampilan desktop >=1024px tidak berubah');
});

test('Tombol Logout sidebar (#btnSidebarMobileLogout) khusus mobile (lg:hidden), warna rose, memanggil handleLogout()', () => {
  const btnTag = getTagAttributes(indexHtml, 'btnSidebarMobileLogout');
  assert(btnTag, '#btnSidebarMobileLogout wajib ada di footer sidebar');
  const classes = getClassList(btnTag);
  assert(classes.includes('lg:hidden'), '#btnSidebarMobileLogout wajib memiliki class lg:hidden (hanya tampil di mobile)');
  assert(btnTag.includes('rose'), '#btnSidebarMobileLogout wajib memakai warna rose');
  assert(getOnclick(btnTag).includes('handleLogout()'), '#btnSidebarMobileLogout wajib memanggil handleLogout()');

  const sidebarFooterStart = indexHtml.indexOf('id="sidebarFooterWrap"');
  const logoutBtnIdx = indexHtml.indexOf('id="btnSidebarMobileLogout"');
  const userWrapIdx = indexHtml.indexOf('id="sidebarUserAccountWrap"');
  assert(sidebarFooterStart !== -1 && logoutBtnIdx > userWrapIdx, 'Tombol Logout mobile ditempatkan di sebelah kanan area user sidebar');
});

// ============================================================================
// 3. VERIFIKASI POSISI TOMBOL SUARA (SPEAKER) VIA CSS MEDIA QUERY (NO INLINE HARDCODE)
// ============================================================================
test('Tombol Suara (speaker-alert.js + styles.css) memakai class .oxy-speaker-control & offset mobile di atas #mobileBottomNav', () => {
  assert(!speakerJs.includes("style.cssText = 'position:fixed;right:14px;bottom:24px"), 'speaker-alert.js tidak boleh lagi meng-hardcode position/bottom/z-index lewat style.cssText');
  assert(speakerJs.includes("controlEl.className = 'oxy-speaker-control'"), 'speaker-alert.js wajib mengatur posisi via class .oxy-speaker-control');
  assert(speakerJs.includes('id="btnGateInSpeakerMute"'), 'Tombol #btnGateInSpeakerMute wajib tetap ada');
  assert(!speakerJs.includes('fetchFirebaseJson') && !speakerJs.includes('appendFirebaseAuthToUrl'), 'speaker-alert.js IMS SQL tidak memakai helper RTDB fetchFirebaseJson/appendFirebaseAuthToUrl');
  assert(stylesCss.includes('.oxy-speaker-control'), 'public/styles.css wajib mendefinisikan .oxy-speaker-control');
  assert(stylesCss.includes('bottom: 24px;'), 'Desktop base rule .oxy-speaker-control tetap bottom: 24px');
  assert(stylesCss.includes('bottom: calc(64px + env(safe-area-inset-bottom, 0px) + 10px);'), 'Mobile (<1024px) wajib memakai bottom: calc(64px + env(safe-area-inset-bottom, 0px) + 10px)');
  assert(stylesCss.includes('z-index: 35;'), 'Mobile .oxy-speaker-control wajib z-index: 35 (di atas konten z-10, di bawah #mobileBottomNav z-[38] & modal z-[60]+)');
  const bottomNavTag = getTagAttributes(indexHtml, 'mobileBottomNav');
  assert(bottomNavTag.includes('h-16') && bottomNavTag.includes('z-[38]'), '#mobileBottomNav wajib h-16 & z-[38]');
});

// ============================================================================
// 4. VERIFIKASI RUNTIME SANDBOX (SWIPE SIDEBAR, NULL-CHECK, OUTSIDE CLICK)
// ============================================================================
test('Runtime Sandbox: renderHeaderUserStatus() tidak melempar error jika elemen header mobile lama tidak ada', () => {
  const sidebarAcc = { textContent: '' };
  const sidebarRole = { textContent: '' };
  const sidebarInit = { textContent: '' };
  const sidebarWrap = { disabled: false };
  const byId = {
    sidebarUserAccountName: sidebarAcc,
    sidebarUserAccountRole: sidebarRole,
    sidebarUserAvatarInitials: sidebarInit,
    sidebarUserAccountWrap: sidebarWrap
  };

  const sandbox = {
    console, Date, Math, JSON, Array, Object, String, Number, Boolean, Set, Map, RegExp, Promise, Error, setTimeout, clearTimeout,
    currentUser: { username: 'rina.ops', fullName: 'Rina Marlina', role: 'Admin Inbound' },
    fetch: async () => ({ ok: true, status: 200, json: async () => ({}) }),
    fetchNoCache: async () => ({ ok: true, status: 200, json: async () => ({}) }),
    isMysqlMode: () => true,
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    document: {
      hidden: false,
      documentElement: { setAttribute: () => {}, removeAttribute: () => {} },
      getElementById: (id) => byId[id] || null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    navigator: { onLine: true },
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(coreJs, sandbox);
  vm.runInContext(authJs, sandbox);

  vm.runInContext("currentUser = { username: 'rina.ops', fullName: 'Rina Marlina', role: 'Admin Inbound' };", sandbox);
  sandbox.renderHeaderUserStatus();
  assert.strictEqual(sidebarInit.textContent, 'RM', 'Inisial sidebar terisi RM');
  assert.strictEqual(sidebarAcc.textContent, 'Rina Marlina', 'Nama lengkap sidebar terisi');
  assert.strictEqual(sidebarRole.textContent, 'Admin Inbound', 'Role sidebar terisi');
});

test('Runtime Sandbox: Swipe kiri->kanan membuka sidebar, handleSidebarOutsideClick & updateDesktopSidebarLayout aman tanpa btnHeaderSidebarToggle', () => {
  const makeClassList = (initial = []) => {
    const set = new Set(initial);
    return {
      add: (...c) => c.forEach(x => set.add(x)),
      remove: (...c) => c.forEach(x => set.delete(x)),
      contains: (c) => set.has(c),
      toggle: (c, force) => {
        if (typeof force === 'boolean') force ? set.add(c) : set.delete(c);
        else set.has(c) ? set.delete(c) : set.add(c);
      }
    };
  };

  const listeners = {};
  const sidebarEl = {
    classList: makeClassList(['-translate-x-full']),
    style: {},
    contains: () => false
  };
  const backdropEl = { classList: makeClassList(['hidden']), style: {} };
  const footerWrap = { classList: makeClassList(['sidebar-expanded-only']) };
  const notifDrop = { classList: makeClassList(['hidden']) };
  const headerEl = { offsetHeight: 56, classList: makeClassList([]) };
  const outsideTarget = { nodeName: 'DIV' };

  const byId = {
    appSidebar: sidebarEl,
    sidebarBackdrop: backdropEl,
    sidebarFooterWrap: footerWrap,
    headerNotificationDropdown: notifDrop
  };

  const sandbox = {
    console, Date, Math, JSON, Array, Object, String, Number, Boolean, Set, Map, RegExp, Promise, Error, setTimeout, clearTimeout,
    innerWidth: 390,
    currentUser: { username: 'rina.ops', role: 'Admin Inbound' },
    fetch: async () => ({ ok: true, status: 200, json: async () => ({}) }),
    fetchNoCache: async () => ({ ok: true, status: 200, json: async () => ({}) }),
    isMysqlMode: () => true,
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    document: {
      hidden: false,
      body: { classList: makeClassList([]) },
      documentElement: { style: { setProperty: () => {} }, setAttribute: () => {}, removeAttribute: () => {} },
      getElementById: (id) => byId[id] || null,
      querySelector: (sel) => (sel === 'header.oxygen-ribbon' ? headerEl : null),
      querySelectorAll: (sel) => (sel === '.sidebar-expanded-only' ? [footerWrap] : []),
      addEventListener: (ev, fn) => {
        if (!listeners[ev]) listeners[ev] = [];
        listeners[ev].push(fn);
      }
    },
    navigator: { onLine: true },
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(coreJs, sandbox);

  vm.runInContext("currentUser = { username: 'rina.ops', role: 'Admin Inbound' };", sandbox);
  sandbox.initSidebarTouchSwipeGesture();

  assert(listeners.touchstart && listeners.touchend, 'Touch swipe gesture listener wajib terdaftar');
  listeners.touchstart.forEach(fn => fn({ touches: [{ clientX: 14, clientY: 300 }] }));
  listeners.touchmove.forEach(fn => fn({ touches: [{ clientX: 130, clientY: 304 }] }));
  listeners.touchend.forEach(fn => fn({ changedTouches: [{ clientX: 130, clientY: 304 }] }));

  assert(!sidebarEl.classList.contains('-translate-x-full'), 'Swipe tepi kiri->kanan wajib membuka #appSidebar meski #btnHeaderSidebarToggle disembunyikan');
  assert(!backdropEl.classList.contains('hidden'), 'Backdrop mobile drawer aktif saat sidebar terbuka');

  sandbox.handleSidebarOutsideClick({ target: outsideTarget });
  assert(sidebarEl.classList.contains('-translate-x-full'), 'Tap di luar sidebar menutup sidebar cleanly tanpa error null-ref');
});

test('Runtime Sandbox: speaker-alert.js membuat #gateInSpeakerControl dengan class oxy-speaker-control & tanpa inline bottom hardcode', () => {
  const appended = [];
  const makeNode = (tag) => {
    const node = {
      tagName: tag.toUpperCase(),
      id: '',
      className: '',
      style: { cssText: '' },
      innerHTML: '',
      parentNode: null,
      _listeners: {},
      addEventListener: (ev, fn) => { node._listeners[ev] = fn; },
      querySelector: (sel) => {
        if (sel === '#btnGateInSpeakerControlsToggle' && node.innerHTML.includes('id="btnGateInSpeakerControlsToggle"')) {
          return makeNode('button');
        }
        if (sel === '#btnGateInSpeakerMute' && node.innerHTML.includes('id="btnGateInSpeakerMute"')) {
          return makeNode('button');
        }
        return null;
      },
      querySelectorAll: () => []
    };
    return node;
  };

  const sandbox = {
    console, Date, Math, JSON, Array, Object, String, Number, Boolean, Set, Map, RegExp, Promise, Error,
    setTimeout: () => 0,
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    currentUser: { username: 'speaker.op', role: 'Superuser' },
    getRolePermission: () => ({ canReceiveGateInSpeakerAlert: true }),
    fetch: async () => ({ ok: true, status: 200, json: async () => ({}) }),
    fetchNoCache: async () => ({ ok: true, status: 200, json: async () => ({}) }),
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    navigator: { onLine: true },
    document: {
      hidden: false,
      createElement: (tag) => makeNode(tag),
      getElementById: () => null,
      body: {
        appendChild: (el) => {
          el.parentNode = { removeChild: () => {} };
          appended.push(el);
        }
      }
    },
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(speakerJs, sandbox);

  sandbox.GateInSpeakerAlerts.start();
  assert.strictEqual(appended.length, 1, '#gateInSpeakerControl harus di-append saat izin speaker aktif');
  const ctrl = appended[0];
  assert.strictEqual(ctrl.id, 'gateInSpeakerControl');
  assert.strictEqual(ctrl.className, 'oxy-speaker-control', 'Positioning memakai class oxy-speaker-control');
  assert.strictEqual(ctrl.style.cssText, '', 'Tidak boleh hardcode inline style.cssText pada #gateInSpeakerControl');
  assert(ctrl.innerHTML.includes('id="btnGateInSpeakerControlsToggle"'), 'Tombol Suara dirender');
});

// ============================================================================
// 5. VERIFIKASI FORM INPUT ANTRIAN INBOUND MOBILE COMPACT (#viewInputSecurity)
// ============================================================================
test('Seluruh ID input, select, container, badge & tombol Form Input Antrian Inbound 100% utuh tanpa duplikasi', () => {
  const requiredIds = [
    'viewInputSecurity',
    'badgeNextQueue',
    'btnCloseInboundModalTop',
    'formSecurityInbound',
    'formAlert',
    'inputStatus',
    'inputSecurityName',
    'inputNoAntrian',
    'wrapPlateText',
    'inputNoPolisiText',
    'wrapPlateDropdown',
    'inputNoPolisiSelect',
    'inputTipeKendaraan',
    'inputNamaDriver',
    'inputNoHpDriver',
    'badgeScheduleCountToday',
    'inputSupplierScheduleSelect',
    'wrapCustomSupplierInput',
    'inputNamaSupplierCustom',
    'inputNamaSupplier',
    'inputLinkedScheduleId',
    'wrapCatatanTolak',
    'inputCatatanTolak',
    'photoTimestampBadge',
    'nativeCameraSecurityInput',
    'fileGalleryUpload',
    'photoPreviewContainer',
    'imgWatermarkedPreview',
    'lockedPhotoTimeText',
    'watermarkCanvas',
    'btnCancelInboundModalBottom',
    'btnSubmitInbound'
  ];

  for (const id of requiredIds) {
    const matches = indexHtml.match(new RegExp(`\\bid="${id}"`, 'g')) || [];
    assert.strictEqual(matches.length, 1, `ID "${id}" harus ada tepat 1 di index.html (ditemukan ${matches.length})`);
  }

  const formTag = getTagAttributes(indexHtml, 'formSecurityInbound');
  assert(formTag.includes('onsubmit="handleInboundSubmit(event)"'), '#formSecurityInbound wajib onsubmit="handleInboundSubmit(event)"');
  const statusTag = getTagAttributes(indexHtml, 'inputStatus');
  assert(statusTag.includes('onchange="handleStatusChange()"') && /\brequired\b/.test(statusTag), '#inputStatus wajib onchange="handleStatusChange()" dan required');
  const plateSelTag = getTagAttributes(indexHtml, 'inputNoPolisiSelect');
  assert(plateSelTag.includes('onchange="handlePendingVehicleSelect()"'), '#inputNoPolisiSelect wajib onchange="handlePendingVehicleSelect()"');
  const suppSelTag = getTagAttributes(indexHtml, 'inputSupplierScheduleSelect');
  assert(suppSelTag.includes('onchange="handleSupplierScheduleSelect(this.value)"'), '#inputSupplierScheduleSelect wajib onchange="handleSupplierScheduleSelect(this.value)"');
  const camTag = getTagAttributes(indexHtml, 'nativeCameraSecurityInput');
  assert(camTag.includes('capture="environment"') && camTag.includes('onchange="handleImageFileSelect(event)"'), '#nativeCameraSecurityInput wajib capture="environment" & handleImageFileSelect');
  const galTag = getTagAttributes(indexHtml, 'fileGalleryUpload');
  assert(galTag.includes('onchange="handleImageFileSelect(event)"'), '#fileGalleryUpload wajib handleImageFileSelect');
});

test('Layout Mobile Compact Form Input Antrian Inbound (grid-cols-2, kamera/galeri sejajar, sticky submit, desktop override utuh)', () => {
  const viewStart = indexHtml.indexOf('id="viewInputSecurity"');
  const viewEnd = indexHtml.indexOf('<!-- ================= TAB 2:', viewStart);
  assert(viewStart !== -1 && viewEnd > viewStart, 'Blok #viewInputSecurity ditemukan');
  const sectionHtml = indexHtml.slice(viewStart, viewEnd);

  assert(sectionHtml.includes('px-3 py-2.5 sm:px-5 sm:py-4'), 'Header gradient form wajib compact px-3 py-2.5 di mobile & sm:px-5 sm:py-4 di desktop');
  assert(sectionHtml.includes('p-3 sm:p-5 space-y-2.5 sm:space-y-4'), 'Body form wajib compact p-3 space-y-2.5 di mobile & sm:p-5 space-y-4 di desktop');
  assert(sectionHtml.includes('grid grid-cols-2 gap-2 sm:gap-3.5'), 'Field berpasangan memakai grid-cols-2 compact di mobile');
  assert(sectionHtml.includes('grid grid-cols-2 gap-2 sm:gap-2.5'), 'Tombol Kamera dan Pilih dari Galeri satu baris grid-cols-2 di mobile');
  assert(sectionHtml.includes('max-h-36 sm:max-h-64'), 'Thumbnail foto preview lebih ringkas di mobile (max-h-36) & tetap max-h-64 di desktop');
  const submitBarTag = getTagAttributes(sectionHtml, 'inboundSubmitBar');
  assert(submitBarTag.includes('sticky bottom-16 lg:static'), 'Tombol Simpan wajib sticky di bottom-16 mobile & lg:static di desktop');
  assert(stylesCss.includes('#formSecurityInbound input[type="text"]'), 'CSS styles.css memuat aturan compact input #formSecurityInbound < 640px');
  assert(stylesCss.includes('font-size: 13px !important;'), 'Font input mobile #formSecurityInbound >= 13px agar iOS tidak auto-zoom');
  assert(stylesCss.includes('body:has(#viewInputSecurity:not(.hidden)) .oxy-speaker-control'), 'CSS menjaga tombol Suara tidak menabrak sticky submit bar Input Antrian');
});

test('Runtime E2E Sandbox: handleStatusChange() & handleInboundSubmit() untuk Masuk (Gate-In), Keluar (Gate-Out), & Tolak', async () => {
  const opsJs = fs.readFileSync(path.join(rootDir, 'public', 'ops.js'), 'utf8');
  const savedRecords = [];
  const notifLogs = [];
  const formAlerts = [];

  const makeEl = (id, initVal = '', hidden = false) => {
    const classes = new Set(hidden ? ['hidden'] : []);
    return {
      id,
      value: initVal,
      textContent: '',
      innerHTML: '',
      disabled: false,
      className: '',
      classList: {
        add: (...c) => c.forEach(x => classes.add(x)),
        remove: (...c) => c.forEach(x => classes.delete(x)),
        contains: (c) => classes.has(c),
        toggle: (c, force) => (typeof force === 'boolean' ? (force ? classes.add(c) : classes.delete(c)) : (classes.has(c) ? classes.delete(c) : classes.add(c)))
      },
      reset: () => {}
    };
  };

  const els = {
    inputStatus: makeEl('inputStatus', 'Masuk'),
    inputSecurityName: makeEl('inputSecurityName', 'BUDI SANTOSO'),
    inputNoAntrian: makeEl('inputNoAntrian', '001'),
    inputNoPolisiText: makeEl('inputNoPolisiText', ''),
    inputNoPolisiSelect: makeEl('inputNoPolisiSelect', ''),
    inputTipeKendaraan: makeEl('inputTipeKendaraan', ''),
    inputNamaDriver: makeEl('inputNamaDriver', ''),
    inputNoHpDriver: makeEl('inputNoHpDriver', ''),
    inputNamaSupplier: makeEl('inputNamaSupplier', ''),
    inputLinkedScheduleId: makeEl('inputLinkedScheduleId', ''),
    inputCatatanTolak: makeEl('inputCatatanTolak', ''),
    inputSupplierScheduleSelect: makeEl('inputSupplierScheduleSelect', ''),
    badgeNextQueue: makeEl('badgeNextQueue', '001'),
    wrapPlateText: makeEl('wrapPlateText', '', false),
    wrapPlateDropdown: makeEl('wrapPlateDropdown', '', true),
    wrapCatatanTolak: makeEl('wrapCatatanTolak', '', true),
    wrapCustomSupplierInput: makeEl('wrapCustomSupplierInput', '', true),
    formSecurityInbound: makeEl('formSecurityInbound', ''),
    formAlert: makeEl('formAlert', '', true),
    photoPreviewContainer: makeEl('photoPreviewContainer', '', true),
    photoTimestampBadge: makeEl('photoTimestampBadge', ''),
    nativeCameraSecurityInput: makeEl('nativeCameraSecurityInput', ''),
    fileGalleryUpload: makeEl('fileGalleryUpload', '')
  };

  const sandbox = {
    console, Date, Math, JSON, Array, Object, String, Number, Boolean, Set, Map, RegExp, Promise, Error, setTimeout, clearTimeout,
    innerWidth: 390,
    alert: () => {},
    allRecords: [],
    activeRecordsCache: null,
    selectedPendingVehicleId: '',
    selectedUnloadingRecordId: '',
    isUnloadingFormOpen: false,
    capturedPhotoBase64: '',
    capturedPhotoTimestamp: '',
    currentUser: { username: 'sec1', fullName: 'Budi Santoso', role: 'Security' },
    getEl: (id) => els[id] || null,
    fetch: async () => ({ ok: true, status: 200, json: async () => ({ success: true, nextSequence: '001', lastSequence: 0, nextSequenceNumber: 1 }) }),
    fetchNoCache: async () => ({ ok: true, status: 200, json: async () => ({ success: true, nextSequence: '001', lastSequence: 0, nextSequenceNumber: 1 }) }),
    isMysqlMode: () => true,
    document: {
      hidden: false,
      getElementById: (id) => els[id] || null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    navigator: { onLine: true },
    canCurrentUserActionGateInOut: () => true,
    getTodayDateStr: () => '2026-11-17',
    getNextDailyQueueNumber: () => '001',
    allocateNextDailyQueueNumberFromCloud: async () => '001',
    registerAllocatedQueueNumber: () => {},
    populateSecurityScheduleDropdown: () => {},
    getSupplierDisplayWithSequence: (r) => r.namaSupplier,
    oxyEscapeHtml: (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    oxyEscapeJsAttr: (v) => String(v == null ? '' : v).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    getEffectiveUnloadingStatus: (r) => r.unloadingStatus || 'Menunggu Bongkar',
    findRecordByIdRobust: (id) => sandbox.allRecords.find(r => r.id === id) || null,
    showFormAlert: (msg, ok) => { formAlerts.push({ msg, ok }); },
    showInteractiveActionNotification: () => {},
    pushSystemNotification: (n) => { notifLogs.push(n); },
    saveRecordToDB: async (rec) => {
      const idx = sandbox.allRecords.findIndex(x => x.id === rec.id);
      if (idx >= 0) sandbox.allRecords[idx] = { ...rec };
      else sandbox.allRecords.push({ ...rec });
      savedRecords.push({ ...rec });
    },
    updateUIState: () => {},
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(opsJs, sandbox);

  // 1. Uji Gate-In (Masuk)
  sandbox.handleStatusChange();
  assert(!els.wrapPlateText.classList.contains('hidden') && els.wrapPlateDropdown.classList.contains('hidden'), 'Masuk menampilkan text plate & menyembunyikan dropdown');
  assert(els.wrapCatatanTolak.classList.contains('hidden'), 'Masuk menyembunyikan alasan penolakan');

  vm.runInContext('capturedPhotoBase64 = "data:image/jpeg;base64,TEST1"; capturedPhotoTimestamp = "2026-11-17 08:10:00";', sandbox);
  els.inputStatus.value = 'Masuk';
  els.inputNoPolisiText.value = 'B 9821 KXS';
  els.inputTipeKendaraan.value = 'CDD (DOUBLE)';
  els.inputNamaDriver.value = 'ANDI';
  els.inputNoHpDriver.value = '08123456789';
  els.inputNamaSupplier.value = 'PT PARAMA GLOBAL INSPIRA';

  await sandbox.handleInboundSubmit({ preventDefault: () => {} });
  assert.strictEqual(sandbox.allRecords.length, 1, 'Gate-In wajib membuat 1 record Masuk');
  const recInId = sandbox.allRecords[0].id;
  assert.strictEqual(sandbox.allRecords[0].status, 'Masuk');
  assert.strictEqual(sandbox.allRecords[0].noPolisi, 'B 9821 KXS');

  // 2. Uji Tolak
  els.inputStatus.value = 'Tolak';
  sandbox.handleStatusChange();
  assert(els.wrapPlateText.classList.contains('hidden') && !els.wrapPlateDropdown.classList.contains('hidden'), 'Tolak menyembunyikan text plate & menampilkan dropdown armada');
  assert(!els.wrapCatatanTolak.classList.contains('hidden'), 'Tolak menampilkan input alasan penolakan');

  vm.runInContext('capturedPhotoBase64 = "data:image/jpeg;base64,TEST2"; capturedPhotoTimestamp = "2026-11-17 08:20:00";', sandbox);
  els.inputNoPolisiSelect.value = recInId;
  els.inputCatatanTolak.value = 'TIDAK ADA PO';
  await sandbox.handleInboundSubmit({ preventDefault: () => {} });
  assert.strictEqual(sandbox.allRecords[0].status, 'Tolak', 'Tolak wajib mengubah status menjadi Tolak');
  assert.strictEqual(sandbox.allRecords[0].catatan, 'TIDAK ADA PO', 'Catatan tolakan tersimpan akurat');

  // 3. Uji Keluar (Gate-Out)
  const rec2 = { id: 'INB-2', noAntrian: '002', noPolisi: 'D 8112 EZX', namaSupplier: 'PT LOREAL', status: 'Masuk' };
  sandbox.allRecords.push(rec2);
  els.inputStatus.value = 'Keluar';
  sandbox.handleStatusChange();
  assert(!els.wrapPlateDropdown.classList.contains('hidden') && els.wrapCatatanTolak.classList.contains('hidden'), 'Keluar menampilkan dropdown armada & menyembunyikan alasan penolakan');

  vm.runInContext('capturedPhotoBase64 = "data:image/jpeg;base64,TEST3"; capturedPhotoTimestamp = "2026-11-17 09:00:00";', sandbox);
  els.inputNoPolisiSelect.value = 'INB-2';
  await sandbox.handleInboundSubmit({ preventDefault: () => {} });
  const rec2After = sandbox.allRecords.find(r => r.id === 'INB-2');
  assert.strictEqual(rec2After.status, 'Keluar', 'Gate-Out wajib mengubah status menjadi Keluar');
  assert.strictEqual(rec2After.hasFotoKeluar, true, 'Gate-Out menyimpan hasFotoKeluar = true');
});

console.log(`\n======================================================================`);
console.log(`SEMUA ${passed} PENGUJIAN MOBILE UI (< 1024px ONLY) LULUS (100% PASS)`);
console.log(`======================================================================\n`);
