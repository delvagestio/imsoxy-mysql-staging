/**
 * QA / QC AUDIT TEST SUITE — MOBILE POPUP MODALS & LIVE MONITORING TABS (< 640px ONLY) v1.5.7-mob5 (IMS SQL)
 * Memverifikasi redesain mobile-first (< 640px) Popup 1 (#scheduleInputModal), Popup 2
 * (#createPoFormModal, #createPoSkuRejectModal, #createPoPdfPreviewModal), Popup 3 (#scheduleDetailModal),
 * serta #monitorMobileTabBar & switchMobileMonitorTab() tanpa mengubah tampilan desktop (>= 640px / >= 1024px)
 * maupun kontrak data/RBAC/MySQL compat sync:
 * 1. Audit statis menyeluruh: 57 frozen ID + 2 mobile footer badge + 13 support ID + 25 #scheduleDetailModal ID unik tepat 1x,
 *    zero duplicate IDs di seluruh index.html, zero rounded-3xl, zero em-dash di Popup 1 & Popup 2,
 *    #scheduleInputModal berada di luar <main id="mainAppContent">, cache-buster ?v=1.5.7-mob6,
 *    bottom-sheet / full-height classes & sm:/lg: desktop overrides, ARIA labels & min-h tap targets.
 * 2. Runtime Node VM Popup 1: openScheduleInputModal(), switchScheduleInputNumberTab('ASN'|'PO'),
 *    addScheduleAsnInTag(), addScheduleNomorPoTag(), autoGrowScheduleKeterangan(), resetScheduleInboundForm().
 * 3. Runtime Node VM Popup 2: openCreatePoModal() (tetap terbuka bila <4 field terisi; auto-collapse bila 4 field
 *    terisi di mobile & tidak collapse di desktop), toggleCreatePoInfoSectionMobile(),
 *    switchCreatePoInputMode('BULK'|'MANUAL'), handleCreatePoManualSkuInput(), renderCreatePoDraftItemsTable(),
 *    renderCreatePoQuickNomorTags(), openCreatePoSkuRejectModal(), handleCreatePoExcelUpload(),
 *    handleSaveCreatePoSubmit() auto-expand validation, & cascading Escape key handler di core.js.
 * 4. Audit statis & Runtime VM Tugas 1 (#scheduleDetailModal) & Tugas 2 (#monitorMobileTabBar / switchMobileMonitorTab).
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

console.log('======================================================================');
console.log('TEST SUITE: QA / QC MOBILE POPUP MODALS (< 640px ONLY) — v1.5.7-mob5 (IMS SQL)');
console.log('======================================================================\n');

const rootDir = path.join(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const stylesCss = fs.readFileSync(path.join(rootDir, 'public', 'styles.css'), 'utf8');
const coreJs = fs.readFileSync(path.join(rootDir, 'public', 'core.js'), 'utf8');
const authJs = fs.readFileSync(path.join(rootDir, 'public', 'auth.js'), 'utf8');
const monitorJs = fs.readFileSync(path.join(rootDir, 'public', 'monitor.js'), 'utf8');
const scheduleJs = fs.readFileSync(path.join(rootDir, 'public', 'schedule-inbound.js'), 'utf8');

let passed = 0;
async function test(desc, fn) {
  try {
    await fn();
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

function getModalSlice(html, startMarker, endMarker) {
  const sRaw = html.indexOf(startMarker);
  const s = sRaw > 0 ? Math.max(0, html.lastIndexOf('<div', sRaw)) : sRaw;
  const e = html.indexOf(endMarker, sRaw);
  assert(s !== -1 && e > s, `Blok HTML antara "${startMarker}" dan "${endMarker}" harus ditemukan`);
  return html.slice(s, e);
}

(async () => {
// ============================================================================
// 1. AUDIT STATIS: FROZEN IDs, ZERO DUPLICATES, STACKING CONTEXT, CACHE-BUSTER
// ============================================================================
await test('Zero duplicate IDs di seluruh index.html & seluruh 59 frozen ID + 13 support ID tepat 1 kali', () => {
  const allIds = [...indexHtml.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  const counts = {};
  for (const id of allIds) {
    counts[id] = (counts[id] || 0) + 1;
  }
  const duplicates = Object.entries(counts).filter(([, c]) => c > 1);
  assert.strictEqual(duplicates.length, 0, `Ditemukan ID duplikat di index.html: ${JSON.stringify(duplicates)}`);

  const frozenPopup1 = [
    'scheduleInputModal', 'formScheduleTitleText', 'formInputScheduleInbound', 'inputScheduleStatus',
    'inputScheduleUserRole', 'inputScheduleTanggalPoRelease', 'inputScheduleUser',
    'inputScheduleTanggalKedatangan', 'inputScheduleDateWarning', 'scheduleAsnInCountBadge',
    'inputScheduleAsnInText', 'scheduleAsnInTagsContainer', 'scheduleNomorPoCountBadge',
    'inputScheduleNomorPoText', 'scheduleNomorPoTagsContainer', 'inputSchedulePtSupplier',
    'inputScheduleNamaBrand', 'inputScheduleQtyPcs', 'inputScheduleKeterangan',
    'btnSubmitSchedule', 'btnSubmitScheduleText'
  ];
  const frozenPopup2 = [
    'createPoFormModal', 'createPoFormModalTitle', 'formCreatePoModal', 'createPoScheduleSelect',
    'createPoQuickNomorCandidatesWrap', 'createPoInputNomorPoAsn', 'createPoInputTanggal',
    'createPoInputNamaPtSupplier', 'createPoInputNamaBrand', 'btnCreatePoModeBulk',
    'btnCreatePoModeManual', 'createPoBulkModePanel', 'createPoExcelFileInput',
    'createPoUploadFileStatus', 'createPoManualModePanel', 'createPoManualSkuMatchBadge',
    'createPoManualSkuInput', 'createPoManualSkuDropdown', 'createPoManualSkuDescPreview',
    'createPoManualSkuVarianPreview', 'createPoManualQtyInput', 'createPoManualBasePriceInput',
    'createPoManualExpDateInput', 'createPoDraftTotalRowsBadge', 'createPoDraftTotalQtyBadge',
    'createPoDraftItemsTbody', 'createPoDraftFooterTotalQty', 'createPoInputCatatan',
    'createPoFooterMobileRowsBadge', 'createPoFooterMobileQtyBadge',
    'createPoSkuRejectModal', 'createPoSkuRejectCountBadge', 'createPoSkuRejectSourceTitle',
    'createPoSkuRejectTbody', 'btnCreatePoGoToMasterSku',
    'createPoPdfPreviewModal', 'createPoPdfPreviewTitle', 'createPoPdfPreviewIframe'
  ];
  const supportIds = [
    'btnScheduleMobTabAsn', 'btnScheduleMobTabPo', 'scheduleAsnInTabCount',
    'scheduleNomorPoTabCount', 'scheduleAsnInCol', 'scheduleNomorPoCol',
    'createPoHeaderInfoSection', 'btnToggleCreatePoInfo', 'createPoInfoStatusChip',
    'createPoInfoSummaryText', 'createPoInfoFieldsWrap', 'createPoDraftItemsMobileList',
    'createPoSkuRejectMobileList'
  ];

  for (const id of [...frozenPopup1, ...frozenPopup2, ...supportIds]) {
    assert.strictEqual(counts[id], 1, `ID wajib "${id}" harus ada tepat 1 kali (ditemukan ${counts[id] || 0})`);
  }
});

await test('#scheduleInputModal dipindahkan keluar dari <main id="mainAppContent"> & #viewInputSchedule tetap sebelum #viewMonitorSchedule', () => {
  const mainStart = indexHtml.indexOf('<main id="mainAppContent"');
  const mainEnd = indexHtml.indexOf('</main>', mainStart);
  const schedModalIdx = indexHtml.indexOf('id="scheduleInputModal"');
  const schedDetailCommentIdx = indexHtml.indexOf('MODAL DETAIL JADWAL INBOUND KALENDER');
  assert(mainStart !== -1 && mainEnd > mainStart, '<main id="mainAppContent"> ditemukan');
  assert(schedModalIdx > mainEnd, '#scheduleInputModal wajib berada di luar </main> agar bebas stacking context z-10');
  assert(schedDetailCommentIdx > schedModalIdx, '#scheduleInputModal wajib ditempatkan sebelum MODAL DETAIL JADWAL INBOUND KALENDER');

  const viewInputIdx = indexHtml.indexOf('id="viewInputSchedule"');
  const viewMonitorIdx = indexHtml.indexOf('id="viewMonitorSchedule"');
  assert(viewInputIdx !== -1 && viewMonitorIdx > viewInputIdx, '#viewInputSchedule wajib tetap berada sebelum #viewMonitorSchedule');
});

await test('Zero rounded-3xl di public/schedule-inbound.js & Popup 1/2, zero em-dash baru di Popup 1 & Popup 2, dan cache-buster ?v=1.5.7-mob6 terpasang', () => {
  assert(!scheduleJs.includes('rounded-3xl'), 'public/schedule-inbound.js dilarang memakai rounded-3xl');

  const popup1Html = getModalSlice(indexHtml, 'id="scheduleInputModal"', 'MODAL DETAIL JADWAL INBOUND KALENDER');
  const popup2Html = getModalSlice(indexHtml, 'id="createPoFormModal"', 'id="feedbackInboundChatModal"');

  assert(!popup1Html.includes('rounded-3xl'), 'Popup 1 dilarang memakai rounded-3xl');
  assert(!popup2Html.includes('rounded-3xl'), 'Popup 2 dilarang memakai rounded-3xl');
  assert(!popup1Html.includes('&mdash;') && !popup1Html.includes('\u2014'), 'Popup 1 dilarang mengandung em-dash baru');
  assert(!popup2Html.includes('&mdash;') && !popup2Html.includes('\u2014'), 'Popup 2 dilarang mengandung em-dash (antislop R-02)');

  assert(indexHtml.includes('/styles.css?v=1.5.7-mob6'), 'styles.css wajib cache-buster ?v=1.5.7-mob6');
  assert(indexHtml.includes('/core.js?v=1.5.7-mob6'), 'core.js wajib cache-buster ?v=1.5.7-mob6');
  assert(indexHtml.includes('/schedule-inbound.js?v=1.5.7-mob6'), 'schedule-inbound.js wajib cache-buster ?v=1.5.7-mob6');
  assert(indexHtml.includes('/auth.js?v=1.5.7-mob6'), 'auth.js wajib cache-buster ?v=1.5.7-mob6');
  assert(indexHtml.includes('/speaker-alert.js?v=1.5.7-mob1'), 'speaker-alert.js wajib cache-buster ?v=1.5.7-mob1');
});

await test('Popup 1 (#scheduleInputModal): bottom-sheet classes, sm: desktop overrides, ARIA labels, min-h tap targets & kontrak teks v1.5.4', () => {
  const popup1Html = getModalSlice(indexHtml, 'id="scheduleInputModal"', 'MODAL DETAIL JADWAL INBOUND KALENDER');
  const modalTag = getTagAttributes(popup1Html, 'scheduleInputModal');
  const modalCls = getClassList(modalTag);

  assert(modalCls.includes('z-[70]') && modalCls.includes('items-end') && modalCls.includes('sm:items-center'), '#scheduleInputModal wajib bottom-sheet items-end sm:items-center dengan z-[70]');
  assert(modalCls.includes('p-0') && modalCls.includes('sm:p-4'), '#scheduleInputModal wajib p-0 sm:p-4');
  assert(popup1Html.includes('rounded-t-2xl rounded-b-none sm:rounded-2xl'), 'Card Popup 1 wajib rounded-t-2xl rounded-b-none sm:rounded-2xl');
  assert(popup1Html.includes('max-h-[94dvh] sm:max-h-[92vh]'), 'Card Popup 1 wajib max-h-[94dvh] sm:max-h-[92vh]');
  assert(popup1Html.includes('hidden sm:block text-[11px] text-sky-200'), 'Subtitle Popup 1 tersembunyi di mobile namun utuh di desktop');
  assert(popup1Html.includes('aria-label="Tutup Form Jadwal Inbound"') && popup1Html.includes('w-9 h-9 sm:w-8 sm:h-8'), 'Tombol tutup Popup 1 wajib punya aria-label & w-9 h-9 sm:w-8 sm:h-8');

  const tabAsnTag = getTagAttributes(popup1Html, 'btnScheduleMobTabAsn');
  const tabPoTag = getTagAttributes(popup1Html, 'btnScheduleMobTabPo');
  assert(tabAsnTag.includes('role="tab"') && tabAsnTag.includes('min-h-[36px]'), '#btnScheduleMobTabAsn wajib role=tab & min-h-[36px]');
  assert(tabPoTag.includes('role="tab"') && tabPoTag.includes('min-h-[36px]'), '#btnScheduleMobTabPo wajib role=tab & min-h-[36px]');
  assert(popup1Html.includes('grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-4'), 'Kolom ASN & PO kembali 2 kolom di desktop (sm:grid-cols-2)');
  assert(popup1Html.includes('grid grid-cols-2 sm:grid-cols-12 gap-2 sm:gap-3.5'), 'Supplier full + Brand & Qty 2 kolom di mobile, 12-grid di desktop');

  const ketTag = getTagAttributes(popup1Html, 'inputScheduleKeterangan');
  assert(ketTag.includes('rows="1"') && ketTag.includes('oninput="autoGrowScheduleKeterangan(this)"'), '#inputScheduleKeterangan wajib rows=1 & autoGrowScheduleKeterangan');
  assert(popup1Html.includes('pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))]'), 'Footer Popup 1 wajib memakai safe-area-inset-bottom');
  assert(getTagAttributes(popup1Html, 'btnSubmitSchedule').includes('min-h-[44px] sm:min-h-0'), '#btnSubmitSchedule wajib min-h-[44px] di mobile');
  assert(popup1Html.includes('aria-label="Download Template Upload PO Excel"'), 'Tombol shortcut template wajib ber-aria-label');

  assert(popup1Html.includes('Reservasi kedatangan inbound supplier'), 'Subtitle desktop wajib tetap ada untuk kontrak v1.5.4');
  assert(popup1Html.includes('Tersedia Senin - Sabtu, kecuali hari Minggu') && popup1Html.includes('Hari Libur Nasional tidak ada jadwal operasional gudang'), 'Helper tanggal desktop wajib tetap utuh');
});

await test('Popup 2 (#createPoFormModal, #createPoSkuRejectModal, #createPoPdfPreviewModal): sheet classes, sm:/lg: overrides, ARIA & tap targets', () => {
  const popup2Html = getModalSlice(indexHtml, 'id="createPoFormModal"', 'id="feedbackInboundChatModal"');

  // 2A: Create PO Form Modal
  const poTag = getTagAttributes(popup2Html, 'createPoFormModal');
  assert(poTag.includes('z-[86]') && poTag.includes('p-0 sm:p-5') && poTag.includes('items-end sm:items-center'), '#createPoFormModal wajib full-height sheet mobile p-0 sm:p-5');
  assert(popup2Html.includes('rounded-none sm:rounded-2xl') && popup2Html.includes('h-[100dvh] sm:h-auto max-h-[100dvh] sm:max-h-[92vh]'), 'Card #createPoFormModal wajib 100dvh mobile & sm:rounded-2xl desktop');
  assert(popup2Html.includes('aria-label="Tutup Modal Buat PO"') && popup2Html.includes('w-9 h-9 sm:w-8 sm:h-8'), 'Tombol close #createPoFormModal wajib ber-aria-label & 36px');

  const toggleInfoTag = getTagAttributes(popup2Html, 'btnToggleCreatePoInfo');
  assert(getClassList(toggleInfoTag).includes('sm:hidden') && toggleInfoTag.includes('aria-expanded=') && toggleInfoTag.includes('aria-controls="createPoInfoFieldsWrap"'), '#btnToggleCreatePoInfo wajib sm:hidden + aria-expanded + aria-controls');
  assert(popup2Html.includes('grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3'), 'Header 4 field PO wajib grid-cols-2 mobile & lg:grid-cols-4 desktop');
  assert(popup2Html.includes('lg:order-1') && popup2Html.includes('lg:order-2') && popup2Html.includes('lg:order-3') && popup2Html.includes('lg:order-4'), 'Header 4 field PO menjaga urutan kolom desktop identik via lg:order-1..4');
  assert(popup2Html.includes('w-full sm:w-auto sm:min-w-[300px]'), 'Segmented switcher mode PO tidak boleh memaksa min-w-[300px] di mobile');

  const btnBulkTag = getTagAttributes(popup2Html, 'btnCreatePoModeBulk');
  const btnManualTag = getTagAttributes(popup2Html, 'btnCreatePoModeManual');
  assert(btnBulkTag.includes('role="tab"') && btnBulkTag.includes('min-h-[38px] sm:min-h-0'), '#btnCreatePoModeBulk wajib role=tab & min-h-[38px]');
  assert(btnManualTag.includes('role="tab"') && btnManualTag.includes('min-h-[38px] sm:min-h-0'), '#btnCreatePoModeManual wajib role=tab & min-h-[38px]');

  const dropTag = getTagAttributes(popup2Html, 'createPoManualSkuDropdown');
  assert(dropTag.includes('max-h-44 sm:max-h-52'), '#createPoManualSkuDropdown wajib max-h-44 sm:max-h-52');
  assert(popup2Html.includes('grid grid-cols-12 gap-2 sm:gap-2.5 items-end') && popup2Html.includes('col-span-5 sm:col-span-4 min-w-0'), 'Panel manual SKU memakai grid-cols-12 dengan Exp Date col-span-5 sm:col-span-4');
  assert(popup2Html.includes('onclick="addCreatePoManualItemRow()"') && popup2Html.includes('min-h-[40px] sm:min-h-0'), 'Tombol Tambah Manual PO wajib min-h-[40px]');
  assert(popup2Html.includes('onclick="clearCreatePoDraftItems()"') && popup2Html.includes('min-h-[36px] sm:min-h-0 px-2.5 py-1'), 'Tombol Kosongkan draft PO wajib min-h-[36px] sm:min-h-0');

  const mobDraftTag = getTagAttributes(popup2Html, 'createPoDraftItemsMobileList');
  assert(getClassList(mobDraftTag).includes('sm:hidden'), '#createPoDraftItemsMobileList wajib sm:hidden');
  assert(popup2Html.includes('<div class="hidden sm:block overflow-x-auto max-h-60 custom-scrollbar">'), 'Tabel draft desktop wajib hidden sm:block');
  assert(popup2Html.includes('id="createPoFooterMobileRowsBadge"') && popup2Html.includes('id="createPoFooterMobileQtyBadge"'), 'Badge ringkasan footer mobile wajib terpasang unik');
  assert(popup2Html.includes('min-h-[44px] sm:min-h-0 px-4 sm:px-5 py-2.5'), 'Tombol simpan footer PO wajib min-h-[44px]');

  // 2B: SKU Reject Modal
  const rejectTag = getTagAttributes(popup2Html, 'createPoSkuRejectModal');
  assert(rejectTag.includes('z-[92]') && rejectTag.includes('items-end sm:items-center') && rejectTag.includes('p-0 sm:p-5'), '#createPoSkuRejectModal wajib bottom-sheet z-[92]');
  assert(popup2Html.includes('rounded-t-2xl rounded-b-none sm:rounded-2xl') && popup2Html.includes('max-h-[92dvh] sm:max-h-[90vh]'), 'Card Reject Modal wajib rounded-t-2xl & max-h-[92dvh]');
  assert(getClassList(getTagAttributes(popup2Html, 'createPoSkuRejectMobileList')).includes('sm:hidden'), '#createPoSkuRejectMobileList wajib sm:hidden');
  assert(popup2Html.includes('aria-label="Tutup Modal SKU Ditolak"'), 'Tombol close Reject Modal wajib ber-aria-label');
  assert(getTagAttributes(popup2Html, 'btnCreatePoGoToMasterSku').includes('min-h-[44px] sm:min-h-0'), 'Tombol footer Reject Modal wajib min-h-[44px]');

  // 2C: PDF Preview Modal
  const pdfTag = getTagAttributes(popup2Html, 'createPoPdfPreviewModal');
  assert(pdfTag.includes('z-[90]') && pdfTag.includes('p-0 sm:p-5'), '#createPoPdfPreviewModal wajib z-[90] & p-0 sm:p-5');
  assert(popup2Html.includes('h-[52px] sm:h-auto') && popup2Html.includes('h-[calc(100dvh-52px)] sm:h-auto'), 'PDF Preview Modal wajib header 52px & iframe h-[calc(100dvh-52px)] di mobile');
  assert(popup2Html.includes('aria-label="Download PDF PO"') && popup2Html.includes('aria-label="Tutup Preview PDF PO"'), 'Tombol aksi PDF Preview Modal wajib ber-aria-label');
});

await test('public/styles.css memuat aturan @media (max-width: 639.98px) untuk Popup 1 & Popup 2 serta scroll-margin-bottom', () => {
  assert(stylesCss.includes('#scheduleInputModal #inputScheduleUser'), 'styles.css wajib menata #inputScheduleUser chip 1 baris');
  assert(stylesCss.includes('#formInputScheduleInbound input:not([type="hidden"]):not(#inputScheduleUser)'), 'styles.css wajib menata input/select Popup 1');
  assert(stylesCss.includes('#formInputScheduleInbound textarea') && stylesCss.includes('min-height: 44px !important;'), 'styles.css wajib menata textarea Popup 1 dengan min-height 44px agar 2 baris placeholder tidak terpotong');
  assert(stylesCss.includes('#formCreatePoModal input:not([type="hidden"]):not([type="file"]):not([readonly])'), 'styles.css wajib menata input/select Popup 2');
  assert(stylesCss.includes('#formCreatePoModal input[readonly]'), 'styles.css wajib menata readonly preview Popup 2');
  assert(stylesCss.includes('#formCreatePoModal #createPoManualExpDateInput') && stylesCss.includes('::-webkit-calendar-picker-indicator'), 'styles.css wajib merapikan padding & ikon kalender #createPoManualExpDateInput di mobile');
  assert(stylesCss.includes('font-size: 13px !important;'), 'Input editable modal mobile wajib >= 13px');
  assert(stylesCss.includes('scroll-margin-bottom: 14rem;'), 'Input modal mobile wajib memiliki scroll-margin-bottom untuk keyboard lunak');
});

await test('Seluruh handler & ekspor window Popup 1 & Popup 2 utuh di public/schedule-inbound.js', () => {
  const requiredWindowExports = [
    'openScheduleInputModal', 'closeScheduleInputModal', 'resetScheduleInboundForm', 'handleScheduleInboundSubmit',
    'handleScheduleInputDateChange', 'handleScheduleAsnInInputKeydown', 'addScheduleAsnInTag', 'removeScheduleAsnInTag',
    'renderScheduleAsnInTags', 'handleScheduleNomorPoInputKeydown', 'addScheduleNomorPoTag', 'removeScheduleNomorPoTag',
    'renderScheduleNomorPoTags', 'downloadCreatePoTemplateExcel', 'openCreatePoFromScheduleFormModal',
    'switchScheduleInputNumberTab', 'autoGrowScheduleKeterangan',
    'openCreatePoModal', 'closeCreatePoModal', 'openCreatePoFromSchedule', 'handleCreatePoScheduleSelect',
    'renderCreatePoQuickNomorTags', 'selectCreatePoQuickNomor', 'switchCreatePoInputMode', 'handleCreatePoExcelUpload', 'handleCreatePoManualSkuInput',
    'selectCreatePoManualSkuSuggestion', 'addCreatePoManualItemRow', 'updateCreatePoDraftItemQty',
    'removeCreatePoDraftItemRow', 'clearCreatePoDraftItems', 'renderCreatePoDraftItemsTable',
    'handleSaveCreatePoSubmit', 'openCreatePoSkuRejectModal', 'closeCreatePoSkuRejectModal',
    'openMasterSkuFromRejectModal', 'previewCreatePoPdf', 'closeCreatePoPdfPreviewModal', 'downloadCreatePoPdf',
    'toggleCreatePoInfoSectionMobile', 'syncCreatePoInfoCollapseState', 'expandCreatePoInfoSection',
    'updateCreatePoInfoSummaryMobile'
  ];
  for (const fn of requiredWindowExports) {
    assert(scheduleJs.includes(`window.${fn}`), `window.${fn} wajib diekspor di public/schedule-inbound.js`);
  }
  assert(scheduleJs.includes('handleCreatePoManualSkuInput(kodeSku, true)'), 'selectCreatePoManualSkuSuggestion wajib memanggil handleCreatePoManualSkuInput(kodeSku, true)');
});

// ============================================================================
// 2. SIMULASI RUNTIME NODE VM SANDBOX (POPUP 1, POPUP 2, & ESCAPE KEY HANDLER)
// ============================================================================
function createModalSandbox(isMobile) {
  const elements = {};
  const lsStore = new Map();
  const windowListeners = {};
  const alerts = [];

  const makeClassList = (initial = []) => {
    const classSet = new Set(initial);
    return {
      add: (...c) => c.forEach(x => x && classSet.add(x)),
      remove: (...c) => c.forEach(x => classSet.delete(x)),
      toggle: (c, force) => {
        const want = force === undefined ? !classSet.has(c) : !!force;
        if (want) classSet.add(c); else classSet.delete(c);
        return want;
      },
      contains: (c) => classSet.has(c),
      toString: () => Array.from(classSet).join(' ')
    };
  };

  const makeEl = (id, tagName = 'DIV', initialClasses = []) => {
    const attrs = {};
    const listeners = {};
    const iconChild = { className: '' };
    const scrollChild = { scrollTop: 99 };
    const cl = makeClassList(initialClasses);
    return {
      id,
      tagName,
      value: '',
      min: '',
      type: 'text',
      innerHTML: '',
      textContent: '',
      scrollHeight: 37,
      scrollTop: 0,
      focusedCount: 0,
      clickedCount: 0,
      style: {},
      classList: cl,
      set className(v) {
        const prev = cl.toString().split(/\s+/).filter(Boolean);
        cl.remove(...prev);
        cl.add(...String(v || '').split(/\s+/).filter(Boolean));
      },
      get className() {
        return cl.toString();
      },
      setAttribute: (k, v) => { attrs[k] = String(v); },
      getAttribute: (k) => (Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null),
      addEventListener: (ev, fn) => { listeners[ev] = listeners[ev] || []; listeners[ev].push(fn); },
      dispatchEvent: (evObj) => { (listeners[evObj.type] || []).forEach(fn => fn(evObj)); },
      focus() { this.focusedCount++; },
      click() { this.clickedCount++; },
      reset() {
        if (id === 'formInputScheduleInbound') {
          ['inputSchedulePtSupplier', 'inputScheduleNamaBrand', 'inputScheduleQtyPcs', 'inputScheduleKeterangan', 'inputScheduleAsnInText', 'inputScheduleNomorPoText']
            .forEach(k => { if (elements[k]) elements[k].value = ''; });
        }
      },
      querySelector: (sel) => {
        if (sel === 'i') return iconChild;
        if (sel === '.overflow-y-auto') return scrollChild;
        return null;
      },
      querySelectorAll: () => [],
      closest: () => null,
      _iconChild: iconChild,
      _scrollChild: scrollChild
    };
  };

  const modalIds = ['scheduleInputModal', 'createPoFormModal', 'createPoSkuRejectModal', 'createPoPdfPreviewModal', 'scheduleDetailModal'];
  const allIds = [
    ...modalIds,
    'formScheduleTitleText', 'formInputScheduleInbound', 'inputScheduleStatus', 'inputScheduleUserRole',
    'inputScheduleTanggalPoRelease', 'inputScheduleUser', 'inputScheduleTanggalKedatangan',
    'inputScheduleDateWarning', 'btnScheduleMobTabAsn', 'btnScheduleMobTabPo',
    'scheduleAsnInTabCount', 'scheduleNomorPoTabCount', 'scheduleAsnInCol', 'scheduleNomorPoCol',
    'scheduleAsnInCountBadge', 'inputScheduleAsnInText', 'scheduleAsnInTagsContainer',
    'scheduleNomorPoCountBadge', 'inputScheduleNomorPoText', 'scheduleNomorPoTagsContainer',
    'inputSchedulePtSupplier', 'inputScheduleNamaBrand', 'inputScheduleQtyPcs',
    'inputScheduleKeterangan', 'btnSubmitSchedule', 'btnSubmitScheduleText', 'btnCancelEditSchedule',
    'createPoFormModalTitle', 'formCreatePoModal', 'createPoHeaderInfoSection', 'btnToggleCreatePoInfo',
    'createPoInfoStatusChip', 'createPoInfoSummaryText', 'createPoInfoToggleChevron', 'createPoInfoFieldsWrap',
    'createPoScheduleSelect', 'createPoQuickNomorCandidatesWrap', 'createPoInputNomorPoAsn',
    'createPoInputTanggal', 'createPoInputNamaPtSupplier', 'createPoInputNamaBrand',
    'btnCreatePoModeBulk', 'btnCreatePoModeManual', 'createPoBulkModePanel', 'createPoExcelFileInput',
    'createPoUploadFileStatus', 'createPoManualModePanel', 'createPoManualSkuMatchBadge',
    'createPoManualSkuInput', 'createPoManualSkuDropdown', 'createPoManualSkuDescPreview',
    'createPoManualSkuVarianPreview', 'createPoManualQtyInput', 'createPoManualBasePriceInput',
    'createPoManualExpDateInput', 'createPoDraftTotalRowsBadge', 'createPoDraftTotalQtyBadge',
    'createPoDraftItemsMobileList', 'createPoDraftItemsTbody', 'createPoDraftFooterTotalQty',
    'createPoInputCatatan', 'createPoFooterMobileRowsBadge', 'createPoFooterMobileQtyBadge',
    'createPoSkuRejectCountBadge', 'createPoSkuRejectSourceTitle', 'createPoSkuRejectMobileList',
    'createPoSkuRejectTbody', 'btnCreatePoGoToMasterSku',
    'createPoPdfPreviewTitle', 'createPoPdfPreviewIframe'
  ];

  allIds.forEach(id => {
    const initCls = modalIds.includes(id) ? ['hidden'] : [];
    if (id === 'scheduleNomorPoCol' || id === 'createPoManualModePanel' || id === 'createPoUploadFileStatus' || id === 'createPoManualSkuDropdown' || id === 'createPoQuickNomorCandidatesWrap') {
      initCls.push('hidden');
    }
    elements[id] = makeEl(id, 'DIV', initCls);
  });

  const sandbox = {
    console, Date, Math, Array, Map, Set, JSON, Object, String, Number, Boolean, Promise, RegExp, Error,
    setTimeout: () => 0,
    clearTimeout: () => {},
    addEventListener: (ev, fn) => {
      windowListeners[ev] = windowListeners[ev] || [];
      windowListeners[ev].push(fn);
    },
    removeEventListener: () => {},
    innerWidth: isMobile ? 390 : 1280,
    innerHeight: isMobile ? 844 : 800,
    matchMedia: (query) => ({
      matches: (query.includes('639.98') || query.includes('640px')) ? !!isMobile : false,
      media: query,
      addEventListener: () => {}
    }),
    fetch: async () => ({ ok: true, status: 200, json: async () => ({}) }),
    fetchNoCache: async () => ({ ok: true, status: 200, json: async () => ({}) }),
    isMysqlMode: () => true,
    localStorage: {
      getItem: (k) => (lsStore.has(k) ? lsStore.get(k) : null),
      setItem: (k, v) => lsStore.set(k, String(v)),
      removeItem: (k) => lsStore.delete(k)
    },
    document: {
      documentElement: makeEl('html'),
      getElementById: (id) => elements[id] || null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    navigator: { userAgent: 'node-test' },
    alert: (m) => { alerts.push(String(m)); },
    confirm: () => true,
    URL: { createObjectURL: () => 'blob:mock-pdf', revokeObjectURL: () => {} },
    currentUser: { username: 'admin.ops', fullName: 'Admin Ops', role: 'Superuser' },
    allRecords: [],
    scheduleInboundRecords: [],
    createPoRecords: [],
    masterSkuRecords: [
      { kodeSku: '72409052122', skuDeskripsi: 'Skintific 5X Ceramide Barrier Gel 30g', skuVarian: '30g', namaBrand: 'SKINTIFIC' },
      { kodeSku: '72409052108', skuDeskripsi: 'Skintific 5X Ceramide Soothing Toner 80ml', skuVarian: '80ml', namaBrand: 'SKINTIFIC' }
    ],
    getTodayDateStr: () => '2026-11-19',
    getEarliestAllowedScheduleDate: () => '2026-11-20',
    getNextValidScheduleDate: (d) => d,
    handleScheduleInputDateChange: () => {},
    canCurrentUserViewCreatePo: () => true,
    canCurrentUserBulkUploadPo: () => true,
    canCurrentUserCreatePoManual: () => true,
    canCurrentUserEditDeletePo: () => true,
    canCurrentUserManageMasterSku: () => true,
    loadMasterSkuFromDB8: async () => [],
    saveSingleCreatePoToDB12: async () => {},
    renderCreatePoSection: () => {},
    updateCreatePoBadge: () => {},
    showCustomToast: () => {}
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.getEl = (id) => elements[id] || null;
  vm.createContext(sandbox);
  vm.runInContext(coreJs, sandbox);
  sandbox.getTodayDateStr = () => '2026-11-19';
  vm.runInContext(`
    currentUser = { username: 'admin.ops', fullName: 'Admin Ops', role: 'Superuser' };
    masterSkuRecords = [
      { kodeSku: '72409052122', skuDeskripsi: 'Skintific 5X Ceramide Barrier Gel 30g', skuVarian: '30g', namaBrand: 'SKINTIFIC' },
      { kodeSku: '72409052108', skuDeskripsi: 'Skintific 5X Ceramide Soothing Toner 80ml', skuVarian: '80ml', namaBrand: 'SKINTIFIC' }
    ];
    window.masterSkuRecords = masterSkuRecords;
  `, sandbox);
  vm.runInContext(scheduleJs, sandbox);
  return { sandbox, elements, alerts, windowListeners };
}

await test('Runtime VM Popup 1: openScheduleInputModal(), switchScheduleInputNumberTab("ASN"|"PO"), tag ASN/PO, autoGrow & reset', () => {
  const { sandbox, elements } = createModalSandbox(true);

  sandbox.openScheduleInputModal();
  assert(!elements.scheduleInputModal.classList.contains('hidden') && elements.scheduleInputModal.classList.contains('flex'), 'openScheduleInputModal membuka modal flex');
  assert.strictEqual(elements.inputScheduleUser.value, 'ADMIN OPS', 'Akun user terisi otomatis');
  const expectedEarliest = typeof sandbox.getEarliestAllowedScheduleDate === 'function' ? sandbox.getEarliestAllowedScheduleDate() : '2026-11-20';
  assert.strictEqual(elements.inputScheduleTanggalKedatangan.value, expectedEarliest, 'Tanggal terisi earliest allowed');
  assert.strictEqual(elements.scheduleInputModal._scrollChild.scrollTop, 0, 'Body modal di-scroll ke paling atas saat dibuka');
  assert.strictEqual(elements.btnScheduleMobTabAsn.getAttribute('aria-selected'), 'true', 'Tab default adalah ASN');
  assert(!elements.scheduleAsnInCol.classList.contains('hidden') && elements.scheduleNomorPoCol.classList.contains('hidden'), 'Kolom ASN tampil & PO hidden di mobile saat tab ASN');

  elements.inputScheduleAsnInText.value = 'IN2611001, IN2611002';
  sandbox.addScheduleAsnInTag();
  assert.strictEqual(elements.inputScheduleAsnInText.value, '', 'Input ASN dikosongkan pasca tambah');
  assert.strictEqual(elements.scheduleAsnInCountBadge.textContent, '2 No. IN', 'Badge desktop ASN terupdate 2 No. IN');
  assert.strictEqual(elements.scheduleAsnInTabCount.textContent, '2', 'Tab count mobile ASN terupdate 2');
  assert(elements.scheduleAsnInTagsContainer.innerHTML.includes('IN2611001') && elements.scheduleAsnInTagsContainer.innerHTML.includes('aria-label="Hapus No. IN IN2611001"'), 'Tag ASN dirender dengan aria-label hapus');

  sandbox.switchScheduleInputNumberTab('PO');
  assert.strictEqual(elements.btnScheduleMobTabPo.getAttribute('aria-selected'), 'true', 'Tab PO menjadi aktif');
  assert.strictEqual(elements.btnScheduleMobTabAsn.getAttribute('aria-selected'), 'false', 'Tab ASN menjadi non-aktif');
  assert(elements.scheduleAsnInCol.classList.contains('hidden') && elements.scheduleAsnInCol.classList.contains('sm:block'), 'Kolom ASN tersembunyi di mobile & tetap sm:block di desktop');
  assert(!elements.scheduleNomorPoCol.classList.contains('hidden') && elements.scheduleNomorPoCol.classList.contains('block'), 'Kolom PO tampil saat tab PO aktif');

  elements.inputScheduleNomorPoText.value = 'PO-901\nPO-902';
  sandbox.addScheduleNomorPoTag();
  assert.strictEqual(elements.scheduleNomorPoCountBadge.textContent, '2 No. PO', 'Badge desktop PO terupdate 2 No. PO');
  assert.strictEqual(elements.scheduleNomorPoTabCount.textContent, '2', 'Tab count mobile PO terupdate 2');
  assert(elements.scheduleNomorPoTagsContainer.innerHTML.includes('PO-902') && elements.scheduleNomorPoTagsContainer.innerHTML.includes('aria-label="Hapus No. PO PO-902"'), 'Tag PO dirender dengan aria-label hapus');

  elements.inputScheduleKeterangan.value = 'Armada CDD Box datang pagi';
  elements.inputScheduleKeterangan.scrollHeight = 72;
  sandbox.autoGrowScheduleKeterangan(elements.inputScheduleKeterangan);
  assert.strictEqual(elements.inputScheduleKeterangan.style.height, '72px', 'Auto-grow menyesuaikan tinggi ke scrollHeight 72px');
  assert.strictEqual(elements.inputScheduleKeterangan.style.overflowY, 'hidden', 'overflowY hidden jika <= maxHeight 96px');

  elements.inputScheduleKeterangan.scrollHeight = 150;
  sandbox.autoGrowScheduleKeterangan(elements.inputScheduleKeterangan);
  assert.strictEqual(elements.inputScheduleKeterangan.style.height, '96px', 'Auto-grow membatasi tinggi maksimal 96px');
  assert.strictEqual(elements.inputScheduleKeterangan.style.overflowY, 'auto', 'overflowY menjadi auto jika > maxHeight 96px');

  sandbox.resetScheduleInboundForm();
  assert.strictEqual(elements.scheduleAsnInCountBadge.textContent, '0 No. IN', 'Reset mengosongkan daftar ASN');
  assert.strictEqual(elements.scheduleAsnInTabCount.textContent, '0', 'Reset mengosongkan tab count ASN');
  assert.strictEqual(elements.scheduleNomorPoCountBadge.textContent, '0 No. PO', 'Reset mengosongkan daftar PO');
  assert.strictEqual(elements.scheduleNomorPoTabCount.textContent, '0', 'Reset mengosongkan tab count PO');
  assert.strictEqual(elements.btnScheduleMobTabAsn.getAttribute('aria-selected'), 'true', 'Reset mengembalikan tab aktif ke ASN');
  assert.strictEqual(elements.inputScheduleKeterangan.style.height, '', 'Reset mengosongkan inline height textarea');
});

await test('Runtime VM Popup 2: openCreatePoModal() (empty stay open vs 4-field auto-collapse mobile, desktop utuh) & toggleCreatePoInfoSectionMobile()', () => {
  const mob = createModalSandbox(true);
  mob.sandbox.openCreatePoModal();
  assert(!mob.elements.createPoFormModal.classList.contains('hidden'), 'Modal Create PO terbuka');
  assert(!mob.elements.createPoInfoFieldsWrap.classList.contains('hidden'), 'Saat 4 field belum lengkap (hanya tanggal default), Info PO WAJIB tetap terbuka di mobile');
  assert.strictEqual(mob.elements.btnToggleCreatePoInfo.getAttribute('aria-expanded'), 'true', 'aria-expanded bernilai true');
  assert.strictEqual(mob.elements.createPoInfoStatusChip.textContent, 'Wajib', 'Chip status bernilai Wajib');

  mob.sandbox.openCreatePoModal({
    nomorPoAsn: 'IN-777',
    tanggalKedatangan: '2026-11-20',
    namaPtSupplier: 'PT PARAMA GLOBAL',
    namaBrand: ''
  });
  assert(!mob.elements.createPoInfoFieldsWrap.classList.contains('hidden'), 'Jika 1 dari 4 field masih kosong, Info PO tidak boleh auto-collapse');

  mob.sandbox.openCreatePoModal({
    nomorPoAsn: 'IN-888',
    tanggalKedatangan: '2026-11-20',
    namaPtSupplier: 'PT PARAMA GLOBAL',
    namaBrand: 'SKINTIFIC',
    listNomorIn: ['IN-888'],
    listNomorPo: ['PO-888']
  });
  assert(mob.elements.createPoInfoFieldsWrap.classList.contains('hidden'), 'Saat semua 4 field terisi di mobile, Info PO otomatis ter-collapse');
  assert(mob.elements.createPoInfoFieldsWrap.classList.contains('sm:block'), 'Class sm:block tetap dipertahankan untuk desktop');
  assert.strictEqual(mob.elements.btnToggleCreatePoInfo.getAttribute('aria-expanded'), 'false', 'aria-expanded berubah false saat auto-collapse');
  assert.strictEqual(mob.elements.createPoInfoStatusChip.textContent, 'Lengkap', 'Chip status berubah Lengkap');
  assert(mob.elements.createPoInfoSummaryText.textContent.includes('IN-888') && mob.elements.createPoInfoSummaryText.textContent.includes('SKINTIFIC'), 'Summary bar memuat info ringkas PO');

  mob.sandbox.toggleCreatePoInfoSectionMobile();
  assert(!mob.elements.createPoInfoFieldsWrap.classList.contains('hidden'), 'Toggle membuka kembali Info PO');
  assert.strictEqual(mob.elements.btnToggleCreatePoInfo.getAttribute('aria-expanded'), 'true');
  assert(mob.elements.createPoInfoToggleChevron.className.includes('fa-chevron-up'));

  mob.sandbox.toggleCreatePoInfoSectionMobile();
  assert(mob.elements.createPoInfoFieldsWrap.classList.contains('hidden'), 'Toggle ke-2 menutup kembali Info PO');
  assert.strictEqual(mob.elements.btnToggleCreatePoInfo.getAttribute('aria-expanded'), 'false');
  assert(mob.elements.createPoInfoToggleChevron.className.includes('fa-chevron-down'));

  mob.elements.createPoInputNomorPoAsn.value = '';
  mob.sandbox.handleSaveCreatePoSubmit({ preventDefault: () => {} });
  assert(!mob.elements.createPoInfoFieldsWrap.classList.contains('hidden'), 'Validasi submit gagal pada field header wajib auto-expand Info PO');
  assert.strictEqual(mob.elements.createPoInputNomorPoAsn.focusedCount, 1, 'Field kosong langsung mendapat fokus');

  const desk = createModalSandbox(false);
  desk.sandbox.openCreatePoModal({
    nomorPoAsn: 'IN-999',
    tanggalKedatangan: '2026-11-20',
    namaPtSupplier: 'PT PARAMA GLOBAL',
    namaBrand: 'SKINTIFIC'
  });
  assert(!desk.elements.createPoInfoFieldsWrap.classList.contains('hidden'), 'Di desktop >= 640px Info PO tidak pernah auto-collapse');
});

await test('Runtime VM Popup 2: switchCreatePoInputMode, handleCreatePoManualSkuInput, renderCreatePoDraftItemsTable, renderCreatePoQuickNomorTags, Reject Modal & Bulk Chip', async () => {
  const { sandbox, elements } = createModalSandbox(true);
  sandbox.openCreatePoModal();

  sandbox.renderCreatePoQuickNomorTags({
    listNomorIn: ['IN261119001'],
    listNomorPo: ['PO-2026-119', 'PO-2026-120']
  });
  assert(!elements.createPoQuickNomorCandidatesWrap.classList.contains('hidden'), 'Quick nomor candidates tampil');
  assert(elements.createPoQuickNomorCandidatesWrap.innerHTML.includes('IN261119001') && elements.createPoQuickNomorCandidatesWrap.innerHTML.includes('PO-2026-120'), 'Pills quick nomor memuat ASN & PO');
  assert(elements.createPoQuickNomorCandidatesWrap.innerHTML.includes('min-h-[36px]'), 'Pills quick nomor memakai min-h-[36px]');

  sandbox.selectCreatePoQuickNomor('PO-2026-119');
  assert.strictEqual(elements.createPoInputNomorPoAsn.value, 'PO-2026-119', 'selectCreatePoQuickNomor mengisi #createPoInputNomorPoAsn');

  sandbox.switchCreatePoInputMode('MANUAL');
  assert(elements.createPoBulkModePanel.classList.contains('hidden') && !elements.createPoManualModePanel.classList.contains('hidden'), 'Mode MANUAL membuka panel Manual & menyembunyikan Bulk');
  assert.strictEqual(elements.btnCreatePoModeManual.getAttribute('aria-selected'), 'true');
  assert(elements.btnCreatePoModeManual.className.includes('min-h-[38px]') && !elements.btnCreatePoModeManual.className.includes('min-w-[300px]'), 'Tombol mode tetap compact di mobile tanpa min-w-[300px]');

  sandbox.handleCreatePoManualSkuInput('72409052');
  assert(!elements.createPoManualSkuDropdown.classList.contains('hidden'), 'Dropdown suggestion SKU terbuka saat mengetik prefix');
  assert(elements.createPoManualSkuDropdown.innerHTML.includes('72409052122') && elements.createPoManualSkuDropdown.innerHTML.includes('min-h-[44px]'), 'Dropdown memuat item SKU Master SKU dengan min-h-[44px]');
  assert(
    elements.createPoManualSkuMatchBadge.innerHTML.includes('Belum') &&
    (elements.createPoManualSkuMatchBadge.innerHTML.includes('Master SKU') || elements.createPoManualSkuMatchBadge.innerHTML.includes('DB 8')),
    'Badge menunjukkan belum terdaftar sebelum cocok persis'
  );

  sandbox.selectCreatePoManualSkuSuggestion('72409052122');
  assert.strictEqual(elements.createPoManualSkuInput.value, '72409052122', 'Memilih suggestion mengisi #createPoManualSkuInput');
  assert(elements.createPoManualSkuDropdown.classList.contains('hidden'), 'Memilih suggestion tetap menutup #createPoManualSkuDropdown (suppressDropdown = true)');
  assert.strictEqual(elements.createPoManualSkuDescPreview.value, 'Skintific 5X Ceramide Barrier Gel 30g', 'Preview deskripsi terisi otomatis dari Master SKU');
  assert.strictEqual(elements.createPoManualSkuVarianPreview.value, '30g', 'Preview varian terisi otomatis');
  assert(
    elements.createPoManualSkuMatchBadge.innerHTML.includes('Terdaftar'),
    'Badge berubah hijau Terdaftar saat SKU valid'
  );
  assert.strictEqual(elements.createPoManualQtyInput.focusedCount, 1, 'Memilih suggestion memfokuskan input Qty');

  elements.createPoManualQtyInput.value = '150';
  elements.createPoManualBasePriceInput.value = '45000';
  elements.createPoManualExpDateInput.value = '2027-12-31';
  sandbox.addCreatePoManualItemRow();
  assert(elements.createPoManualSkuDropdown.classList.contains('hidden'), 'addCreatePoManualItemRow menutup dropdown SKU pasca tambah baris');

  sandbox.selectCreatePoManualSkuSuggestion('72409052108');
  elements.createPoManualQtyInput.value = '200';
  sandbox.addCreatePoManualItemRow();

  assert.strictEqual(elements.createPoDraftTotalRowsBadge.textContent, '2 Baris SKU');
  assert.strictEqual(elements.createPoDraftTotalQtyBadge.textContent, 'Total Qty: 350');
  assert.strictEqual(elements.createPoDraftFooterTotalQty.textContent, '350');
  assert.strictEqual(elements.createPoFooterMobileRowsBadge.textContent, '2 SKU', 'Badge footer mobile rows sinkron');
  assert.strictEqual(elements.createPoFooterMobileQtyBadge.textContent, '350 Pcs', 'Badge footer mobile qty sinkron');

  const mobCards = elements.createPoDraftItemsMobileList.innerHTML;
  const deskRows = elements.createPoDraftItemsTbody.innerHTML;
  assert(mobCards.includes('72409052122') && mobCards.includes('line-clamp-2') && mobCards.includes('w-9 h-9') && mobCards.includes('aria-label="Hapus SKU 72409052122 baris 1"'), 'Mobile card list merender SKU, line-clamp-2, dan tombol hapus w-9 h-9 ber-aria-label');
  assert(mobCards.includes('min-h-[36px]') && mobCards.includes('text-[13px]'), 'Input Qty inline mobile card berukuran >= 36px & 13px');
  assert(deskRows.includes('<tr') && deskRows.includes('72409052108'), 'Tabel desktop tetap merender <tr> utuh');

  sandbox.openCreatePoSkuRejectModal([
    { rowNumber: 2, skuProduk: 'UNKNOWN-SKU-88', reason: 'SKU Produk belum terdaftar di Master SKU' }
  ], 'Bulk Upload: sample.xlsx');
  assert(!elements.createPoSkuRejectModal.classList.contains('hidden') && elements.createPoSkuRejectModal.classList.contains('flex'), 'Reject Modal terbuka');
  assert.strictEqual(elements.createPoSkuRejectCountBadge.textContent, '1 SKU Ditolak');
  assert(elements.createPoSkuRejectMobileList.innerHTML.includes('Baris #2') && elements.createPoSkuRejectMobileList.innerHTML.includes('UNKNOWN-SKU-88'), '#createPoSkuRejectMobileList merender compact card');
  assert(elements.createPoSkuRejectTbody.innerHTML.includes('<tr') && elements.createPoSkuRejectTbody.innerHTML.includes('UNKNOWN-SKU-88'), '#createPoSkuRejectTbody merender baris tabel desktop');
  sandbox.closeCreatePoSkuRejectModal();
  assert(elements.createPoSkuRejectModal.classList.contains('hidden'), 'closeCreatePoSkuRejectModal menutup modal');

  sandbox.switchCreatePoInputMode('BULK');
  sandbox.XLSX = {
    read: () => ({ SheetNames: ['IMPORT'], Sheets: { IMPORT: {} } }),
    utils: {
      sheet_to_json: () => ([
        { 'SKU Produk': '72409052122', 'Qty': 100 },
        { 'SKU Produk': '72409052108', 'Qty': 50 }
      ])
    }
  };
  await sandbox.handleCreatePoExcelUpload({
    target: {
      files: [{ name: 'PO_Test.xlsx', arrayBuffer: async () => new ArrayBuffer(8) }],
      value: 'PO_Test.xlsx'
    }
  });
  const uploadHtml = elements.createPoUploadFileStatus.innerHTML;
  assert(!elements.createPoUploadFileStatus.classList.contains('hidden'), 'Chip status file upload tampil');
  assert(uploadHtml.includes('PO_Test.xlsx') && uploadHtml.includes('aria-label="Ganti file Excel"') && uploadHtml.includes('aria-label="Hapus file Excel dan kosongkan daftar"'), 'Chip upload memuat nama file, tombol [Ganti] & [Hapus] ber-aria-label');
  assert.strictEqual(elements.createPoFooterMobileQtyBadge.textContent, '150 Pcs', 'Footer badge terupdate setelah bulk upload');

  sandbox.updateCreatePoDraftItemQty(0, 180);
  assert.strictEqual(elements.createPoFooterMobileQtyBadge.textContent, '230 Pcs', 'updateCreatePoDraftItemQty memperbarui badge footer mobile ke 230 Pcs');
  sandbox.removeCreatePoDraftItemRow(1);
  assert.strictEqual(elements.createPoFooterMobileRowsBadge.textContent, '1 SKU', 'removeCreatePoDraftItemRow memperbarui badge footer mobile ke 1 SKU');
  assert.strictEqual(elements.createPoFooterMobileQtyBadge.textContent, '180 Pcs', 'removeCreatePoDraftItemRow memperbarui total qty ke 180 Pcs');
});

await test('Runtime VM Integrasi Popup 1 -> Popup 2: openCreatePoFromScheduleFormModal("input") prefill 4 field & auto-collapse Info PO di mobile', () => {
  const { sandbox, elements } = createModalSandbox(true);
  sandbox.openScheduleInputModal();
  elements.inputScheduleAsnInText.value = 'IN-261119-01';
  sandbox.addScheduleAsnInTag();
  elements.inputScheduleNomorPoText.value = 'PO-261119-99';
  sandbox.addScheduleNomorPoTag();
  elements.inputSchedulePtSupplier.value = 'PT PARAMA GLOBAL INSPIRA';
  elements.inputScheduleNamaBrand.value = 'SKINTIFIC';
  elements.inputScheduleTanggalKedatangan.value = '2026-11-21';

  sandbox.openCreatePoFromScheduleFormModal('input');
  assert(!elements.createPoFormModal.classList.contains('hidden'), 'openCreatePoFromScheduleFormModal membuka #createPoFormModal');
  assert.strictEqual(elements.createPoInputNomorPoAsn.value, 'IN-261119-01', 'No. PO / ASN terisi dari tag Popup 1');
  assert.strictEqual(elements.createPoInputNamaPtSupplier.value, 'PT PARAMA GLOBAL INSPIRA', 'Nama Supplier terisi dari Popup 1');
  assert.strictEqual(elements.createPoInputNamaBrand.value, 'SKINTIFIC', 'Nama Brand terisi dari Popup 1');
  assert.strictEqual(elements.createPoInputTanggal.value, '2026-11-21', 'Tanggal terisi dari Popup 1');
  assert(elements.createPoInfoFieldsWrap.classList.contains('hidden'), 'Info PO otomatis ter-collapse di mobile karena 4 field lengkap dari Popup 1');
  assert(!elements.createPoQuickNomorCandidatesWrap.classList.contains('hidden') && elements.createPoQuickNomorCandidatesWrap.innerHTML.includes('PO-261119-99'), 'Quick nomor pills memuat tag ASN & PO dari Popup 1');
});

await test('Runtime VM Escape Key (core.js): menutup berurutan createPoSkuRejectModal -> createPoPdfPreviewModal -> createPoFormModal -> scheduleInputModal', () => {
  const { sandbox, elements, windowListeners } = createModalSandbox(true);
  assert(Array.isArray(windowListeners.keydown) && windowListeners.keydown.length > 0, 'Listener keydown Escape terdaftar dari core.js');

  ['scheduleInputModal', 'createPoFormModal', 'createPoPdfPreviewModal', 'createPoSkuRejectModal'].forEach(id => {
    elements[id].classList.remove('hidden');
    elements[id].classList.add('flex');
  });

  const pressEscape = () => windowListeners.keydown.forEach(fn => fn({ key: 'Escape' }));

  pressEscape();
  assert(elements.createPoSkuRejectModal.classList.contains('hidden'), 'Escape #1 menutup createPoSkuRejectModal');
  assert(!elements.createPoPdfPreviewModal.classList.contains('hidden'), 'Escape #1 tidak menutup modal di bawahnya');

  pressEscape();
  assert(elements.createPoPdfPreviewModal.classList.contains('hidden'), 'Escape #2 menutup createPoPdfPreviewModal');
  assert(!elements.createPoFormModal.classList.contains('hidden'), 'Escape #2 tidak menutup createPoFormModal');

  pressEscape();
  assert(elements.createPoFormModal.classList.contains('hidden'), 'Escape #3 menutup createPoFormModal');
  assert(!elements.scheduleInputModal.classList.contains('hidden'), 'Escape #3 tidak menutup scheduleInputModal');

  pressEscape();
  assert(elements.scheduleInputModal.classList.contains('hidden'), 'Escape #4 menutup scheduleInputModal');
});

// ============================================================================
// 3. TUGAS 1: MODAL DETAIL JADWAL INBOUND (#scheduleDetailModal) — STATIC & VM
// ============================================================================
await test('Tugas 1 (#scheduleDetailModal): bottom-sheet classes, Oxygen gradient header, tombol Exit X w-9 h-9 fa-xmark, Baris 1 grid-cols-3, Baris 2 grid-cols-2, & seluruh 25 ID unik', () => {
  const detailHtml = getModalSlice(indexHtml, 'id="scheduleDetailModal"', 'MODAL EDIT POP-UP SCHEDULE INBOUND');
  const modalTag = getTagAttributes(detailHtml, 'scheduleDetailModal');
  const modalCls = getClassList(modalTag);

  assert(modalCls.includes('items-end') && modalCls.includes('sm:items-center'), '#scheduleDetailModal backdrop wajib items-end sm:items-center');
  assert(modalCls.includes('p-0') && modalCls.includes('sm:p-5'), '#scheduleDetailModal backdrop wajib p-0 sm:p-5');
  assert(
    detailHtml.includes('rounded-t-2xl rounded-b-none sm:rounded-2xl') &&
    detailHtml.includes('max-h-[92dvh] sm:max-h-[90vh] flex flex-col overflow-hidden'),
    'Dialog card wajib rounded-t-2xl rounded-b-none sm:rounded-2xl max-h-[92dvh] sm:max-h-[90vh] flex flex-col overflow-hidden'
  );
  assert(detailHtml.includes('from-[#1d236e] via-[#1a3285] to-[#0077d8]'), 'Header wajib memiliki Oxygen gradient from-[#1d236e] via-[#1a3285] to-[#0077d8]');
  assert(
    detailHtml.includes('onclick="closeScheduleDetailModal()"') &&
    detailHtml.includes('aria-label="Tutup Detail Jadwal Inbound"') &&
    detailHtml.includes('w-9 h-9 sm:w-8 sm:h-8') &&
    detailHtml.includes('fa-xmark'),
    'Tombol Exit closeScheduleDetailModal() wajib w-9 h-9, fa-xmark, dan aria-label="Tutup Detail Jadwal Inbound"'
  );

  assert(detailHtml.includes('grid grid-cols-3 gap-1.5 sm:gap-3'), 'Baris 1 wajib menggunakan grid-cols-3 pada mobile');
  assert(detailHtml.includes('id="schedModalTanggalKedatangan"') && detailHtml.includes('id="schedModalTanggalPoRelease"') && detailHtml.includes('id="schedModalNamaBrand"') && detailHtml.includes('id="schedModalQtyPcs"'), 'Baris 1 memuat Tanggal Kedatangan, PO Release, Nama Brand, dan Estimasi Qty');
  assert(detailHtml.includes('grid grid-cols-2 gap-2 sm:gap-3'), 'Baris 2 wajib menggunakan grid-cols-2 pada mobile');
  assert(detailHtml.includes('id="schedModalNomorIn"') && detailHtml.includes('id="schedModalNomorPo"'), 'Baris 2 memuat Nomor ASN/IN & Nomor PO');
  assert(detailHtml.includes('pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:pb-3'), 'Sticky footer wajib memiliki safe-area-inset-bottom');

  const required25Ids = [
    'scheduleDetailModal', 'schedModalPtSupplier', 'schedModalTanggalKedatangan', 'schedModalTanggalPoRelease',
    'schedModalNamaBrand', 'schedModalQtyPcs', 'schedModalNomorInCount', 'schedModalNomorIn',
    'schedModalNomorPoCount', 'schedModalNomorPo', 'schedModalKeterangan', 'schedModalStatusBadge',
    'schedModalStatusText', 'schedModalWarehouse', 'schedModalCreatedBy', 'schedModalRescheduleLockNotice',
    'schedModalConnectionContainer', 'schedModalReschedulePanel', 'inputScheduleRescheduleNewDate',
    'schedModalRescheduleDateWarning', 'btnConfirmReschedule', 'btnSchedModalCreatePo',
    'btnSchedModalEdit', 'btnSchedModalReschedule', 'btnSchedModalDelete'
  ];
  assert.strictEqual(required25Ids.length, 25, 'Daftar ID wajib #scheduleDetailModal berjumlah 25 ID');
  for (const id of required25Ids) {
    const matches = detailHtml.match(new RegExp(`\\bid="${id}"`, 'g')) || [];
    assert.strictEqual(matches.length, 1, `ID "${id}" harus ada tepat 1 kali di #scheduleDetailModal`);
  }
});

await test('Tugas 1 Runtime VM: openScheduleDetailModal(), renderSchedModalConnectionCard(), & closeScheduleDetailModal() berjalan bersih tanpa error', () => {
  const { sandbox, elements } = createModalSandbox(true);

  const detailIds = [
    'scheduleDetailModal', 'schedModalPtSupplier', 'schedModalTanggalKedatangan', 'schedModalTanggalPoRelease',
    'schedModalNamaBrand', 'schedModalQtyPcs', 'schedModalNomorInCount', 'schedModalNomorIn',
    'schedModalNomorPoCount', 'schedModalNomorPo', 'schedModalKeterangan', 'schedModalStatusBadge',
    'schedModalStatusText', 'schedModalWarehouse', 'schedModalCreatedBy', 'schedModalRescheduleLockNotice',
    'schedModalConnectionContainer', 'schedModalReschedulePanel', 'inputScheduleRescheduleNewDate',
    'schedModalRescheduleDateWarning', 'btnConfirmReschedule', 'btnSchedModalCreatePo',
    'btnSchedModalEdit', 'btnSchedModalReschedule', 'btnSchedModalDelete'
  ];
  detailIds.forEach(id => {
    if (!elements[id]) {
      elements[id] = {
        id,
        value: '',
        min: '',
        innerHTML: '',
        textContent: '',
        style: {},
        className: id === 'scheduleDetailModal' || id === 'schedModalRescheduleLockNotice' || id === 'schedModalReschedulePanel' ? 'hidden' : '',
        classList: {
          _set: new Set(id === 'scheduleDetailModal' || id === 'schedModalRescheduleLockNotice' || id === 'schedModalReschedulePanel' ? ['hidden'] : []),
          add(...c) { c.forEach(x => this._set.add(x)); },
          remove(...c) { c.forEach(x => this._set.delete(x)); },
          contains(c) { return this._set.has(c); },
          toggle(c, f) {
            const w = f === undefined ? !this._set.has(c) : !!f;
            if (w) this._set.add(c); else this._set.delete(c);
            return w;
          }
        }
      };
    }
  });

  sandbox.formatIndonesianDateDisplay = (ymd) => ymd || '-';
  vm.runInContext(`
    scheduleInboundRecords = [{
      id: 'SCH-TEST-01',
      tanggalKedatangan: '2026-11-20',
      tanggalPoRelease: '2026-11-18',
      namaPtSupplier: 'PT PARAMA GLOBAL INSPIRA',
      namaBrand: 'SKINTIFIC',
      listNomorIn: ['IN261120001', 'IN261120002'],
      listNomorPo: ['PO-2026-881'],
      qtyPcs: 450,
      keterangan: 'Pengiriman pagi dock 2',
      status: 'Belum Datang',
      warehouse: 'WH BEKASI',
      createdBy: 'Admin Schedule',
      createdByRole: 'Admin Inbound'
    }];
    allRecords = [{
      id: 'INB-201',
      tanggal: '2026-11-20',
      noAntrian: '005',
      noPolisi: 'B 9123 KXS',
      namaDriver: 'SLAMET',
      namaSupplier: 'PT LAIN LOGISTIK',
      waktuMasuk: '2026-11-20 08:15:00',
      status: 'Masuk'
    }];
    window.allRecords = allRecords;
  `, sandbox);

  sandbox.openScheduleDetailModal('SCH-TEST-01');
  assert(!elements.scheduleDetailModal.classList.contains('hidden') && elements.scheduleDetailModal.classList.contains('flex'), 'openScheduleDetailModal membuka modal');
  assert.strictEqual(elements.schedModalPtSupplier.textContent, 'PT PARAMA GLOBAL INSPIRA');
  assert.strictEqual(elements.schedModalNamaBrand.textContent, 'SKINTIFIC');
  assert(elements.schedModalQtyPcs.textContent.includes('450'), 'Qty Pcs terisi 450');
  assert(elements.schedModalNomorIn.innerHTML.includes('IN261120001') && elements.schedModalNomorIn.innerHTML.includes('IN261120002'), 'Multi Nomor IN ter-render');
  assert.strictEqual(elements.schedModalNomorInCount.textContent, '2 No. IN');
  assert(elements.schedModalNomorPo.innerHTML.includes('PO-2026-881'), 'Nomor PO ter-render');
  assert(elements.schedModalConnectionContainer.innerHTML.includes('schedModalConnectArmadaSelect'), 'Kartu koneksi menampilkan dropdown kandidat armada saat belum terkoneksi');

  sandbox.renderSchedModalConnectionCard({
    id: 'SCH-TEST-01',
    inbRecordId: 'INB-201',
    noAntrian: '005',
    noPolisi: 'B 9123 KXS'
  });
  assert(elements.schedModalConnectionContainer.innerHTML.includes('TERHUBUNG AKTIF') && elements.schedModalConnectionContainer.innerHTML.includes('B 9123 KXS'), 'Kartu koneksi menampilkan status TERHUBUNG AKTIF');

  sandbox.renderSchedModalConnectionCard({
    id: 'OUT-01',
    isOutOfSchedule: true,
    noAntrian: '009',
    noPolisi: 'D 8899 ABC',
    driver: 'BUDI',
    waktuMasuk: '2026-11-20 09:00:00'
  });
  assert(elements.schedModalConnectionContainer.innerHTML.includes('ARMADA LANGSUNG (GATE-IN)'), 'Kartu koneksi menampilkan ARMADA LANGSUNG untuk armada di luar jadwal');

  sandbox.closeScheduleDetailModal();
  assert(elements.scheduleDetailModal.classList.contains('hidden'), 'closeScheduleDetailModal menutup modal');
});

// ============================================================================
// 4. TUGAS 2: TAB LIVE MONITORING MOBILE (#monitorMobileTabBar & switchMobileMonitorTab)
// ============================================================================
await test('Tugas 2 (#monitorMobileTabBar): label pill tab Performance SLA, Traffic Inbound, Antrian Aktif, dan Tabel Monitoring beserta badge utuh', () => {
  const tabBarHtml = getModalSlice(indexHtml, 'id="monitorMobileTabBar"', 'KOMPONEN 1A: GRUP GABUNGAN 4 METRIK RINGKASAN ARMADA');

  const btnPieIdx = tabBarHtml.indexOf('id="mobTabBtn_pie"');
  const btnBarIdx = tabBarHtml.indexOf('id="mobTabBtn_bar"');
  const btnTickerIdx = tabBarHtml.indexOf('id="mobTabBtn_ticker"');
  const btnTableIdx = tabBarHtml.indexOf('id="mobTabBtn_table"');
  assert(btnPieIdx !== -1 && btnBarIdx !== -1 && btnTickerIdx !== -1 && btnTableIdx !== -1, 'Keempat tombol tab mobile wajib ditemukan di #monitorMobileTabBar');

  const extractButtonBlock = (id) => {
    const start = tabBarHtml.indexOf(`id="${id}"`);
    const btnStart = tabBarHtml.lastIndexOf('<button', start);
    const btnEnd = tabBarHtml.indexOf('</button>', start);
    return tabBarHtml.slice(btnStart, btnEnd + 9);
  };

  const pieBlock = extractButtonBlock('mobTabBtn_pie');
  const barBlock = extractButtonBlock('mobTabBtn_bar');
  const tickerBlock = extractButtonBlock('mobTabBtn_ticker');
  const tableBlock = extractButtonBlock('mobTabBtn_table');

  assert(pieBlock.includes('Performance SLA') && pieBlock.includes('id="mobTabBadge_pie"'), '#mobTabBtn_pie wajib memuat teks "Performance SLA" dan #mobTabBadge_pie');
  assert(barBlock.includes('Traffic Inbound'), '#mobTabBtn_bar wajib memuat teks "Traffic Inbound"');
  assert(tickerBlock.includes('Antrian Aktif') && tickerBlock.includes('id="mobTabBadge_ticker"'), '#mobTabBtn_ticker wajib memuat teks "Antrian Aktif" dan #mobTabBadge_ticker');
  assert(tableBlock.includes('Tabel Monitoring') && tableBlock.includes('id="mobTabBadge_table"'), '#mobTabBtn_table wajib memuat teks "Tabel Monitoring" dan #mobTabBadge_table');
});

await test('Tugas 2 Runtime VM (switchMobileMonitorTab): visibilitas #monitorMetricsSection & #monitorSlaBreakdownSection hanya pada Performance SLA ("pie") di mobile', () => {
  const monitorEls = {};
  const makeMonEl = (id) => {
    const cls = new Set();
    const attrs = {};
    return {
      id,
      offsetWidth: 360,
      textContent: '',
      innerHTML: '',
      classList: {
        add: (...c) => c.forEach(x => x && cls.add(x)),
        remove: (...c) => c.forEach(x => cls.delete(x)),
        contains: (c) => cls.has(c),
        toggle: (c, force) => {
          const want = force === undefined ? !cls.has(c) : !!force;
          if (want) cls.add(c); else cls.delete(c);
          return want;
        }
      },
      setAttribute: (k, v) => { attrs[k] = String(v); },
      getAttribute: (k) => (Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null),
      removeAttribute: (k) => { delete attrs[k]; },
      scrollIntoView: () => {}
    };
  };

  [
    'mobTabBtn_table', 'mobTabBtn_pie', 'mobTabBtn_bar', 'mobTabBtn_ticker', 'mobTabBtn_metrics',
    'mobTabBadge_table', 'mobTabBadge_pie', 'mobTabBadge_ticker', 'mobTabBadge_metrics',
    'monitorMobileTabBar', 'monitorMetricsSection', 'monitorSlaBreakdownSection',
    'cardSlaAntrianBox', 'cardSlaBongkarBox', 'cardSlaArmadaBox', 'cardSlaFuSellerBox',
    'monitorChartsWrapper', 'monitorPieChartCard', 'monitorBarChartCard',
    'monitorLiveTickerSection', 'monitorTableSection'
  ].forEach(id => { monitorEls[id] = makeMonEl(id); });

  const monSandbox = {
    console, Date, Math, Array, Map, Set, JSON, Object, String, Number, Boolean, Promise, RegExp, Error,
    setTimeout: () => 0,
    clearTimeout: () => {},
    fetch: async () => ({ ok: true, status: 200, json: async () => ({}) }),
    fetchNoCache: async () => ({ ok: true, status: 200, json: async () => ({}) }),
    isMysqlMode: () => true,
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    document: {
      hidden: false,
      documentElement: makeMonEl('html'),
      getElementById: (id) => monitorEls[id] || null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    navigator: { onLine: true },
    addEventListener: () => {},
    removeEventListener: () => {},
    slaCompositionChartInstance: null,
    inboundAnalyticsChartInstance: null
  };
  monSandbox.window = monSandbox;
  monSandbox.globalThis = monSandbox;
  vm.createContext(monSandbox);
  vm.runInContext(coreJs, monSandbox);
  vm.runInContext(authJs, monSandbox);

  monSandbox.switchMobileMonitorTab('table');
  assert(monitorEls.monitorMetricsSection.classList.contains('mobile-kpi-hidden'), 'Tab table: #monitorMetricsSection wajib memiliki class mobile-kpi-hidden');
  assert.strictEqual(monitorEls.monitorMetricsSection.getAttribute('data-mobile-tab-hidden'), 'true', 'Tab table: #monitorMetricsSection data-mobile-tab-hidden="true"');
  assert(monitorEls.monitorSlaBreakdownSection.classList.contains('mobile-kpi-hidden'), 'Tab table: #monitorSlaBreakdownSection wajib memiliki class mobile-kpi-hidden');
  assert.strictEqual(monitorEls.monitorSlaBreakdownSection.getAttribute('data-mobile-tab-hidden'), 'true', 'Tab table: #monitorSlaBreakdownSection data-mobile-tab-hidden="true"');
  assert(!monitorEls.monitorTableSection.classList.contains('mobile-kpi-hidden'), 'Tab table: #monitorTableSection tampil (tanpa mobile-kpi-hidden)');

  monSandbox.switchMobileMonitorTab('bar');
  assert(monitorEls.monitorMetricsSection.classList.contains('mobile-kpi-hidden'), 'Tab bar: #monitorMetricsSection wajib memiliki class mobile-kpi-hidden');
  assert(monitorEls.monitorSlaBreakdownSection.classList.contains('mobile-kpi-hidden'), 'Tab bar: #monitorSlaBreakdownSection wajib memiliki class mobile-kpi-hidden');
  assert(!monitorEls.monitorBarChartCard.classList.contains('mobile-kpi-hidden'), 'Tab bar: #monitorBarChartCard tampil');
  assert(monitorEls.monitorPieChartCard.classList.contains('mobile-kpi-hidden'), 'Tab bar: #monitorPieChartCard tersembunyi');

  monSandbox.switchMobileMonitorTab('ticker');
  assert(monitorEls.monitorMetricsSection.classList.contains('mobile-kpi-hidden'), 'Tab ticker: #monitorMetricsSection wajib memiliki class mobile-kpi-hidden');
  assert(monitorEls.monitorSlaBreakdownSection.classList.contains('mobile-kpi-hidden'), 'Tab ticker: #monitorSlaBreakdownSection wajib memiliki class mobile-kpi-hidden');
  assert(!monitorEls.monitorLiveTickerSection.classList.contains('mobile-kpi-hidden'), 'Tab ticker: #monitorLiveTickerSection tampil');

  monSandbox.switchMobileMonitorTab('pie');
  assert(!monitorEls.monitorMetricsSection.classList.contains('mobile-kpi-hidden'), 'Tab pie (Performance SLA): #monitorMetricsSection TIDAK memiliki mobile-kpi-hidden');
  assert.strictEqual(monitorEls.monitorMetricsSection.getAttribute('data-mobile-tab-hidden'), null, 'Tab pie: #monitorMetricsSection bebas dari data-mobile-tab-hidden="true"');
  assert(!monitorEls.monitorSlaBreakdownSection.classList.contains('mobile-kpi-hidden'), 'Tab pie (Performance SLA): #monitorSlaBreakdownSection TIDAK memiliki mobile-kpi-hidden');
  assert.strictEqual(monitorEls.monitorSlaBreakdownSection.getAttribute('data-mobile-tab-hidden'), null, 'Tab pie: #monitorSlaBreakdownSection bebas dari data-mobile-tab-hidden="true"');
  assert(!monitorEls.monitorPieChartCard.classList.contains('mobile-kpi-hidden'), 'Tab pie (Performance SLA): #monitorPieChartCard tampil bersama kartu metrik & 4 kartu SLA');
  assert(!monitorEls.cardSlaAntrianBox.classList.contains('hidden') && !monitorEls.cardSlaBongkarBox.classList.contains('hidden') && !monitorEls.cardSlaArmadaBox.classList.contains('hidden') && !monitorEls.cardSlaFuSellerBox.classList.contains('hidden'), 'Keempat kartu SLA tampil di dalam Performance SLA');
  assert(monitorEls.monitorTableSection.classList.contains('mobile-kpi-hidden'), 'Tab pie: #monitorTableSection tersembunyi');
});

await test('Phase 1: Kartu Akurasi Jadwal (#slaCardScheduleMatched & #slaCardScheduleUnmatched) pada Desktop dan Mobile', () => {
  assert(indexHtml.includes('AKURASI JADWAL'), '#cardSlaFuSellerBox wajib menampilkan judul AKURASI JADWAL');
  assert(indexHtml.includes('id="slaCardScheduleMatched"'), '#slaCardScheduleMatched wajib ada di HTML');
  assert(indexHtml.includes('id="slaCardScheduleUnmatched"'), '#slaCardScheduleUnmatched wajib ada di HTML');
  assert(indexHtml.includes("handleInteractiveMetricClick('SLA', 'IN_SCHEDULE')"), 'Klik sub-kartu Ada di Jadwal memanggil handleInteractiveMetricClick SLA IN_SCHEDULE');
  assert(indexHtml.includes("handleInteractiveMetricClick('SLA', 'OUT_OF_SCHEDULE')"), 'Klik sub-kartu Tidak Ada di Jadwal memanggil handleInteractiveMetricClick SLA OUT_OF_SCHEDULE');
  assert(indexHtml.includes('<option value="IN_SCHEDULE">'), '#filterSla memiliki opsi IN_SCHEDULE');
  assert(indexHtml.includes('<option value="OUT_OF_SCHEDULE">'), '#filterSla memiliki opsi OUT_OF_SCHEDULE');

  const monitorJsLatest = fs.readFileSync(path.join(__dirname, '..', 'public', 'monitor.js'), 'utf8');
  assert(monitorJsLatest.includes("slaFilter === 'IN_SCHEDULE' && !isRecordInSchedule(r)"), 'monitor.js memfilter armada yang ada di jadwal');
  assert(monitorJsLatest.includes("slaFilter === 'OUT_OF_SCHEDULE' && isRecordInSchedule(r)"), 'monitor.js memfilter armada yang tidak ada di jadwal');
  assert(monitorJsLatest.includes("getEl('slaCardScheduleMatched')"), 'monitor.js memperbarui #slaCardScheduleMatched');
  assert(monitorJsLatest.includes("getEl('slaCardScheduleUnmatched')"), 'monitor.js memperbarui #slaCardScheduleUnmatched');

  const cardMatchedEl = { textContent: '' };
  const cardUnmatchedEl = { textContent: '' };
  const vmElements = {
    slaCardScheduleMatched: cardMatchedEl,
    slaCardScheduleUnmatched: cardUnmatchedEl,
    slaCardAntrianOntime: { textContent: '' },
    slaCardAntrianLate: { textContent: '' },
    slaCardBongkarOntime: { textContent: '' },
    slaCardBongkarDelay: { textContent: '' },
    slaCardArmadaOntime: { textContent: '' },
    slaCardArmadaOver: { textContent: '' },
    metricTotalToday: { textContent: '' },
    metricActive: { textContent: '' },
    metricFinished: { textContent: '' },
    metricRejected: { textContent: '' }
  };

  const sandbox = {
    console, Date, Math, Array, Map, Set, JSON, Object, String, Number, Boolean, RegExp,
    document: {
      getElementById: (id) => vmElements[id] || null,
      querySelector: () => null,
      querySelectorAll: () => []
    },
    getEl: (id) => vmElements[id] || null,
    getDateScopedRecordsForMonitor: () => [
      { id: '1', status: 'Masuk', scheduleId: 'SCH-001', waktuMasuk: '2026-11-19 08:00:00' },
      { id: '2', status: 'Masuk', scheduleId: '__OUT_OF_SCHEDULE__', waktuMasuk: '2026-11-19 09:00:00' },
      { id: '3', status: 'Keluar', scheduleId: 'SCH-002', waktuMasuk: '2026-11-19 10:00:00' },
      { id: '4', status: 'Tolak', scheduleId: 'SCH-003', waktuMasuk: '2026-11-19 11:00:00' }
    ],
    getFilteredRecordsForTable: (recs) => recs,
    renderActiveTickerCards: () => {},
    renderMonitoringTable: () => {},
    calculateSlaAntrianStatus: () => ({ code: 'ONTIME' }),
    calculateSlaBongkarStatus: () => ({ code: 'ONTIME' }),
    calculateSlaStatus: () => ({ code: 'ONTIME' }),
    isRecordInSchedule: (r) => r.scheduleId && r.scheduleId !== '__OUT_OF_SCHEDULE__'
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  const renderDashboardMatch = monitorJsLatest.match(/function renderMonitoringDashboard\([\s\S]*?\n\}/);
  assert(renderDashboardMatch, 'function renderMonitoringDashboard ditemukan di monitor.js');
  vm.runInContext(renderDashboardMatch[0], sandbox);

  sandbox.renderMonitoringDashboard();
  assert.strictEqual(cardMatchedEl.textContent, 3, 'Armada Ada di Jadwal dihitung 3 (termasuk status Tolak yang memiliki jadwal)');
  assert.strictEqual(cardUnmatchedEl.textContent, 1, 'Armada Tidak Ada di Jadwal dihitung 1');
});

console.log('\n======================================================================');
console.log(`SEMUA ${passed} PENGUJIAN MOBILE POPUP MODALS (< 640px ONLY) LULUS (100% PASS)`);
console.log('======================================================================\n');
})();
