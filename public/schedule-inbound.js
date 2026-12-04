/**
 * MODUL 8: SCHEDULE INBOUND & SURAT JALAN / TEMPLATE PO ENGINE (v1.5.7)
 * Aplikasi : Inbound Management System - Oxygen Commerce Warehouse
 * Created by Delva Gestio • Powered by AI
 */

let scheduleCalendarMode = 'WEEKLY'; // 'DAILY' | 'WEEKLY' | 'MONTHLY' (Default: WEEKLY)
let scheduleCalendarFocusDate = '';   // YYYY-MM-DD
let scheduleCalendarActiveStatusFilter = 'ALL'; // Khusus Kalender (Independent)
let scheduleTableActiveStatusFilter = 'ALL';    // Khusus Tabel Jadwal Inbound (Independent)
let scheduleActiveStatusFilter = 'ALL';         // Backward-compatible alias
let scheduleReportDateMode = 'TOMORROW'; // 'TOMORROW' | 'TODAY' | 'CUSTOM' | 'ALL'
let scheduleReportCustomDate = '';
let scheduleEditTargetId = '';
let _scheduleCalendarUserPickedMode = false;
let _scheduleCalendarInitialMobileApplied = false;
let _scheduleGridSwipeBound = false;

let scheduleAsnInList = [];
let scheduleNomorPoList = [];
let scheduleInputActiveNumberTab = 'ASN';

function switchScheduleInputNumberTab(tab) {
  const nextTab = String(tab || 'ASN').trim().toUpperCase() === 'PO' ? 'PO' : 'ASN';
  scheduleInputActiveNumberTab = nextTab;

  const asnBtn = getEl('btnScheduleMobTabAsn');
  const poBtn = getEl('btnScheduleMobTabPo');
  const asnCol = getEl('scheduleAsnInCol');
  const poCol = getEl('scheduleNomorPoCol');
  const asnTabCount = getEl('scheduleAsnInTabCount');
  const poTabCount = getEl('scheduleNomorPoTabCount');

  const activeBtnCls = 'min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#1d236e] text-white font-extrabold text-[11.5px] flex items-center justify-center gap-1.5 cursor-pointer transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077d8]';
  const inactiveBtnCls = 'min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white text-slate-700 border border-[#d0e2f5] font-bold text-[11.5px] flex items-center justify-center gap-1.5 cursor-pointer transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077d8]';

  if (asnBtn) {
    asnBtn.className = nextTab === 'ASN' ? activeBtnCls : inactiveBtnCls;
    if (typeof asnBtn.setAttribute === 'function') {
      asnBtn.setAttribute('aria-selected', nextTab === 'ASN' ? 'true' : 'false');
    }
    const asnIcon = typeof asnBtn.querySelector === 'function' ? asnBtn.querySelector('i') : null;
    if (asnIcon) {
      asnIcon.className = nextTab === 'ASN'
        ? 'fa-solid fa-receipt text-[11px] text-white'
        : 'fa-solid fa-receipt text-[11px] text-violet-700';
    }
  }
  if (asnTabCount) {
    asnTabCount.className = nextTab === 'ASN'
      ? 'px-1.5 py-0.2 rounded-full bg-white/20 text-white font-mono text-[10px] font-extrabold tabular-nums'
      : 'px-1.5 py-0.2 rounded-full bg-violet-100 text-violet-900 font-mono text-[10px] font-extrabold tabular-nums';
  }

  if (poBtn) {
    poBtn.className = nextTab === 'PO' ? activeBtnCls : inactiveBtnCls;
    if (typeof poBtn.setAttribute === 'function') {
      poBtn.setAttribute('aria-selected', nextTab === 'PO' ? 'true' : 'false');
    }
    const poIcon = typeof poBtn.querySelector === 'function' ? poBtn.querySelector('i') : null;
    if (poIcon) {
      poIcon.className = nextTab === 'PO'
        ? 'fa-solid fa-file-invoice text-[11px] text-white'
        : 'fa-solid fa-file-invoice text-[11px] text-indigo-700';
    }
  }
  if (poTabCount) {
    poTabCount.className = nextTab === 'PO'
      ? 'px-1.5 py-0.2 rounded-full bg-white/20 text-white font-mono text-[10px] font-extrabold tabular-nums'
      : 'px-1.5 py-0.2 rounded-full bg-indigo-100 text-indigo-900 font-mono text-[10px] font-extrabold tabular-nums';
  }

  if (asnCol) {
    if (nextTab === 'ASN') {
      asnCol.classList.remove('hidden');
      asnCol.classList.add('block', 'sm:block');
    } else {
      asnCol.classList.add('hidden', 'sm:block');
      asnCol.classList.remove('block');
    }
  }
  if (poCol) {
    if (nextTab === 'PO') {
      poCol.classList.remove('hidden');
      poCol.classList.add('block', 'sm:block');
    } else {
      poCol.classList.add('hidden', 'sm:block');
      poCol.classList.remove('block');
    }
  }
}

function autoGrowScheduleKeterangan(el) {
  const target = el || getEl('inputScheduleKeterangan');
  if (!target || !target.style) return;
  target.style.height = 'auto';
  if (!String(target.value || '').trim()) {
    target.style.height = '';
    target.style.overflowY = '';
    return;
  }
  const maxHeight = 96;
  const scrollH = target.scrollHeight || 0;
  if (scrollH > 0) {
    target.style.height = `${Math.min(scrollH, maxHeight)}px`;
  }
  target.style.overflowY = scrollH > maxHeight ? 'auto' : 'hidden';
}

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}

function schedEscapeJsAttr(value) {
  if (typeof oxyEscapeJsAttr === 'function') return oxyEscapeJsAttr(value);
  return escapeHtml(String(value == null ? '' : value).replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
}

function handleScheduleAsnInInputKeydown(e) {
  if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault();
    addScheduleAsnInTag();
  }
}

function handleScheduleNomorPoInputKeydown(e) {
  if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault();
    addScheduleNomorPoTag();
  }
}

function addScheduleAsnInTag(customVal = '') {
  const input = getEl('inputScheduleAsnInText');
  const val = String(customVal || (input ? input.value : '')).trim();
  if (!val) return;

  const items = val.split(/[\n,;\t]+/).map(x => x.trim().toUpperCase()).filter(Boolean);
  items.forEach(item => {
    if (item && !scheduleAsnInList.includes(item)) {
      scheduleAsnInList.push(item);
    }
  });

  if (input) input.value = '';
  renderScheduleAsnInTags();
}

function removeScheduleAsnInTag(index) {
  if (index >= 0 && index < scheduleAsnInList.length) {
    scheduleAsnInList.splice(index, 1);
    renderScheduleAsnInTags();
  }
}

function renderScheduleAsnInTags() {
  const container = getEl('scheduleAsnInTagsContainer');
  const badge = getEl('scheduleAsnInCountBadge');
  const tabCount = getEl('scheduleAsnInTabCount');
  if (badge) {
    badge.textContent = `${scheduleAsnInList.length} No. IN`;
  }
  if (tabCount) {
    tabCount.textContent = String(scheduleAsnInList.length);
  }
  if (!container) return;

  if (scheduleAsnInList.length === 0) {
    container.innerHTML = `<span class="text-[10px] text-slate-500 italic py-0.5 px-1">Belum ada No. IN ditambahkan</span>`;
    return;
  }

  container.innerHTML = scheduleAsnInList.map((tag, idx) => `
    <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold bg-violet-100 text-violet-900 border border-violet-300 shadow-2xs">
      <i class="fa-solid fa-receipt text-[10px] text-violet-700" aria-hidden="true"></i>
      <span class="font-mono tracking-tight">${escapeHtml(tag)}</span>
      <button type="button" onclick="removeScheduleAsnInTag(${idx})" class="text-violet-700 hover:text-rose-700 font-black cursor-pointer text-xs ml-0.5 px-1 transition" title="Hapus No. IN ${escapeHtml(tag)}" aria-label="Hapus No. IN ${escapeHtml(tag)}"><span aria-hidden="true">&times;</span></button>
    </span>
  `).join('');
}

function addScheduleNomorPoTag(customVal = '') {
  const input = getEl('inputScheduleNomorPoText');
  const val = String(customVal || (input ? input.value : '')).trim();
  if (!val) return;

  const items = val.split(/[\n,;\t]+/).map(x => x.trim().toUpperCase()).filter(Boolean);
  items.forEach(item => {
    if (item && !scheduleNomorPoList.includes(item)) {
      scheduleNomorPoList.push(item);
    }
  });

  if (input) input.value = '';
  renderScheduleNomorPoTags();
}

function removeScheduleNomorPoTag(index) {
  if (index >= 0 && index < scheduleNomorPoList.length) {
    scheduleNomorPoList.splice(index, 1);
    renderScheduleNomorPoTags();
  }
}

function renderScheduleNomorPoTags() {
  const container = getEl('scheduleNomorPoTagsContainer');
  const badge = getEl('scheduleNomorPoCountBadge');
  const tabCount = getEl('scheduleNomorPoTabCount');
  if (badge) {
    badge.textContent = `${scheduleNomorPoList.length} No. PO`;
  }
  if (tabCount) {
    tabCount.textContent = String(scheduleNomorPoList.length);
  }
  if (!container) return;

  if (scheduleNomorPoList.length === 0) {
    container.innerHTML = `<span class="text-[10px] text-slate-500 italic py-0.5 px-1">Belum ada No. PO ditambahkan</span>`;
    return;
  }

  container.innerHTML = scheduleNomorPoList.map((tag, idx) => `
    <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold bg-indigo-100 text-indigo-900 border border-indigo-300 shadow-2xs">
      <i class="fa-solid fa-file-invoice text-[10px] text-indigo-700" aria-hidden="true"></i>
      <span class="font-mono tracking-tight">${escapeHtml(tag)}</span>
      <button type="button" onclick="removeScheduleNomorPoTag(${idx})" class="text-indigo-700 hover:text-rose-700 font-black cursor-pointer text-xs ml-0.5 px-1 transition" title="Hapus No. PO ${escapeHtml(tag)}" aria-label="Hapus No. PO ${escapeHtml(tag)}"><span aria-hidden="true">&times;</span></button>
    </span>
  `).join('');
}

// State & Handler Multi-Tag ASN / No. IN & No. PO untuk Pop-up Edit Modal
let editModalAsnInList = [];
let editModalNomorPoList = [];

function handleEditModalAsnInInputKeydown(e) {
  if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault();
    addEditModalAsnInTag();
  }
}

function handleEditModalNomorPoInputKeydown(e) {
  if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault();
    addEditModalNomorPoTag();
  }
}

function addEditModalAsnInTag(customVal = '') {
  const input = getEl('inputEditModalAsnInText');
  const val = String(customVal || (input ? input.value : '')).trim();
  if (!val) return;

  const items = val.split(/[\n,;\t]+/).map(x => x.trim().toUpperCase()).filter(Boolean);
  items.forEach(item => {
    if (item && !editModalAsnInList.includes(item)) {
      editModalAsnInList.push(item);
    }
  });

  if (input) input.value = '';
  renderEditModalAsnInTags();
}

function removeEditModalAsnInTag(index) {
  if (index >= 0 && index < editModalAsnInList.length) {
    editModalAsnInList.splice(index, 1);
    renderEditModalAsnInTags();
  }
}

function renderEditModalAsnInTags() {
  const container = getEl('editModalAsnInTagsContainer');
  const badge = getEl('editModalAsnInCountBadge');
  if (badge) {
    badge.textContent = `${editModalAsnInList.length} No. IN`;
  }
  if (!container) return;

  if (editModalAsnInList.length === 0) {
    container.innerHTML = `<span class="text-[10px] text-slate-400 italic py-0.5">Belum ada No. IN ditambahkan</span>`;
    return;
  }

  container.innerHTML = editModalAsnInList.map((tag, idx) => `
    <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold bg-violet-100 text-violet-900 border border-violet-300 shadow-2xs">
      <i class="fa-solid fa-receipt text-[10px] text-violet-600"></i>
      <span class="font-mono tracking-tight">${escapeHtml(tag)}</span>
      <button type="button" onclick="removeEditModalAsnInTag(${idx})" class="text-violet-400 hover:text-rose-600 font-black cursor-pointer text-xs ml-0.5 transition" title="Hapus No. IN">&times;</button>
    </span>
  `).join('');
}

function addEditModalNomorPoTag(customVal = '') {
  const input = getEl('inputEditModalNomorPoText');
  const val = String(customVal || (input ? input.value : '')).trim();
  if (!val) return;

  const items = val.split(/[\n,;\t]+/).map(x => x.trim().toUpperCase()).filter(Boolean);
  items.forEach(item => {
    if (item && !editModalNomorPoList.includes(item)) {
      editModalNomorPoList.push(item);
    }
  });

  if (input) input.value = '';
  renderEditModalNomorPoTags();
}

function removeEditModalNomorPoTag(index) {
  if (index >= 0 && index < editModalNomorPoList.length) {
    editModalNomorPoList.splice(index, 1);
    renderEditModalNomorPoTags();
  }
}

function renderEditModalNomorPoTags() {
  const container = getEl('editModalNomorPoTagsContainer');
  const badge = getEl('editModalNomorPoCountBadge');
  if (badge) {
    badge.textContent = `${editModalNomorPoList.length} No. PO`;
  }
  if (!container) return;

  if (editModalNomorPoList.length === 0) {
    container.innerHTML = `<span class="text-[10px] text-slate-400 italic py-0.5">Belum ada No. PO ditambahkan</span>`;
    return;
  }

  container.innerHTML = editModalNomorPoList.map((tag, idx) => `
    <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold bg-indigo-100 text-indigo-900 border border-indigo-300 shadow-2xs">
      <i class="fa-solid fa-file-invoice text-[10px] text-indigo-600"></i>
      <span class="font-mono tracking-tight">${escapeHtml(tag)}</span>
      <button type="button" onclick="removeEditModalNomorPoTag(${idx})" class="text-indigo-400 hover:text-rose-600 font-black cursor-pointer text-xs ml-0.5 transition" title="Hapus No. PO">&times;</button>
    </span>
  `).join('');
}

const SCHEDULE_STATUS_OPTIONS = [
  'Belum Datang',
  'Sudah di Gudang',
  'Sedang Bongkar',
  'Selesai Bongkar',
  'Done',
  'Reschedule'
];

function getTomorrowDateStr(baseDateStr = '') {
  const base = baseDateStr ? new Date(`${baseDateStr}T00:00:00`) : new Date();
  if (isNaN(base.getTime())) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + 1);
    return `${fallback.getFullYear()}-${String(fallback.getMonth() + 1).padStart(2, '0')}-${String(fallback.getDate()).padStart(2, '0')}`;
  }
  base.setDate(base.getDate() + 1);
  return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`;
}

function formatDateYmd(dateObj) {
  if (!(dateObj instanceof Date) || isNaN(dateObj.getTime())) return getTodayDateStr();
  return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
}

function getScheduleStatusMeta(status) {
  const st = String(status || 'Belum Datang').trim();
  const low = st.toLowerCase();
  if (low === 'tidak ada di jadwal' || low === 'diluar jadwal' || low.includes('tidak ada di jadwal') || low.includes('diluar jadwal')) {
    return {
      label: 'Tidak Ada di Jadwal',
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
      dotClass: 'bg-amber-500',
      chipClass: 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100',
      icon: 'fa-triangle-exclamation'
    };
  }
  if (low === 'done' || low === 'selesai' || low.includes('lengkap')) {
    return {
      label: 'Done',
      badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      dotClass: 'bg-emerald-500',
      chipClass: 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100',
      icon: 'fa-circle-check'
    };
  }
  if (low === 'selesai bongkar' || low === 'finish unloading qc' || low === 'finish qc' || low === 'selesai qc') {
    return {
      label: 'Selesai Bongkar',
      badgeClass: 'bg-purple-100 text-purple-900 border-purple-300',
      dotClass: 'bg-purple-500',
      chipClass: 'bg-purple-50 text-purple-900 border-purple-300 hover:bg-purple-100',
      icon: 'fa-clipboard-check'
    };
  }
  if (low === 'sedang bongkar' || low === 'sedang dibongkar' || low === 'unloading') {
    return {
      label: 'Sedang Bongkar',
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
      dotClass: 'bg-amber-500',
      chipClass: 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100',
      icon: 'fa-dolly'
    };
  }
  if (low === 'sudah di gudang' || low === 'di gudang' || low === 'gate-in' || low === 'masuk' || low === 'waiting') {
    return {
      label: 'Sudah di Gudang',
      badgeClass: 'bg-sky-100 text-sky-800 border-sky-300',
      dotClass: 'bg-[#0077d8]',
      chipClass: 'bg-sky-50 text-[#1d236e] border-sky-200 hover:bg-sky-100',
      icon: 'fa-warehouse'
    };
  }
  if (low === 'reschedule') {
    return {
      label: 'Reschedule',
      badgeClass: 'bg-purple-100 text-purple-900 border-purple-300',
      dotClass: 'bg-purple-600',
      chipClass: 'bg-purple-50 text-purple-900 border-purple-300 hover:bg-purple-100',
      icon: 'fa-arrows-rotate'
    };
  }
  return {
    label: 'Belum Datang',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
    dotClass: 'bg-rose-500',
    chipClass: 'bg-rose-50 text-rose-900 border-rose-300 hover:bg-rose-100',
    icon: 'fa-clock-rotate-left'
  };
}

function getScheduleBongkarStatus(item) {
  if (!item) return 'Belum Datang';

  // 1. Jika item statusnya Reschedule atau riwayat reschedule, prioritaskan Reschedule
  const rawSt = String(item.status || '').trim();
  if (rawSt === 'Reschedule' || isOriginalRescheduledHistory(item)) {
    return 'Reschedule';
  }

  // 2. Terkoneksi ke armada operasional live (allRecords)
  const connectedRec = (typeof getScheduleConnectedInboundRecord === 'function')
    ? getScheduleConnectedInboundRecord(item)
    : null;
  if (connectedRec) {
    return deriveScheduleStatusFromInbound(connectedRec);
  }

  // 3. Jika item itu sendiri memuat data operasional (misal pada item outOfSchedule atau snapshot)
  if (typeof deriveScheduleStatusFromInbound === 'function') {
    const selfDerived = deriveScheduleStatusFromInbound(item);
    if (selfDerived && selfDerived !== 'Belum Datang') {
      return selfDerived;
    }
  }

  // 4. Jika ada operationalStatus yang valid (misal dari armada live / unassigned)
  if (item.operationalStatus) {
    const opLow = String(item.operationalStatus).toLowerCase();
    if (opLow !== 'tidak ada di jadwal' && opLow !== 'diluar jadwal' && opLow !== '') {
      return getScheduleStatusMeta(item.operationalStatus).label;
    }
  }

  // 5. Periksa status langsung dari item jika bukan status akurasi
  const low = rawSt.toLowerCase();
  if (low !== 'tidak ada di jadwal' && low !== 'diluar jadwal' && low !== 'armada diluar jadwal' && low !== '') {
    return getScheduleStatusMeta(rawSt).label;
  }

  // 6. Default: jika armada sudah tiba / di pos gate
  if (item.noAntrian || item.waktuMasuk || item.isOutOfSchedule) {
    return 'Sudah di Gudang';
  }

  return 'Belum Datang';
}

function canUserEditSchedule(item) {
  if (!item) return false;
  const isOut = Boolean(item.isOutOfSchedule || String(item.id || '').startsWith('UNSCHED_'));
  // Jika armada datang di luar jadwal (tidak ada di jadwal), tombol Edit TIDAK dimunculkan (tidak ada data jadwal yang bisa diedit)
  if (isOut) return false;

  const isSuperPerm = typeof canCurrentUserSuperuserEditDeleteSchedule === 'function' && canCurrentUserSuperuserEditDeleteSchedule();
  if (isSuperPerm) return true;

  const isExtendedEditPerm = typeof canCurrentUserExtendedEditScheduleInbound === 'function' && canCurrentUserExtendedEditScheduleInbound();
  if (isExtendedEditPerm) return true;

  const canEditRole = typeof canCurrentUserEditScheduleInbound === 'function' ? canCurrentUserEditScheduleInbound() : true;
  const isOriginalRescheduled = isOriginalRescheduledHistory(item);
  const isFromReschedule = isScheduleItemFromReschedule(item);
  const itemStatus = String(item.status || '').trim();
  const bongkarStatus = (typeof getScheduleBongkarStatus === 'function') ? getScheduleBongkarStatus(item) : itemStatus;
  const isDone = itemStatus === 'Done' || bongkarStatus === 'Done';
  const isTodayOrPast = isArrivalDateReached(item);
  return !isOriginalRescheduled && !isFromReschedule && !isDone && !isTodayOrPast && canEditRole;
}

function canUserDeleteSchedule(item) {
  if (!item) return false;
  const isOut = Boolean(item.isOutOfSchedule || String(item.id || '').startsWith('UNSCHED_'));
  // Jika armada datang di luar jadwal (tidak ada di jadwal), tombol Hapus TIDAK dimunculkan (bukan reservasi jadwal di DB 9)
  if (isOut) return false;

  const isSuperPerm = typeof canCurrentUserSuperuserEditDeleteSchedule === 'function' && canCurrentUserSuperuserEditDeleteSchedule();
  if (isSuperPerm) return true;

  const canDelRole = typeof canCurrentUserDeleteScheduleInbound === 'function' ? canCurrentUserDeleteScheduleInbound() : true;
  const isOriginalRescheduled = isOriginalRescheduledHistory(item);
  const itemStatus = String(item.status || '').trim();
  const bongkarStatus = (typeof getScheduleBongkarStatus === 'function') ? getScheduleBongkarStatus(item) : itemStatus;
  const isDone = itemStatus === 'Done' || bongkarStatus === 'Done';
  const isTodayOrPast = isArrivalDateReached(item);
  return !isOriginalRescheduled && !isDone && !isTodayOrPast && canDelRole;
}

function isScheduleItemRejected(item) {
  if (!item) return false;
  const st = String(item.status || '').trim().toLowerCase();
  const op = String(item.operationalStatus || '').trim().toLowerCase();
  const unl = String(item.unloadingStatus || '').trim().toLowerCase();
  if (st === 'tolak' || st === 'ditolak' || st.includes('tolak') || op.includes('tolak') || unl.includes('tolak')) {
    return true;
  }
  const rec = (typeof getScheduleConnectedInboundRecord === 'function') ? getScheduleConnectedInboundRecord(item) : null;
  if (rec && typeof isArmadaRejected === 'function' && isArmadaRejected(rec)) {
    return true;
  }
  return false;
}

function isOriginalRescheduledHistory(item) {
  if (!item || typeof item !== 'object') return false;
  const itemStatus = String(item.status || '').trim();
  const reschedSt = String(item.rescheduleStatus || '').trim();

  // Jadwal asal yang statusnya 'Reschedule' atau memiliki properti tujuan rescheduledToDate
  if (itemStatus === 'Reschedule' || reschedSt === 'Reschedule') return true;
  if (Boolean(item.rescheduledToDate) || Boolean(item.isOriginalRescheduled) || Boolean(item.rescheduleTargetId)) return true;

  return false;
}

function isScheduleItemRescheduled(item) {
  return isOriginalRescheduledHistory(item);
}

function isScheduleItemFromReschedule(item) {
  if (!item || typeof item !== 'object') return false;
  if (Boolean(item.rescheduledFromId) || Boolean(item.rescheduledFromDate)) return true;
  if (typeof item.keterangan === 'string' && /reschedule dari/i.test(item.keterangan)) return true;
  return false;
}

function isArrivalDateReached(item) {
  if (!item || typeof item !== 'object') return false;
  if (!item.tanggalKedatangan) return false;
  const todayStr = typeof getTodayDateStr === 'function' ? getTodayDateStr() : new Date().toISOString().split('T')[0];
  return item.tanggalKedatangan <= todayStr;
}

function matchesScheduleStatus(item, targetStatus) {
  if (!item) return false;
  const st = String(targetStatus || 'ALL').trim();
  if (st === 'ALL') return true;
  const low = st.toLowerCase();
  if (low === 'ada di jadwal' || low === 'terjadwal') {
    return !item.isOutOfSchedule && String(item.status || '').toLowerCase() !== 'tidak ada di jadwal' && String(item.status || '').toLowerCase() !== 'diluar jadwal';
  }
  if (low === 'tidak ada di jadwal' || low === 'diluar jadwal') {
    return !!item.isOutOfSchedule || String(item.status || '').toLowerCase() === 'tidak ada di jadwal' || String(item.status || '').toLowerCase() === 'diluar jadwal';
  }
  const bongkarStatus = getScheduleBongkarStatus(item);
  const itemMeta = getScheduleStatusMeta(bongkarStatus);
  if (itemMeta.label.toLowerCase() === low) return true;
  return false;
}

const SCHEDULE_STATUS_FILTER_CONFIG = [
  {
    key: 'ALL',
    label: 'Semua Status',
    shortLabel: 'Semua',
    icon: 'fa-layer-group',
    dotClass: 'bg-[#1d236e]',
    activeClass: 'bg-[#1d236e] text-white border-[#1d236e] shadow-xs ring-2 ring-indigo-300 font-black',
    inactiveClass: 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
  },
  {
    key: 'Belum Datang',
    label: 'Belum Datang',
    shortLabel: 'Belum Tiba',
    icon: 'fa-clock-rotate-left',
    dotClass: 'bg-rose-500',
    activeClass: 'bg-rose-600 text-white border-rose-600 shadow-xs ring-2 ring-rose-300 font-black',
    inactiveClass: 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200'
  },
  {
    key: 'Sudah di Gudang',
    label: 'Sudah di Gudang',
    shortLabel: 'Di Gudang',
    icon: 'fa-warehouse',
    dotClass: 'bg-[#0077d8]',
    activeClass: 'bg-[#0077d8] text-white border-[#0077d8] shadow-xs ring-2 ring-sky-300 font-black',
    inactiveClass: 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-200'
  },
  {
    key: 'Sedang Bongkar',
    label: 'Sedang Bongkar',
    shortLabel: 'Bongkar',
    icon: 'fa-dolly',
    dotClass: 'bg-amber-500',
    activeClass: 'bg-amber-500 text-white border-amber-500 shadow-xs ring-2 ring-amber-300 font-black',
    inactiveClass: 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
  },
  {
    key: 'Selesai Bongkar',
    label: 'Selesai Bongkar',
    shortLabel: 'Selesai QC',
    icon: 'fa-clipboard-check',
    dotClass: 'bg-purple-500',
    activeClass: 'bg-purple-600 text-white border-purple-600 shadow-xs ring-2 ring-purple-300 font-black',
    inactiveClass: 'bg-purple-50 hover:bg-purple-100 text-purple-800 border-purple-200'
  },
  {
    key: 'Done',
    label: 'Done',
    shortLabel: 'Done',
    icon: 'fa-circle-check',
    dotClass: 'bg-emerald-500',
    activeClass: 'bg-emerald-600 text-white border-emerald-600 shadow-xs ring-2 ring-emerald-300 font-black',
    inactiveClass: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
  },
  {
    key: 'Reschedule',
    label: 'Reschedule',
    shortLabel: 'Reschedule',
    icon: 'fa-arrows-rotate',
    dotClass: 'bg-slate-500',
    activeClass: 'bg-slate-700 text-white border-slate-700 shadow-xs ring-2 ring-slate-300 font-black',
    inactiveClass: 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
  },
  {
    key: 'Ada di Jadwal',
    label: 'Ada di Jadwal',
    shortLabel: 'Di Jadwal',
    icon: 'fa-calendar-check',
    dotClass: 'bg-blue-600',
    activeClass: 'bg-blue-600 text-white border-blue-600 shadow-xs ring-2 ring-blue-300 font-black',
    inactiveClass: 'bg-blue-50 hover:bg-blue-100 text-blue-800 border-blue-200'
  },
  {
    key: 'Tidak Ada di Jadwal',
    aliasKey: 'Diluar Jadwal',
    label: 'Tidak Ada di Jadwal',
    shortLabel: 'Tidak Ada',
    icon: 'fa-triangle-exclamation',
    dotClass: 'bg-amber-500',
    activeClass: 'bg-amber-600 text-white border-amber-600 shadow-xs ring-2 ring-amber-300 font-black',
    inactiveClass: 'bg-amber-100 hover:bg-amber-200 text-amber-900 border-amber-300'
  }
];

function normalizeSingleScheduleRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || `SCH-${raw.createdAtMs || Date.now()}`).trim();
  const tanggalKedatangan = String(
    raw.tanggalKedatangan || raw.scheduleDate || raw.tanggal || getTomorrowDateStr()
  ).trim();
  const tanggalPoRelease = String(
    raw.tanggalPoRelease || raw.poReleaseDate || raw.tanggalKedatangan || getTodayDateStr()
  ).trim();
  const namaPtSupplier = String(
    raw.namaPtSupplier || raw.namaSupplier || raw.supplier || ''
  ).trim().toUpperCase();
  const namaBrand = String(
    raw.namaBrand || raw.brand || ''
  ).trim().toUpperCase();
  const qtyPcs = Math.max(0, Math.round(Number(String(raw.qtyPcs ?? raw.qty ?? 0).replace(/[^0-9.-]/g, '')) || 0));
  const keterangan = String(raw.keterangan || raw.catatan || '').trim();
  const statusMeta = getScheduleStatusMeta(raw.status || 'Belum Datang');

  if (!namaPtSupplier && !namaBrand) return null;

  // Parse Nomor ASN / No. IN (mendukung array, comma/newline string)
  let listNomorIn = [];
  if (Array.isArray(raw.listNomorIn)) {
    listNomorIn = raw.listNomorIn.map(x => String(x || '').trim().toUpperCase()).filter(Boolean);
  } else if (raw.nomorIn || raw.nomorAsn || raw.asnNumber || raw.noIn) {
    const rawIn = String(raw.nomorIn || raw.nomorAsn || raw.asnNumber || raw.noIn || '');
    listNomorIn = rawIn.split(/[\n,;\t]+/).map(x => x.trim().toUpperCase()).filter(Boolean);
  }
  listNomorIn = Array.from(new Set(listNomorIn));
  const nomorIn = listNomorIn.join(', ');

  // Parse Nomor PO (mendukung array, comma/newline string)
  let listNomorPo = [];
  if (Array.isArray(raw.listNomorPo)) {
    listNomorPo = raw.listNomorPo.map(x => String(x || '').trim().toUpperCase()).filter(Boolean);
  } else if (raw.nomorPo || raw.poNumber || raw.noPo) {
    const rawPo = String(raw.nomorPo || raw.poNumber || raw.noPo || '');
    listNomorPo = rawPo.split(/[\n,;\t]+/).map(x => x.trim().toUpperCase()).filter(Boolean);
  }
  listNomorPo = Array.from(new Set(listNomorPo));
  const nomorPo = listNomorPo.join(', ');

  return {
    id,
    tanggalKedatangan,
    tanggalPoRelease,
    listNomorIn,
    nomorIn,
    nomorAsn: nomorIn,
    listNomorPo,
    nomorPo,
    namaPtSupplier: namaPtSupplier || '-',
    namaBrand: namaBrand || '-',
    qtyPcs,
    keterangan: keterangan || '-',
    warehouse: String(raw.warehouse || 'WH BEKASI').trim().toUpperCase(),
    status: statusMeta.label,
    createdBy: String(raw.createdBy || 'Seller / Admin'),
    createdByRole: String(raw.createdByRole || 'Seller'),
    createdAtMs: Number(raw.createdAtMs) || Date.now(),
    updatedAtMs: Number(raw.updatedAtMs) || Date.now(),
    createdAtFormatted: String(
      raw.createdAtFormatted ||
      (typeof formatDateTimeFull === 'function' ? formatDateTimeFull(new Date(Number(raw.createdAtMs) || Date.now())) : new Date().toISOString())
    ),
    rescheduledToDate: String(raw.rescheduledToDate || ''),
    rescheduledFromId: String(raw.rescheduledFromId || ''),
    rescheduledFromDate: String(raw.rescheduledFromDate || ''),
    rescheduledAt: String(raw.rescheduledAt || ''),
    rescheduledBy: String(raw.rescheduledBy || ''),
    inbRecordId: String(raw.inbRecordId || raw.recordId || ''),
    noAntrian: String(raw.noAntrian || ''),
    noPolisi: String(raw.noPolisi || ''),
    driver: String(raw.driver || raw.namaDriver || ''),
    waktuMasuk: String(raw.waktuMasuk || ''),
    waktuStartUnloading: String(raw.waktuStartUnloading || ''),
    waktuFinishUnloading: String(raw.waktuFinishUnloading || ''),
    waktuUploadSj: String(raw.waktuUploadSj || ''),
    waktuUploadPdfSj: String(raw.waktuUploadPdfSj || ''),
    hasPdfSjDo: Boolean(raw.hasPdfSjDo || raw.waktuUploadPdfSj),
    pdfSjDoFileName: String(raw.pdfSjDoFileName || ''),
    adminSjOfficer: String(raw.adminSjOfficer || ''),
    adminPdfSjOfficer: String(raw.adminPdfSjOfficer || ''),
    qcOfficer: String(raw.qcOfficer || ''),
    pintuBongkar: String(raw.pintuBongkar || ''),
    totalPcs: String(raw.totalPcs || raw.actualTotalPcs || raw.actualPcs || ''),
    totalKoli: String(raw.totalKoli || raw.actualTotalKoli || raw.actualKoli || '')
  };
}

function normalizeScheduleArray(rawInput) {
  if (!rawInput) return [];
  const list = Array.isArray(rawInput)
    ? rawInput
    : (typeof rawInput === 'object' ? Object.entries(rawInput).map(([k, v]) => (v && typeof v === 'object' ? { ...v, id: v.id || k } : null)) : []);

  const byId = new Map();
  list.forEach(item => {
    const norm = normalizeSingleScheduleRecord(item);
    if (norm && norm.id) {
      byId.set(norm.id, norm);
    }
  });

  const arr = Array.from(byId.values());
  arr.sort((a, b) => {
    if (a.tanggalKedatangan !== b.tanggalKedatangan) {
      return String(a.tanggalKedatangan).localeCompare(String(b.tanggalKedatangan));
    }
    return (b.createdAtMs || 0) - (a.createdAtMs || 0);
  });
  return arr;
}

function saveScheduleInboundToLocalCache(list) {
  const normalized = normalizeScheduleArray(list);
  scheduleInboundRecords = normalized;
  if (typeof window !== 'undefined') {
    window.scheduleInboundRecords = scheduleInboundRecords;
  }
  try {
    safeSetItem(SCHEDULE_INBOUND_STORAGE_KEY, JSON.stringify(normalized));
  } catch (e) {}
  updateScheduleInboundBadges();
  if (typeof renderMonitoringTable === 'function' && typeof currentTab !== 'undefined' && currentTab === 'monitor') {
    try { renderMonitoringTable(); } catch (e) {}
  }
  return normalized;
}

function updateScheduleInboundBadges() {
  const list = Array.isArray(scheduleInboundRecords) ? scheduleInboundRecords : [];
  const todayStr = typeof getTodayDateStr === 'function' ? getTodayDateStr() : '';
  const tomorrowStr = getTomorrowDateStr(todayStr);

  // Hitung jadwal hari ini + besok (H+1) yang masih aktif
  const upcomingCount = list.filter(
    x => x && (x.tanggalKedatangan === todayStr || x.tanggalKedatangan === tomorrowStr)
  ).length;

  const badgeIn = getEl('navBadgeInputSchedule');
  if (badgeIn) {
    badgeIn.textContent = list.length.toLocaleString('id-ID');
  }
  const db9Badge = getEl('cloudDb9CountBadge');
  if (db9Badge) {
    db9Badge.textContent = `${list.length.toLocaleString('id-ID')} Jadwal`;
  }
}

const DB9_META_STORAGE_KEY = 'oxy_db9_meta_cache_v2';
let _db9LoadInFlightPromise = null;

function readDb9LocalMeta() {
  try {
    return JSON.parse(localStorage.getItem(DB9_META_STORAGE_KEY) || '{}') || { updatedAtMs: 0 };
  } catch (_e) {
    return { updatedAtMs: 0 };
  }
}

function saveDb9LocalMeta(meta) {
  try {
    safeSetItem(DB9_META_STORAGE_KEY, JSON.stringify({
      updatedAtMs: Number(meta && meta.updatedAtMs) || 0,
      lastCheckedAtMs: Number(meta && meta.lastCheckedAtMs) || Date.now()
    }));
  } catch (_e) {}
}

async function loadScheduleInboundFromDB9(forceRemote = false, options = {}) {
  if (_db9LoadInFlightPromise && !forceRemote) {
    return _db9LoadInFlightPromise;
  }
  const runPromise = (async () => {
    const urls = typeof getMultiDbUrls === 'function' ? getMultiDbUrls() : {};
    const hasMysql = typeof isMysqlMode !== 'undefined' && isMysqlMode;
    const db9Url = cleanFirebaseUrl(
      urls.db9 !== undefined
        ? urls.db9
        : (hasMysql ? '' : ((typeof DEFAULT_MULTI_DB_URLS === 'object' && DEFAULT_MULTI_DB_URLS ? DEFAULT_MULTI_DB_URLS.db9 : '') || ''))
    );

    const localMeta = readDb9LocalMeta();
    let hasLocalCache = Array.isArray(scheduleInboundRecords) && scheduleInboundRecords.length > 0;

    if (!forceRemote || !hasLocalCache) {
      try {
        const cachedRaw = localStorage.getItem(SCHEDULE_INBOUND_STORAGE_KEY);
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (Array.isArray(parsed)) {
            saveScheduleInboundToLocalCache(parsed);
            hasLocalCache = parsed.length > 0;
            renderScheduleInboundSection();
          }
        }
      } catch (e) {}
    }

    if (!db9Url && !hasMysql) return scheduleInboundRecords;

    const hintUpdatedAt = Number(options && options.remoteUpdatedAt) || 0;
    if (!forceRemote && hasLocalCache && hintUpdatedAt > 0 && hintUpdatedAt <= (localMeta.updatedAtMs || 0)) {
      return scheduleInboundRecords;
    }

    const doFetch = (url, opts) => (typeof fetchNoCache === 'function' ? fetchNoCache(url, opts) : fetch(url, opts));
    let remoteMetaTs = hintUpdatedAt;
    if (!forceRemote) {
      try {
        const metaRes = await doFetch(`${db9Url}/oxygen_bekasi/meta_db9.json`, { timeoutMs: 8000 }).catch(() => null);
        if (metaRes && metaRes.ok) {
          const metaData = await metaRes.json().catch(() => null);
          if (metaData && typeof metaData === 'object') {
            remoteMetaTs = Math.max(remoteMetaTs, Number(metaData.updatedAtMs || metaData.scheduleUpdatedAt) || 0);
            if (hasLocalCache && remoteMetaTs > 0 && remoteMetaTs <= (localMeta.updatedAtMs || 0)) {
              saveDb9LocalMeta({ updatedAtMs: localMeta.updatedAtMs, lastCheckedAtMs: Date.now() });
              return scheduleInboundRecords;
            }
          }
        }
      } catch (_mErr) {}
    }

    try {
      const res = await doFetch(`${db9Url}/oxygen_bekasi/schedule_inbound.json`, { timeoutMs: 20000 }).catch(() => null);
      if (res && res.ok) {
        const remoteData = await res.json();
        if (remoteData && typeof remoteData === 'object') {
          saveScheduleInboundToLocalCache(remoteData);
        } else if (remoteData === null) {
          saveScheduleInboundToLocalCache([]);
        }
        const finalTs = Math.max(remoteMetaTs, Date.now());
        saveDb9LocalMeta({ updatedAtMs: finalTs, lastCheckedAtMs: Date.now() });
        if (typeof localCloudMeta === 'object' && localCloudMeta) {
          localCloudMeta.scheduleUpdatedAt = Math.max(Number(localCloudMeta.scheduleUpdatedAt) || 0, finalTs);
          if (typeof saveLocalCloudMeta === 'function') saveLocalCloudMeta();
        }
        renderScheduleInboundSection();
      }
    } catch (err) {
      console.warn('Gagal memuat Schedule Inbound dari server:', err);
    }
    return scheduleInboundRecords;
  })();

  if (!forceRemote) _db9LoadInFlightPromise = runPromise;
  try {
    return await runPromise;
  } finally {
    if (!forceRemote) _db9LoadInFlightPromise = null;
  }
}

async function upsertSingleScheduleToDB9(rawSchedule) {
  const norm = normalizeSingleScheduleRecord(rawSchedule);
  if (!norm) {
    throw new Error('Data jadwal inbound tidak lengkap!');
  }

  const nowTs = Date.now();
  norm.updatedAtMs = nowTs;
  const currentList = Array.isArray(scheduleInboundRecords) ? scheduleInboundRecords.slice() : [];
  const idx = currentList.findIndex(x => String(x.id) === String(norm.id));
  const isEdit = idx >= 0;

  if (isEdit) {
    currentList[idx] = norm;
  } else {
    currentList.unshift(norm);
  }

  saveScheduleInboundToLocalCache(currentList);
  saveDb9LocalMeta({ updatedAtMs: nowTs, lastCheckedAtMs: nowTs });
  if (typeof localCloudMeta === 'object' && localCloudMeta) {
    localCloudMeta.scheduleUpdatedAt = Math.max(Number(localCloudMeta.scheduleUpdatedAt) || 0, nowTs);
    if (typeof saveLocalCloudMeta === 'function') saveLocalCloudMeta();
  }
  renderScheduleInboundSection();

  const urls = typeof getMultiDbUrls === 'function' ? getMultiDbUrls() : {};
  const hasMysql = typeof isMysqlMode !== 'undefined' && isMysqlMode;
  const db9Url = cleanFirebaseUrl(
    urls.db9 !== undefined
      ? urls.db9
      : (hasMysql ? '' : ((typeof DEFAULT_MULTI_DB_URLS === 'object' && DEFAULT_MULTI_DB_URLS ? DEFAULT_MULTI_DB_URLS.db9 : '') || ''))
  );

  if (db9Url || hasMysql) {
    const doFetch = (url, opts) => (typeof fetchNoCache === 'function' ? fetchNoCache(url, opts) : fetch(url, opts));
    await Promise.all([
      doFetch(`${db9Url}/oxygen_bekasi/schedule_inbound/${encodeURIComponent(norm.id)}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(norm)
      }),
      doFetch(`${db9Url}/oxygen_bekasi/meta_db9.json`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scheduleUpdatedAt: nowTs,
          updatedAtMs: nowTs,
          totalSchedules: scheduleInboundRecords.length,
          lastAction: isEdit ? 'UPDATE_SCHEDULE' : 'CREATE_SCHEDULE',
          lastId: norm.id
        })
      }).catch(() => null)
    ]);

    if (typeof updateCloudMeta === 'function') {
      await updateCloudMeta({ scheduleUpdatedAt: nowTs, lastAction: 'SCHEDULE_UPDATE' }).catch(() => null);
    }
  }

  return { record: norm, isEdit };
}

async function deleteScheduleInboundFromDB9(scheduleId) {
  const cleanId = String(scheduleId || '').trim();
  if (!cleanId) return false;

  const target = (scheduleInboundRecords || []).find(x => String(x.id) === cleanId);
  if (!target) return false;

  const isSuperPerm = typeof canCurrentUserSuperuserEditDeleteSchedule === 'function' && canCurrentUserSuperuserEditDeleteSchedule();
  if (!isSuperPerm) {
    if (isOriginalRescheduledHistory(target)) {
      alert('Jadwal asal ini sudah dilakukan reschedule ke tanggal lain dan tidak dapat dihapus.');
      return false;
    }
    if (isArrivalDateReached(target)) {
      alert('Jadwal pada hari berjalan tidak dapat dihapus. Silakan gunakan tombol Reschedule jika ingin memindahkan tanggal.');
      return false;
    }
  }

  const confirmed = await showCustomConfirm({
    title: 'Hapus Jadwal Inbound',
    message: `Yakin ingin menghapus jadwal kedatangan "${target.namaPtSupplier} (${target.namaBrand})" tanggal ${formatIndonesianDateDisplay(target.tanggalKedatangan)} (${Number(target.qtyPcs || 0).toLocaleString('id-ID')} Pcs)?`,
    confirmText: 'Ya, Hapus Jadwal',
    cancelText: 'Batal',
    isDanger: true
  });
  if (!confirmed) return false;

  const nextList = (scheduleInboundRecords || []).filter(x => String(x.id) !== cleanId);
  const nowTs = Date.now();
  saveScheduleInboundToLocalCache(nextList);
  saveDb9LocalMeta({ updatedAtMs: nowTs, lastCheckedAtMs: nowTs });
  if (typeof localCloudMeta === 'object' && localCloudMeta) {
    localCloudMeta.scheduleUpdatedAt = Math.max(Number(localCloudMeta.scheduleUpdatedAt) || 0, nowTs);
    if (typeof saveLocalCloudMeta === 'function') saveLocalCloudMeta();
  }
  closeScheduleDetailModal();
  renderScheduleInboundSection();

  const urls = typeof getMultiDbUrls === 'function' ? getMultiDbUrls() : {};
  const hasMysql = typeof isMysqlMode !== 'undefined' && isMysqlMode;
  const db9Url = cleanFirebaseUrl(
    urls.db9 !== undefined
      ? urls.db9
      : (hasMysql ? '' : ((typeof DEFAULT_MULTI_DB_URLS === 'object' && DEFAULT_MULTI_DB_URLS ? DEFAULT_MULTI_DB_URLS.db9 : '') || ''))
  );

  if (db9Url || hasMysql) {
    const doFetch = (url, opts) => (typeof fetchNoCache === 'function' ? fetchNoCache(url, opts) : fetch(url, opts));
    await Promise.all([
      doFetch(`${db9Url}/oxygen_bekasi/schedule_inbound/${encodeURIComponent(cleanId)}.json`, {
        method: 'DELETE'
      }).catch(() => null),
      doFetch(`${db9Url}/oxygen_bekasi/meta_db9.json`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scheduleUpdatedAt: nowTs,
          updatedAtMs: nowTs,
          totalSchedules: scheduleInboundRecords.length,
          lastAction: 'DELETE_SCHEDULE',
          lastId: cleanId
        })
      }).catch(() => null)
    ]);

    if (typeof updateCloudMeta === 'function') {
      await updateCloudMeta({ scheduleUpdatedAt: nowTs, lastAction: 'SCHEDULE_DELETE' }).catch(() => null);
    }
  }

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'DELETE_SCHEDULE_INBOUND',
      title: 'Hapus Schedule Inbound',
      message: `Jadwal inbound ${target.namaPtSupplier} (${target.namaBrand}) tanggal ${target.tanggalKedatangan} telah dihapus.`,
      icon: 'fa-calendar-minus',
      badgeClass: 'bg-rose-100 text-rose-800'
    });
  }

  if (typeof showCustomToast === 'function') {
    showCustomToast('Jadwal Inbound berhasil dihapus.', true);
  }
  return true;
}

async function updateScheduleInboundStatus(scheduleIdOrTarget, newStatus, extraMeta = {}) {
  let target = null;
  if (typeof scheduleIdOrTarget === 'string') {
    const cleanId = scheduleIdOrTarget.trim();
    target = (scheduleInboundRecords || []).find(x => String(x.id) === cleanId);
  } else if (scheduleIdOrTarget && typeof scheduleIdOrTarget === 'object') {
    if (scheduleIdOrTarget.id) {
      target = (scheduleInboundRecords || []).find(x => String(x.id) === String(scheduleIdOrTarget.id));
    }
    if (!target && scheduleIdOrTarget.namaSupplier) {
      const supp = String(scheduleIdOrTarget.namaSupplier).trim().toUpperCase();
      const dt = String(scheduleIdOrTarget.tanggalKedatangan || (typeof getTodayDateStr === 'function' ? getTodayDateStr() : ''));
      target = (scheduleInboundRecords || []).find(x =>
        String(x.namaPtSupplier || '').trim().toUpperCase() === supp &&
        (!dt || String(x.tanggalKedatangan || '') === dt)
      );
    }
  }

  if (!target) return;

  const meta = getScheduleStatusMeta(newStatus);
  let hasChange = (target.status !== meta.label);
  if (!hasChange) {
    for (const [k, v] of Object.entries(extraMeta)) {
      if (target[k] !== v) {
        hasChange = true;
        break;
      }
    }
  }
  if (!hasChange) {
    return; // Identik, hemat network payload & kuota cloud DB 9
  }

  const updated = {
    ...target,
    ...extraMeta,
    status: meta.label,
    updatedAtMs: Date.now()
  };

  await upsertSingleScheduleToDB9(updated);

  if (typeof renderScheduleInboundSection === 'function') {
    renderScheduleInboundSection();
  }
}

// ============================================================================
// ENGINE SINKRONISASI & KONEKSI KEDATANGAN INBOUND (DB 1/3) DENGAN JADWAL (DB 9)
// ============================================================================
function normalizeCompareName(str) {
  if (!str) return '';
  return String(str)
    .toUpperCase()
    .replace(/\b(PT|CV|UD|TB|TOKO|PD|CORP|LTD|TBK)\b/g, '')
    .replace(/[^A-Z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getScheduleConnectedInboundRecord(item) {
  if (!item) return null;
  const records = (typeof window !== 'undefined' && Array.isArray(window.allRecords))
    ? window.allRecords
    : (typeof allRecords !== 'undefined' && Array.isArray(allRecords) ? allRecords : []);
  if (!records.length) return null;

  const recId = String(item.recordId || item.inbRecordId || '').trim();
  if (recId) {
    const byId = records.find(r => r && String(r.id).trim() === recId);
    if (byId) return byId;
  }
  if (item.id && !String(item.id).startsWith('UNSCHED_')) {
    const bySchedId = records.find(r => r && String(r.scheduleId || '').trim() === String(item.id).trim());
    if (bySchedId) return bySchedId;
  }
  if (item.noAntrian && item.noAntrian !== '-') {
    const byQueue = records.find(r =>
      r &&
      String(r.noAntrian).trim() === String(item.noAntrian).trim() &&
      (!item.tanggalKedatangan || String(r.tanggal || '').trim() === String(item.tanggalKedatangan).trim())
    );
    if (byQueue) return byQueue;
  }
  return null;
}

function getSchedulePdfSjRecord(item) {
  const connRec = getScheduleConnectedInboundRecord(item);
  if (!connRec) return null;
  const hasPdf = typeof hasRecordPdfSjDo === 'function'
    ? hasRecordPdfSjDo(connRec)
    : Boolean(connRec.hasPdfSjDo || connRec.pdfSjDoData || connRec.waktuUploadPdfSj);
  return hasPdf ? connRec : null;
}

function deriveScheduleStatusFromInbound(rec) {
  if (!rec) return 'Belum Datang';
  const unlSt = String(rec.unloadingStatus || '').toLowerCase();
  const gateSt = String(rec.status || '').toLowerCase();

  const hasFotoSj = typeof hasRecordFotoSjDo === 'function'
    ? hasRecordFotoSjDo(rec)
    : Boolean(rec.hasFotoDokumen || (rec.fotoDokumenUnloading && String(rec.fotoDokumenUnloading).startsWith('data:image')) || rec.waktuUploadSj);

  const hasPdfSj = typeof hasRecordPdfSjDo === 'function'
    ? hasRecordPdfSjDo(rec)
    : Boolean(rec.hasPdfSjDo || rec.pdfSjDoData || rec.waktuUploadPdfSj);

  const isFinishQc = Boolean(
    rec.waktuFinishUnloading ||
    rec.hasFotoFinish ||
    (rec.fotoFinishUnloading && String(rec.fotoFinishUnloading).startsWith('data:image')) ||
    rec.hasFotoBarang ||
    (rec.fotoBarangUnloading && String(rec.fotoBarangUnloading).startsWith('data:image')) ||
    unlSt === 'finish unloading qc' ||
    unlSt === 'selesai bongkar' ||
    unlSt.includes('finish unloading') ||
    (typeof isRecordFinishUnloadingComplete === 'function' && isRecordFinishUnloadingComplete(rec))
  );

  const isStartBongkar = Boolean(
    rec.waktuStartUnloading ||
    rec.hasFotoStart ||
    (rec.fotoStartUnloading && String(rec.fotoStartUnloading).startsWith('data:image')) ||
    unlSt === 'sedang dibongkar' ||
    unlSt === 'sedang bongkar' ||
    unlSt === 'unloading'
  );

  // 1. Done: Jika armada inbound sudah diproses upload foto SJ/PO/DO (atau selesai lengkap / armada keluar)
  if (
    hasFotoSj ||
    rec.waktuUploadSj ||
    unlSt.includes('selesai lengkap') ||
    unlSt === 'done' ||
    ((gateSt === 'keluar' || rec.waktuKeluar) && (isFinishQc || hasFotoSj || hasPdfSj))
  ) {
    return 'Done';
  }

  // 2. Selesai Bongkar: Jika armada inbound sudah diproses foto finish unloading
  if (isFinishQc) {
    return 'Selesai Bongkar';
  }

  // 3. Sedang Bongkar: Jika armada inbound sudah diproses foto start unloading
  if (isStartBongkar) {
    return 'Sedang Bongkar';
  }

  // 4. Sudah di Gudang: Jika armada inbound baru datang atau masih antri (belum proses bongkar)
  if (
    rec.waktuMasuk ||
    gateSt === 'masuk' ||
    gateSt === 'sudah di gudang' ||
    (rec.noAntrian && rec.noAntrian !== '-') ||
    unlSt === 'menunggu bongkar' ||
    unlSt === 'antri' ||
    rec.isOutOfSchedule
  ) {
    return 'Sudah di Gudang';
  }

  // 5. Belum Datang
  return 'Belum Datang';
}

function getEffectiveScheduleQty(item) {
  if (!item) return { qty: 0, unit: 'Pcs', isActual: false, label: '0 Pcs', estimatedQty: 0 };

  const estQtyPcs = Math.max(0, Math.round(Number(String(item.qtyPcs || 0).replace(/[^0-9.-]/g, '')) || 0));
  const estQtyKoli = Math.max(0, Math.round(Number(String(item.qtyKoli || item.totalKoli || 0).replace(/[^0-9.-]/g, '')) || 0));

  // Ambil record armada langsung dari allRecords jika ada inbRecordId atau recordId
  const inbId = String(item.inbRecordId || item.recordId || '').trim();
  let liveRec = null;
  if (inbId) {
    const records = (typeof window !== 'undefined' && Array.isArray(window.allRecords))
      ? window.allRecords
      : (typeof allRecords !== 'undefined' && Array.isArray(allRecords) ? allRecords : []);
    liveRec = records.find(x => x && String(x.id).trim() === inbId);
  }

  // 1. Nilai aktual proses bongkar (admin) jika ada
  let actualPcs = null;
  const rawPcs = String((liveRec && liveRec.totalPcs) || item.totalPcs || '').trim();
  if (rawPcs && rawPcs !== '0' && rawPcs !== '-') {
    const parsed = Math.round(Number(rawPcs.replace(/[^0-9.-]/g, '')) || 0);
    if (parsed > 0) actualPcs = parsed;
  }

  let actualKoli = null;
  const rawKoli = String((liveRec && liveRec.totalKoli) || item.totalKoli || '').trim();
  if (rawKoli && rawKoli !== '0' && rawKoli !== '-') {
    const parsedK = Math.round(Number(rawKoli.replace(/[^0-9.-]/g, '')) || 0);
    if (parsedK > 0) actualKoli = parsedK;
  }

  const hasArrived = Boolean(item.isOutOfSchedule || item.inbRecordId || item.noAntrian || (liveRec && liveRec.waktuMasuk));

  // LOGIKA UTAMA: "Jika tidak ada qty pcs, maka ambil qty koli"
  // Prioritas 1: Jika armada sudah datang / proses bongkar
  if (hasArrived) {
    if (actualPcs !== null && actualPcs > 0) {
      return {
        qty: actualPcs,
        unit: 'Pcs',
        isActual: true,
        estimatedQty: estQtyPcs,
        label: `${actualPcs.toLocaleString('id-ID')} Pcs`
      };
    }
    // Jika tidak ada Qty Pcs, ambil Qty Koli dari proses bongkar!
    if (actualKoli !== null && actualKoli > 0) {
      return {
        qty: actualKoli,
        unit: 'Koli',
        isActual: true,
        estimatedQty: estQtyPcs || estQtyKoli,
        label: `${actualKoli.toLocaleString('id-ID')} Koli`
      };
    }
    // Jika proses bongkar belum isi angka >0, cek estimasi awal
    if (estQtyPcs > 0) {
      return {
        qty: estQtyPcs,
        unit: 'Pcs',
        isActual: false,
        estimatedQty: estQtyPcs,
        label: `${estQtyPcs.toLocaleString('id-ID')} Pcs`
      };
    }
    if (estQtyKoli > 0) {
      return {
        qty: estQtyKoli,
        unit: 'Koli',
        isActual: false,
        estimatedQty: estQtyKoli,
        label: `${estQtyKoli.toLocaleString('id-ID')} Koli`
      };
    }
    return {
      qty: 0,
      unit: 'Pcs',
      isActual: true,
      estimatedQty: 0,
      label: '0 Pcs'
    };
  }

  // Prioritas 2: Jadwal belum datang
  if (estQtyPcs > 0) {
    return {
      qty: estQtyPcs,
      unit: 'Pcs',
      isActual: false,
      estimatedQty: estQtyPcs,
      label: `${estQtyPcs.toLocaleString('id-ID')} Pcs`
    };
  }

  // Jika tidak ada Qty Pcs, ambil Qty Koli
  if (estQtyKoli > 0) {
    return {
      qty: estQtyKoli,
      unit: 'Koli',
      isActual: false,
      estimatedQty: estQtyKoli,
      label: `${estQtyKoli.toLocaleString('id-ID')} Koli`
    };
  }

  return {
    qty: 0,
    unit: 'Pcs',
    isActual: false,
    estimatedQty: 0,
    label: '0 Pcs'
  };
}

function formatScheduleQtyBreakdown(items) {
  let totalPcs = 0;
  let totalKoli = 0;
  (items || []).forEach(x => {
    const eff = getEffectiveScheduleQty(x);
    if (eff.unit === 'Koli') {
      totalKoli += eff.qty;
    } else {
      totalPcs += eff.qty;
    }
  });

  const parts = [];
  if (totalPcs > 0 || totalKoli === 0) parts.push(`${totalPcs.toLocaleString('id-ID')} Pcs`);
  if (totalKoli > 0) parts.push(`${totalKoli.toLocaleString('id-ID')} Koli`);
  return {
    totalPcs,
    totalKoli,
    combinedText: parts.join(' + ')
  };
}

function findMatchingInboundForSchedule(sch, recordsList) {
  if (!sch || !Array.isArray(recordsList) || recordsList.length === 0) return null;
  const schId = String(sch.id || '').trim();
  const inbId = String(sch.inbRecordId || '').trim();
  const schDate = String(sch.tanggalKedatangan || '').trim();
  const schNormName = normalizeCompareName(sch.namaPtSupplier);
  const schNormBrand = normalizeCompareName(sch.namaBrand);

  // 1. Direct ID match (sudah terkoneksi)
  let found = recordsList.find(r =>
    r && (
      (inbId && String(r.id).trim() === inbId) ||
      (schId && String(r.scheduleId || '').trim() === schId)
    )
  );
  if (found) return found;

  // 2. Match by Date + Normalized Supplier Name
  if (schDate && schNormName) {
    found = recordsList.find(r => {
      if (!r) return false;
      const recDate = String(r.tanggal || (r.waktuMasuk ? r.waktuMasuk.split(' ')[0] : '')).trim();
      if (recDate !== schDate) return false;

      const recNormName = normalizeCompareName(r.namaSupplier);
      if (!recNormName) return false;

      // Exact match
      if (recNormName === schNormName) return true;

      // Substring match jika panjang string cukup
      if (schNormName.length >= 4 && recNormName.length >= 4) {
        if (schNormName.includes(recNormName) || recNormName.includes(schNormName)) {
          return true;
        }
      }

      // Match Brand jika nama brand cocok dan ada
      if (schNormBrand && schNormBrand !== '-') {
        const recNormBrand = normalizeCompareName(r.namaBrand);
        if (recNormBrand && recNormBrand === schNormBrand) return true;
      }

      return false;
    });
    if (found) return found;
  }

  return null;
}

function reconcileScheduleAndInboundRecords(options = {}) {
  const syncToCloud = !!options.syncToCloud;
  const scheds = Array.isArray(scheduleInboundRecords) ? scheduleInboundRecords : [];
  const records = (typeof window !== 'undefined' && Array.isArray(window.allRecords) && window.allRecords.length > 0)
    ? window.allRecords
    : (typeof allRecords !== 'undefined' && Array.isArray(allRecords) ? allRecords : []);

  if (scheds.length === 0 || records.length === 0) return { matchedCount: 0 };

  const changedSchedules = [];
  const changedRecords = [];
  const claimedRecordIds = new Set();

  scheds.forEach(sch => {
    if (!sch) return;
    const isReschedule = sch.status === 'Reschedule';

    // Cari kandidat armada yang belum diklaim
    const availableRecords = records.filter(r => r && !claimedRecordIds.has(String(r.id).trim()));
    const match = findMatchingInboundForSchedule(sch, availableRecords);

    if (match) {
      claimedRecordIds.add(String(match.id).trim());
      let schChanged = false;

      if (sch.inbRecordId !== match.id) {
        sch.inbRecordId = match.id;
        schChanged = true;
      }
      if (sch.noAntrian !== (match.noAntrian || '')) {
        sch.noAntrian = match.noAntrian || '';
        schChanged = true;
      }
      if (sch.noPolisi !== (match.noPolisi || '')) {
        sch.noPolisi = match.noPolisi || '';
        schChanged = true;
      }
      const driverName = match.namaDriver || match.driver || '';
      if (driverName && sch.driver !== driverName) {
        sch.driver = driverName;
        schChanged = true;
      }
      if (match.waktuMasuk && sch.waktuMasuk !== match.waktuMasuk) {
        sch.waktuMasuk = match.waktuMasuk;
        schChanged = true;
      }
      if (match.waktuStartUnloading && sch.waktuStartUnloading !== match.waktuStartUnloading) {
        sch.waktuStartUnloading = match.waktuStartUnloading;
        schChanged = true;
      }
      if (match.waktuFinishUnloading && sch.waktuFinishUnloading !== match.waktuFinishUnloading) {
        sch.waktuFinishUnloading = match.waktuFinishUnloading;
        schChanged = true;
      }
      if (match.waktuUploadSj && sch.waktuUploadSj !== match.waktuUploadSj) {
        sch.waktuUploadSj = match.waktuUploadSj;
        schChanged = true;
      }
      if (match.waktuUploadPdfSj && sch.waktuUploadPdfSj !== match.waktuUploadPdfSj) {
        sch.waktuUploadPdfSj = match.waktuUploadPdfSj;
        schChanged = true;
      }
      const matchHasPdf = Boolean(match.hasPdfSjDo || match.pdfSjDoData || match.waktuUploadPdfSj);
      if (Boolean(sch.hasPdfSjDo) !== matchHasPdf) {
        sch.hasPdfSjDo = matchHasPdf;
        schChanged = true;
      }
      if (match.pdfSjDoFileName && sch.pdfSjDoFileName !== match.pdfSjDoFileName) {
        sch.pdfSjDoFileName = match.pdfSjDoFileName;
        schChanged = true;
      }
      if (match.adminSjOfficer && sch.adminSjOfficer !== match.adminSjOfficer) {
        sch.adminSjOfficer = match.adminSjOfficer;
        schChanged = true;
      }
      if (match.adminPdfSjOfficer && sch.adminPdfSjOfficer !== match.adminPdfSjOfficer) {
        sch.adminPdfSjOfficer = match.adminPdfSjOfficer;
        schChanged = true;
      }
      if (match.qcOfficer && sch.qcOfficer !== match.qcOfficer) {
        sch.qcOfficer = match.qcOfficer;
        schChanged = true;
      }
      if (match.pintuBongkar && sch.pintuBongkar !== match.pintuBongkar) {
        sch.pintuBongkar = match.pintuBongkar;
        schChanged = true;
      }
      if (match.totalPcs && sch.totalPcs !== match.totalPcs) {
        sch.totalPcs = match.totalPcs;
        schChanged = true;
      }
      if (match.totalKoli && sch.totalKoli !== match.totalKoli) {
        sch.totalKoli = match.totalKoli;
        schChanged = true;
      }
      if ((!sch.namaBrand || sch.namaBrand === '-') && (match.namaBrand && match.namaBrand !== '-')) {
        sch.namaBrand = match.namaBrand;
        schChanged = true;
      }

      // Hitung status valid secara dinamis sesuai alur operasional
      if (!isReschedule) {
        const validStatus = deriveScheduleStatusFromInbound(match);
        if (sch.status !== validStatus) {
          sch.status = validStatus;
          sch.updatedAtMs = Date.now();
          schChanged = true;
        }
      }

      if (schChanged) {
        changedSchedules.push(sch);
      }

      // Pastikan data record inbound memiliki link scheduleId
      if (!match.scheduleId || match.scheduleId !== sch.id) {
        match.scheduleId = sch.id;
        changedRecords.push(match);
      }
    }
  });

  if (changedSchedules.length > 0) {
    try {
      safeSetItem(SCHEDULE_INBOUND_STORAGE_KEY, JSON.stringify(scheduleInboundRecords));
    } catch (e) {}
    if (syncToCloud) {
      changedSchedules.forEach(s => {
        upsertSingleScheduleToDB9(s).catch(() => null);
      });
    }
  }

  if (changedRecords.length > 0) {
    if (typeof window !== 'undefined') window.allRecords = records;
    allRecords = records;
    if (typeof putLocalRecordsNoReload === 'function') {
      putLocalRecordsNoReload(changedRecords).catch(() => null);
    } else {
      try {
        safeSetItem('oxy_fallback_queues', JSON.stringify(records));
      } catch (e) {}
    }
    if (syncToCloud && typeof saveRecordToDB === 'function') {
      changedRecords.forEach(r => {
        saveRecordToDB(r, { includePhotos: false }).catch(() => null);
      });
    }
  }

  return {
    matchedCount: claimedRecordIds.size,
    changedSchedulesCount: changedSchedules.length,
    changedRecordsCount: changedRecords.length
  };
}

async function handleConnectScheduleToInbound(scheduleId, inbRecordId) {
  const cleanSchedId = String(scheduleId || '').trim();
  const cleanInbId = String(inbRecordId || '').trim();
  if (!cleanSchedId || !cleanInbId) {
    alert('Silakan pilih Armada Antrian Inbound yang akan dikoneksikan!');
    return false;
  }

  const sch = (scheduleInboundRecords || []).find(x => String(x.id).trim() === cleanSchedId);
  if (!sch) {
    alert('Data Jadwal Inbound tidak ditemukan.');
    return false;
  }

  const records = (typeof window !== 'undefined' && Array.isArray(window.allRecords))
    ? window.allRecords
    : (typeof allRecords !== 'undefined' && Array.isArray(allRecords) ? allRecords : []);
  const rec = records.find(r => r && String(r.id).trim() === cleanInbId);
  if (!rec) {
    alert('Data Kedatangan Armada Inbound tidak ditemukan di antrian.');
    return false;
  }

  // Koneksikan kedua data
  sch.inbRecordId = rec.id;
  sch.noAntrian = rec.noAntrian || '';
  sch.noPolisi = rec.noPolisi || '';
  sch.driver = rec.namaDriver || rec.driver || '';
  sch.waktuMasuk = rec.waktuMasuk || '';
  sch.waktuStartUnloading = rec.waktuStartUnloading || sch.waktuStartUnloading || '';
  sch.waktuFinishUnloading = rec.waktuFinishUnloading || sch.waktuFinishUnloading || '';
  sch.waktuUploadSj = rec.waktuUploadSj || sch.waktuUploadSj || '';
  sch.waktuUploadPdfSj = rec.waktuUploadPdfSj || sch.waktuUploadPdfSj || '';
  sch.hasPdfSjDo = Boolean(rec.hasPdfSjDo || rec.pdfSjDoData || rec.waktuUploadPdfSj);
  sch.pdfSjDoFileName = rec.pdfSjDoFileName || sch.pdfSjDoFileName || '';
  sch.adminSjOfficer = rec.adminSjOfficer || sch.adminSjOfficer || '';
  sch.adminPdfSjOfficer = rec.adminPdfSjOfficer || sch.adminPdfSjOfficer || '';
  sch.qcOfficer = rec.qcOfficer || sch.qcOfficer || '';
  sch.pintuBongkar = rec.pintuBongkar || sch.pintuBongkar || '';
  if (rec.totalPcs) sch.totalPcs = rec.totalPcs;
  if (rec.totalKoli) sch.totalKoli = rec.totalKoli;
  if ((!sch.namaBrand || sch.namaBrand === '-') && rec.namaBrand && rec.namaBrand !== '-') {
    sch.namaBrand = rec.namaBrand;
  }

  // Set status valid
  if (sch.status !== 'Reschedule') {
    sch.status = deriveScheduleStatusFromInbound(rec);
  }
  sch.updatedAtMs = Date.now();

  rec.scheduleId = sch.id;
  rec.updatedAtMs = Date.now();

  // Simpan ke DB 9 dan DB 1/3 (tanpa foto karena hanya metadata link)
  await upsertSingleScheduleToDB9(sch);
  if (typeof saveRecordToDB === 'function') {
    await saveRecordToDB(rec, { includePhotos: false });
  }

  if (typeof showCustomToast === 'function') {
    showCustomToast(`Jadwal "${sch.namaPtSupplier}" berhasil dikoneksikan dengan Armada #${sch.noAntrian} (${sch.noPolisi})! Status kini: ${sch.status}`, true);
  }

  openScheduleDetailModal(sch.id);
  renderScheduleInboundSection();
  return true;
}

async function handleDisconnectScheduleFromInbound(scheduleId) {
  const cleanSchedId = String(scheduleId || '').trim();
  const sch = (scheduleInboundRecords || []).find(x => String(x.id).trim() === cleanSchedId);
  if (!sch) return false;

  const confirmed = await showCustomConfirm({
    title: 'Putuskan Koneksi Armada',
    message: `Yakin ingin memutuskan koneksi antara jadwal "${sch.namaPtSupplier}" dengan armada #${sch.noAntrian || '-'} (${sch.noPolisi || '-'})? Status jadwal akan dikembalikan ke Belum Datang.`,
    confirmText: 'Ya, Putuskan Koneksi',
    cancelText: 'Batal',
    isDanger: true
  });
  if (!confirmed) return false;

  const linkedInbId = sch.inbRecordId;
  sch.inbRecordId = '';
  sch.noAntrian = '';
  sch.noPolisi = '';
  sch.driver = '';
  sch.waktuMasuk = '';
  sch.waktuStartUnloading = '';
  sch.waktuFinishUnloading = '';
  sch.waktuUploadSj = '';
  if (sch.status !== 'Reschedule') {
    sch.status = 'Belum Datang';
  }
  sch.updatedAtMs = Date.now();

  // Hapus referensi dari record inbound
  if (linkedInbId) {
    const records = (typeof window !== 'undefined' && Array.isArray(window.allRecords))
      ? window.allRecords
      : (typeof allRecords !== 'undefined' && Array.isArray(allRecords) ? allRecords : []);
    const rec = records.find(r => r && String(r.id).trim() === String(linkedInbId).trim());
    if (rec) {
      rec.scheduleId = '';
      rec.updatedAtMs = Date.now();
      if (typeof saveRecordToDB === 'function') {
        saveRecordToDB(rec, { includePhotos: false }).catch(() => null);
      }
    }
  }

  await upsertSingleScheduleToDB9(sch);

  if (typeof showCustomToast === 'function') {
    showCustomToast('Koneksi jadwal dengan armada antrian berhasil diputuskan.', true);
  }

  openScheduleDetailModal(sch.id);
  renderScheduleInboundSection();
  return true;
}

async function handleManualSyncScheduleWithInbound() {
  const btn = getEl('btnSyncScheduleInboundConnection');
  const originalHtml = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Menghubungkan...';
  }

  try {
    const res = reconcileScheduleAndInboundRecords({ syncToCloud: true });
    renderScheduleInboundSection();

    if (typeof showCustomToast === 'function') {
      showCustomToast(`Sinkronisasi Selesai: ${res.matchedCount} armada antrian terkoneksi dengan jadwal inbound. Status operasional valid!`, true);
    } else {
      alert(`Sinkronisasi Selesai: ${res.matchedCount} armada antrian terkoneksi dengan jadwal inbound.`);
    }
  } catch (err) {
    alert('Gagal menghubungkan jadwal: ' + (err.message || err));
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = originalHtml;
    }
  }
}

// ============================================================================
// INISIALISASI & FORM INPUT SCHEDULE INBOUND (#viewInputSchedule)
// ============================================================================
function initScheduleInboundView() {
  const today = typeof getTodayDateStr === 'function' ? getTodayDateStr() : '';
  const tomorrow = getTomorrowDateStr(today);
  const nextValid = typeof getNextValidScheduleDate === 'function' ? getNextValidScheduleDate(tomorrow) : tomorrow;
  const earliestAllowed = typeof getEarliestAllowedScheduleDate === 'function' ? getEarliestAllowedScheduleDate() : nextValid;

  if (!scheduleCalendarFocusDate) {
    scheduleCalendarFocusDate = today;
  }

  // Default mode DAILY hanya saat pertama kali di viewport smartphone (< 640px) bila user belum memilih mode.
  const isMobileViewport = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 640px)').matches;
  if (!_scheduleCalendarUserPickedMode && !_scheduleCalendarInitialMobileApplied && isMobileViewport) {
    scheduleCalendarMode = 'DAILY';
    scheduleCalendarFocusDate = today;
    _scheduleCalendarInitialMobileApplied = true;
  }

  syncScheduleCalendarModeButtons();
  if (typeof applyCompactFilterState === 'function') {
    applyCompactFilterState('schedule');
  }
  initScheduleGridSwipeGesture();
  if (!scheduleReportCustomDate) {
    scheduleReportCustomDate = nextValid;
  }

  const inArrival = getEl('inputScheduleTanggalKedatangan');
  const inPo = getEl('inputScheduleTanggalPoRelease');
  if (inArrival) {
    inArrival.min = earliestAllowed;
    if (!inArrival.value) inArrival.value = earliestAllowed;
  }
  if (inPo && !inPo.value) inPo.value = today;
  if (inArrival && typeof handleScheduleInputDateChange === 'function') {
    handleScheduleInputDateChange(inArrival.value);
  }

  const inUser = getEl('inputScheduleUser');
  const inRole = getEl('inputScheduleUserRole');
  const curName = (currentUser && (currentUser.fullName || currentUser.username)) || 'ANONYMOUS';
  const curRole = (currentUser && currentUser.role) || '-';
  if (inUser) inUser.value = String(curName).toUpperCase();
  if (inRole) inRole.value = String(curRole).toUpperCase();

  renderScheduleAsnInTags();
  renderScheduleNomorPoTags();

  const repDateInput = getEl('scheduleReportCustomDateInput');
  if (repDateInput && !repDateInput.value) repDateInput.value = scheduleReportCustomDate;

  syncScheduleCalendarJumpInput(scheduleCalendarFocusDate, scheduleCalendarMode);
}

function resetScheduleInboundForm() {
  scheduleEditTargetId = '';
  scheduleAsnInList = [];
  scheduleNomorPoList = [];
  const form = getEl('formInputScheduleInbound');
  if (form) form.reset();

  renderScheduleAsnInTags();
  renderScheduleNomorPoTags();

  const today = typeof getTodayDateStr === 'function' ? getTodayDateStr() : '';
  const tomorrow = getTomorrowDateStr(today);
  const nextValid = typeof getNextValidScheduleDate === 'function' ? getNextValidScheduleDate(tomorrow) : tomorrow;
  const earliestAllowed = typeof getEarliestAllowedScheduleDate === 'function' ? getEarliestAllowedScheduleDate() : nextValid;

  const inArrival = getEl('inputScheduleTanggalKedatangan');
  const inPo = getEl('inputScheduleTanggalPoRelease');
  const inStatus = getEl('inputScheduleStatus');
  if (inArrival) {
    inArrival.min = earliestAllowed;
    inArrival.value = earliestAllowed;
  }
  if (inPo) inPo.value = today;
  if (inStatus) inStatus.value = 'Belum Datang';
  if (typeof handleScheduleInputDateChange === 'function') {
    handleScheduleInputDateChange(earliestAllowed);
  }

  const inUser = getEl('inputScheduleUser');
  const inRole = getEl('inputScheduleUserRole');
  const curName = (currentUser && (currentUser.fullName || currentUser.username)) || 'ANONYMOUS';
  const curRole = (currentUser && currentUser.role) || '-';
  if (inUser) inUser.value = String(curName).toUpperCase();
  if (inRole) inRole.value = String(curRole).toUpperCase();

  const titleEl = getEl('formScheduleTitleText');
  const btnTextEl = getEl('btnSubmitScheduleText');
  const cancelBtn = getEl('btnCancelEditSchedule');
  if (titleEl) titleEl.textContent = 'Form Input Jadwal Inbound';
  if (btnTextEl) btnTextEl.textContent = 'SIMPAN JADWAL INBOUND';
  if (cancelBtn) cancelBtn.classList.add('hidden');

  switchScheduleInputNumberTab('ASN');
  autoGrowScheduleKeterangan(getEl('inputScheduleKeterangan'));
}

function openScheduleInputModal() {
  resetScheduleInboundForm();
  switchScheduleInputNumberTab('ASN');
  autoGrowScheduleKeterangan(getEl('inputScheduleKeterangan'));
  const modal = getEl('scheduleInputModal');
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    const bodyScroll = typeof modal.querySelector === 'function' ? modal.querySelector('.overflow-y-auto') : null;
    if (bodyScroll) bodyScroll.scrollTop = 0;
  }
}

function closeScheduleInputModal() {
  const modal = getEl('scheduleInputModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function openScheduleEditModal(scheduleId) {
  const cleanId = String(scheduleId || '').trim();
  const target = (scheduleInboundRecords || []).find(x => String(x.id) === cleanId);
  if (!target) return;

  const targetSt = String(target.status || '').trim();
  const targetBongkarSt = (typeof getScheduleBongkarStatus === 'function') ? getScheduleBongkarStatus(target) : targetSt;
  const isSuperPerm = typeof canCurrentUserSuperuserEditDeleteSchedule === 'function' && canCurrentUserSuperuserEditDeleteSchedule();
  const isExtendedEditPerm = typeof canCurrentUserExtendedEditScheduleInbound === 'function' && canCurrentUserExtendedEditScheduleInbound();

  if (!isSuperPerm && !isExtendedEditPerm) {
    if (isOriginalRescheduledHistory(target) || targetSt === 'Reschedule' || targetBongkarSt === 'Reschedule') {
      alert('Jadwal asal ini sudah dilakukan reschedule ke tanggal lain dan tidak dapat diedit kembali.');
      return;
    }
    if (isScheduleItemFromReschedule(target)) {
      alert('Jadwal hasil reschedule ini tidak dapat diedit detailnya. Silakan gunakan tombol Reschedule jika ingin memindahkan tanggal kedatangan.');
      return;
    }
    if (targetSt === 'Done' || targetBongkarSt === 'Done') {
      alert('Jadwal ini sudah berstatus Done dan tidak dapat diedit kembali.');
      return;
    }
    if (isArrivalDateReached(target)) {
      alert('Jadwal pada hari berjalan tidak dapat diedit detailnya. Silakan gunakan tombol Reschedule jika ingin memindahkan tanggal kedatangan.');
      return;
    }
  }

  closeScheduleDetailModal();

  const modal = getEl('scheduleEditModal');
  if (!modal) return;

  const setVal = (id, val) => {
    const el = getEl(id);
    if (el) el.value = val ?? '';
  };

  setVal('editModalScheduleId', target.id);
  const titleEl = getEl('editModalScheduleTitle');
  if (titleEl) {
    titleEl.textContent = `Edit Jadwal Inbound: ${target.namaPtSupplier} (${target.namaBrand})`;
  }

  const inUser = getEl('inputEditModalUser');
  if (inUser) {
    inUser.value = String(target.createdBy || (currentUser?.fullName || currentUser?.username || 'ANONYMOUS')).toUpperCase();
  }

  const inDateEl = getEl('inputEditModalTanggalKedatangan');
  const dateHintEl = getEl('editModalTanggalKedatanganHint');
  const isLockArrivalDate = !isSuperPerm && isExtendedEditPerm;
  const earliestAllowed = typeof getEarliestAllowedScheduleDate === 'function' ? getEarliestAllowedScheduleDate() : getTomorrowDateStr();
  if (inDateEl) {
    inDateEl.min = (target.tanggalKedatangan && target.tanggalKedatangan < earliestAllowed) ? target.tanggalKedatangan : earliestAllowed;
    inDateEl.disabled = isLockArrivalDate;
    inDateEl.readOnly = isLockArrivalDate;
    if (isLockArrivalDate) {
      inDateEl.classList.remove('bg-white', 'border-slate-300');
      inDateEl.classList.add('bg-slate-100/90', 'border-slate-200', 'text-slate-600', 'cursor-not-allowed');
    } else {
      inDateEl.classList.remove('bg-slate-100/90', 'border-slate-200', 'text-slate-600', 'cursor-not-allowed');
      inDateEl.classList.add('bg-white', 'border-slate-300');
    }
  }
  if (dateHintEl) {
    if (isLockArrivalDate) {
      dateHintEl.textContent = '(Terkunci: Tanggal kedatangan tidak dapat diubah pada fungsi edit ini)';
      dateHintEl.className = 'text-[9.5px] text-amber-600 font-semibold block mt-1 leading-tight';
    } else {
      dateHintEl.textContent = '(Tersedia Senin - Sabtu, kecuali hari Minggu & Hari Libur Nasional tidak ada jadwal operasional gudang)';
      dateHintEl.className = 'text-[9.5px] text-slate-400 block mt-1 leading-tight';
    }
  }
  setVal('inputEditModalTanggalKedatangan', target.tanggalKedatangan);
  if (typeof handleEditModalDateChange === 'function') {
    handleEditModalDateChange(target.tanggalKedatangan);
  }

  // Tampilkan kolom Status Kedatangan hanya pada fungsi Superuser (canSuperuserEditDeleteSchedule)
  const statusWrapEl = getEl('editModalScheduleStatusWrap');
  const brandQtyStatusGridEl = getEl('editModalBrandQtyStatusGrid');
  if (statusWrapEl) {
    if (isSuperPerm) {
      statusWrapEl.classList.remove('hidden');
    } else {
      statusWrapEl.classList.add('hidden');
    }
  }
  if (brandQtyStatusGridEl) {
    if (isSuperPerm) {
      brandQtyStatusGridEl.classList.remove('sm:grid-cols-2');
      brandQtyStatusGridEl.classList.add('sm:grid-cols-3');
    } else {
      brandQtyStatusGridEl.classList.remove('sm:grid-cols-3');
      brandQtyStatusGridEl.classList.add('sm:grid-cols-2');
    }
  }

  setVal('inputEditModalPtSupplier', target.namaPtSupplier);
  setVal('inputEditModalNamaBrand', target.namaBrand);
  setVal('inputEditModalQtyPcs', target.qtyPcs);
  setVal('editModalScheduleStatus', target.status || 'Belum Datang');
  setVal('editModalKeterangan', target.keterangan === '-' ? '' : target.keterangan);

  // Inisialisasi tag multi ASN & PO pada modal edit
  editModalAsnInList = Array.isArray(target.listNomorIn)
    ? [...target.listNomorIn]
    : (target.nomorIn ? String(target.nomorIn).split(/[\n,;\t]+/).map(x => x.trim().toUpperCase()).filter(Boolean) : []);
  editModalNomorPoList = Array.isArray(target.listNomorPo)
    ? [...target.listNomorPo]
    : (target.nomorPo ? String(target.nomorPo).split(/[\n,;\t]+/).map(x => x.trim().toUpperCase()).filter(Boolean) : []);

  if (getEl('inputEditModalAsnInText')) getEl('inputEditModalAsnInText').value = '';
  if (getEl('inputEditModalNomorPoText')) getEl('inputEditModalNomorPoText').value = '';

  renderEditModalAsnInTags();
  renderEditModalNomorPoTags();

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeScheduleEditModal() {
  const modal = getEl('scheduleEditModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function handleEditModalDateChange(val) {
  const dateStr = String(val || '').trim();
  const warnEl = getEl('editModalDateWarning');
  const btnSubmit = getEl('btnSubmitEditModalSchedule');
  const idEl = getEl('editModalScheduleId');
  const targetId = idEl ? idEl.value : '';
  const existing = (scheduleInboundRecords || []).find(x => String(x.id) === String(targetId));

  if (!dateStr) {
    if (warnEl) {
      warnEl.classList.add('hidden');
      warnEl.innerHTML = '';
    }
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.classList.remove('opacity-50', 'cursor-not-allowed');
    }
    return;
  }

  // Jika tanggal TIDAK diubah dari tanggal awal jadwal yang sedang diedit, izinkan (jangan blokir cutoff pendaftaran baru)
  const isDateUnchanged = existing && existing.tanggalKedatangan && dateStr === String(existing.tanggalKedatangan).trim();
  const check = isDateUnchanged
    ? { isValid: true }
    : (typeof validateScheduleTargetDate === 'function' ? validateScheduleTargetDate(dateStr) : { isValid: true });

  if (!check.isValid) {
    if (warnEl) {
      warnEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation mr-1.5 text-rose-600"></i><strong class="text-rose-700">Tanggal Ditolak:</strong> ${escapeHtml(check.message)}`;
      warnEl.classList.remove('hidden');
    }
    if (btnSubmit) {
      btnSubmit.disabled = true;
      btnSubmit.classList.add('opacity-50', 'cursor-not-allowed');
    }
  } else {
    if (warnEl) {
      warnEl.classList.add('hidden');
      warnEl.innerHTML = '';
    }
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.classList.remove('opacity-50', 'cursor-not-allowed');
    }
  }
}

async function handleScheduleEditModalSubmit(e) {
  if (e) e.preventDefault();
  const isSuperPerm = typeof canCurrentUserSuperuserEditDeleteSchedule === 'function' && canCurrentUserSuperuserEditDeleteSchedule();
  const isExtendedEditPerm = typeof canCurrentUserExtendedEditScheduleInbound === 'function' && canCurrentUserExtendedEditScheduleInbound();
  const canEditNormal = typeof canCurrentUserEditScheduleInbound === 'function' ? canCurrentUserEditScheduleInbound() : true;
  if (!canEditNormal && !isExtendedEditPerm && !isSuperPerm) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin untuk mengedit Schedule Inbound.');
    return;
  }

  const idEl = getEl('editModalScheduleId');
  const targetId = idEl ? idEl.value : '';
  const existing = (scheduleInboundRecords || []).find(x => String(x.id) === String(targetId));
  if (!existing) {
    alert('Data Jadwal Inbound tidak ditemukan.');
    return;
  }

  // Tangkap teks yang belum ter-tambah di input tag ASN / PO
  const inAsnText = getEl('inputEditModalAsnInText')?.value || '';
  if (inAsnText.trim()) {
    addEditModalAsnInTag(inAsnText);
  }
  const inPoText = getEl('inputEditModalNomorPoText')?.value || '';
  if (inPoText.trim()) {
    addEditModalNomorPoTag(inPoText);
  }

  const isLockArrivalDate = !isSuperPerm && isExtendedEditPerm;
  const tanggalKedatangan = isLockArrivalDate
    ? String(existing.tanggalKedatangan || '').trim()
    : String(getEl('inputEditModalTanggalKedatangan')?.value || existing.tanggalKedatangan || '').trim();
  const namaPtSupplier = String(getEl('inputEditModalPtSupplier')?.value || '').trim().toUpperCase();
  const namaBrand = String(getEl('inputEditModalNamaBrand')?.value || '').trim().toUpperCase();
  const qtyPcs = Math.max(0, parseInt(String(getEl('inputEditModalQtyPcs')?.value || '0').replace(/\D/g, ''), 10) || 0);
  const status = isSuperPerm
    ? String(getEl('editModalScheduleStatus')?.value || existing.status || 'Belum Datang').trim()
    : String(existing.status || 'Belum Datang').trim();
  const keterangan = String(getEl('editModalKeterangan')?.value || '').trim();

  if (!tanggalKedatangan) {
    alert('Tanggal Kedatangan (Tanggal Akan Inbound) wajib diisi!');
    return;
  }

  const isDateUnchanged = existing && existing.tanggalKedatangan && tanggalKedatangan === String(existing.tanggalKedatangan).trim();
  const valCheck = isDateUnchanged
    ? { isValid: true }
    : (typeof validateScheduleTargetDate === 'function' ? validateScheduleTargetDate(tanggalKedatangan) : { isValid: true });

  if (!valCheck.isValid) {
    alert(`Edit Jadwal Ditolak:\n${valCheck.message}`);
    if (typeof handleEditModalDateChange === 'function') {
      handleEditModalDateChange(tanggalKedatangan);
    }
    return;
  }
  if (!namaPtSupplier) {
    alert('Nama PT Supplier wajib diisi!');
    return;
  }
  if (!namaBrand) {
    alert('Nama Brand wajib diisi!');
    return;
  }
  if (qtyPcs <= 0) {
    alert('Qty Pcs estimasi kedatangan harus lebih dari 0!');
    return;
  }

  const nowMs = Date.now();
  const timeFormatted = typeof formatDateTimeFull === 'function'
    ? formatDateTimeFull(new Date(nowMs))
    : new Date(nowMs).toISOString();
  const actorName = currentUser ? (currentUser.fullName || currentUser.username) : (existing.createdBy || 'Superuser');
  const actorRole = currentUser ? (currentUser.role || 'Superuser') : (existing.createdByRole || 'Superuser');

  existing.tanggalKedatangan = tanggalKedatangan;
  existing.namaPtSupplier = namaPtSupplier;
  existing.namaBrand = namaBrand;
  existing.qtyPcs = qtyPcs;
  existing.status = status;
  existing.keterangan = keterangan || '-';
  existing.listNomorIn = [...editModalAsnInList];
  existing.nomorIn = editModalAsnInList.join(', ');
  existing.nomorAsn = editModalAsnInList.join(', ');
  existing.listNomorPo = [...editModalNomorPoList];
  existing.nomorPo = editModalNomorPoList.join(', ');
  existing.updatedAtMs = nowMs;
  existing.lastModifiedBy = actorName;
  existing.lastModifiedRole = actorRole;

  try {
    await upsertSingleScheduleToDB9(existing);
    closeScheduleEditModal();
    renderScheduleInboundSection();

    if (typeof pushSystemNotification === 'function') {
      pushSystemNotification({
        type: 'EDIT_SCHEDULE_INBOUND',
        title: 'Edit Jadwal Inbound Berhasil',
        message: `Jadwal Inbound "${existing.namaPtSupplier} (${existing.namaBrand})" berhasil diperbarui oleh ${actorName}.`,
        icon: 'fa-pen-to-square',
        badgeClass: 'bg-indigo-100 text-indigo-800'
      });
    }

    if (typeof showCustomToast === 'function') {
      showCustomToast(`Jadwal Inbound "${existing.namaPtSupplier}" berhasil diperbarui!`, true);
    } else {
      alert(`Jadwal Inbound "${existing.namaPtSupplier}" berhasil diperbarui!`);
    }
  } catch (err) {
    alert('Gagal memperbarui jadwal inbound: ' + (err.message || err));
  }
}

function editScheduleInboundInForm(scheduleId) {
  // Sesuai request v1.5.5: saat klik Edit, buka form edit dalam pop-up modal
  openScheduleEditModal(scheduleId);
}

async function handleScheduleInboundSubmit(e) {
  e.preventDefault();
  if (typeof canCurrentUserInputScheduleInbound === 'function' && !canCurrentUserInputScheduleInbound()) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin untuk menginput Schedule Inbound.');
    return;
  }

  const existing = scheduleEditTargetId
    ? (scheduleInboundRecords || []).find(x => String(x.id) === String(scheduleEditTargetId))
    : null;

  // Tangkap teks yang belum ter-tambah di input tag ASN / PO
  const inAsnText = getEl('inputScheduleAsnInText')?.value || '';
  if (inAsnText.trim()) {
    addScheduleAsnInTag(inAsnText);
  }
  const inPoText = getEl('inputScheduleNomorPoText')?.value || '';
  if (inPoText.trim()) {
    addScheduleNomorPoTag(inPoText);
  }

  const tanggalKedatangan = String(getEl('inputScheduleTanggalKedatangan')?.value || '').trim();
  const tanggalPoRelease = String(getEl('inputScheduleTanggalPoRelease')?.value || '').trim() || (existing ? existing.tanggalPoRelease : '') || tanggalKedatangan || getTodayDateStr();
  const namaPtSupplier = String(getEl('inputSchedulePtSupplier')?.value || '').trim().toUpperCase();
  const namaBrand = String(getEl('inputScheduleNamaBrand')?.value || '').trim().toUpperCase();
  const qtyPcs = Math.max(0, parseInt(String(getEl('inputScheduleQtyPcs')?.value || '0').replace(/\D/g, ''), 10) || 0);
  const keterangan = String(getEl('inputScheduleKeterangan')?.value || '').trim();
  const status = existing ? (existing.status || 'Belum Datang') : 'Belum Datang';

  if (!tanggalKedatangan) {
    alert('Tanggal Kedatangan (Tanggal Akan Inbound) wajib diisi!');
    return;
  }

  const valCheck = typeof validateScheduleTargetDate === 'function'
    ? validateScheduleTargetDate(tanggalKedatangan)
    : { isValid: true };
  if (!valCheck.isValid) {
    alert(`Input Jadwal Ditolak:\n${valCheck.message}`);
    if (typeof handleScheduleInputDateChange === 'function') {
      handleScheduleInputDateChange(tanggalKedatangan);
    }
    return;
  }

  if (!namaPtSupplier) {
    alert('Nama PT Supplier wajib diisi!');
    return;
  }
  if (!namaBrand) {
    alert('Nama Brand wajib diisi!');
    return;
  }
  if (qtyPcs <= 0) {
    alert('Qty Pcs harus lebih dari 0!');
    return;
  }

  const nowMs = Date.now();
  const actorName = currentUser ? (currentUser.fullName || currentUser.username) : 'Seller';
  const actorRole = currentUser ? (currentUser.role || 'Seller') : 'Seller';

  const payload = {
    id: existing ? existing.id : `SCH-${nowMs}`,
    tanggalKedatangan,
    tanggalPoRelease: tanggalPoRelease || tanggalKedatangan || getTodayDateStr(),
    listNomorIn: [...scheduleAsnInList],
    nomorIn: scheduleAsnInList.join(', '),
    nomorAsn: scheduleAsnInList.join(', '),
    listNomorPo: [...scheduleNomorPoList],
    nomorPo: scheduleNomorPoList.join(', '),
    namaPtSupplier,
    namaBrand,
    qtyPcs,
    keterangan: keterangan || '-',
    status: status || (existing ? existing.status : 'Belum Datang'),
    warehouse: 'WH BEKASI',
    createdBy: existing ? existing.createdBy : actorName,
    createdByRole: existing ? existing.createdByRole : actorRole,
    createdAtMs: existing ? existing.createdAtMs : nowMs,
    createdAtFormatted: existing
      ? existing.createdAtFormatted
      : (typeof formatDateTimeFull === 'function' ? formatDateTimeFull(new Date(nowMs)) : new Date(nowMs).toISOString()),
    updatedAtMs: nowMs
  };

  try {
    const { record, isEdit } = await upsertSingleScheduleToDB9(payload);
    resetScheduleInboundForm();
    closeScheduleInputModal();

    if (typeof pushSystemNotification === 'function') {
      pushSystemNotification({
        type: isEdit ? 'UPDATE_SCHEDULE_INBOUND' : 'CREATE_SCHEDULE_INBOUND',
        title: isEdit ? 'Revisi Schedule Inbound' : 'Input Schedule Inbound Baru',
        message: `${record.namaPtSupplier} (${record.namaBrand}) dijadwalkan inbound tanggal ${formatIndonesianDateDisplay(record.tanggalKedatangan)} sebanyak ${Number(record.qtyPcs).toLocaleString('id-ID')} Pcs.`,
        icon: 'fa-calendar-check',
        badgeClass: 'bg-emerald-100 text-emerald-800'
      });
    }

    if (typeof showInteractiveActionNotification === 'function') {
      showInteractiveActionNotification({
        title: isEdit ? 'Jadwal Inbound Berhasil Diperbarui!' : 'Jadwal Inbound Berhasil Terdaftar!',
        subtitle: 'Data jadwal telah tersimpan dan langsung tampil pada Kalender Monitoring Schedule Inbound.',
        badgeText: isEdit ? 'SCHEDULE UPDATED' : 'NEW SCHEDULE INBOUND',
        theme: 'emerald',
        icon: 'fa-calendar-check',
        details: [
          { label: 'Tanggal Kedatangan', value: formatIndonesianDateDisplay(record.tanggalKedatangan) },
          ...(record.nomorIn ? [{ label: 'No. ASN / IN', value: record.nomorIn }] : []),
          ...(record.nomorPo ? [{ label: 'No. PO', value: record.nomorPo }] : []),
          { label: 'Nama PT Supplier', value: record.namaPtSupplier },
          { label: 'Nama Brand', value: record.namaBrand },
          { label: 'Kuantitas (Qty Pcs)', value: `${Number(record.qtyPcs).toLocaleString('id-ID')} Pcs` },
          { label: 'Status Jadwal', value: record.status }
        ],
        autoCloseMs: 4200
      });
    }
  } catch (err) {
    alert('Gagal menyimpan Schedule Inbound: ' + (err.message || err));
  }
}

// ============================================================================
// RENDER DAFTAR JADWAL DI HALAMAN INPUT SCHEDULE INBOUND
// ============================================================================
function handleInputScheduleDateModeChange(mode) {
  const customEl = getEl('inputScheduleFilterCustomDate');
  if (customEl) {
    if (mode === 'CUSTOM') {
      customEl.classList.remove('hidden');
      if (!customEl.value) customEl.value = typeof getTodayDateStr === 'function' ? getTodayDateStr() : '';
    } else {
      customEl.classList.add('hidden');
    }
  }
  renderInputScheduleRecentList();
}

function renderInputScheduleRecentList() {
  const tbody = getEl('inputScheduleRecentTableBody');
  if (!tbody) return;

  const list = Array.isArray(scheduleInboundRecords) ? scheduleInboundRecords : [];
  const searchEl = getEl('inputScheduleSearchKeyword');
  const statusEl = getEl('inputScheduleFilterStatus');
  const dateModeEl = getEl('inputScheduleFilterDateMode');
  const customDateEl = getEl('inputScheduleFilterCustomDate');

  const q = searchEl ? String(searchEl.value || '').trim().toLowerCase() : '';
  const stFilter = statusEl ? statusEl.value : 'ALL';
  const dateMode = dateModeEl ? dateModeEl.value : 'ALL';
  const customDateVal = customDateEl ? customDateEl.value : '';

  const todayStr = typeof getTodayDateStr === 'function' ? getTodayDateStr() : '';
  const tomorrowStr = typeof getTomorrowDateStr === 'function' ? getTomorrowDateStr(todayStr) : '';

  const filtered = list.filter(item => {
    if (!item) return false;
    if (stFilter !== 'ALL' && String(item.status || '').toLowerCase() !== stFilter.toLowerCase()) {
      return false;
    }

    // Filter Tanggal Kedatangan
    const itemDate = String(item.tanggalKedatangan || '').trim();
    if (dateMode === 'TODAY') {
      if (itemDate !== todayStr) return false;
    } else if (dateMode === 'TOMORROW') {
      if (itemDate !== tomorrowStr) return false;
    } else if (dateMode === 'THIS_WEEK') {
      if (itemDate) {
        const itemDt = new Date(`${itemDate}T00:00:00`);
        const nowDt = new Date();
        const startOfWeek = new Date(nowDt);
        const day = startOfWeek.getDay();
        const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
        startOfWeek.setDate(diff);
        startOfWeek.setHours(0, 0, 0, 0);
        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(endOfWeek.getDate() + 6);
        endOfWeek.setHours(23, 59, 59, 999);
        if (itemDt < startOfWeek || itemDt > endOfWeek) return false;
      }
    } else if (dateMode === 'THIS_MONTH') {
      const curMonthPrefix = todayStr.substring(0, 7);
      if (!itemDate.startsWith(curMonthPrefix)) return false;
    } else if (dateMode === 'CUSTOM') {
      if (customDateVal && itemDate !== customDateVal) return false;
    }

    if (q) {
      const hay = `${item.namaPtSupplier} ${item.namaBrand} ${item.nomorPo || ''} ${item.nomorIn || ''} ${item.keterangan} ${item.tanggalKedatangan} ${item.tanggalPoRelease} ${item.createdBy} ${item.status}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const countBadge = getEl('inputScheduleTotalBadge');
  if (countBadge) {
    countBadge.textContent = `${filtered.length.toLocaleString('id-ID')} Jadwal`;
  }

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" class="py-8 px-4 text-center text-slate-400 text-xs font-semibold">
          Belum ada data jadwal inbound yang sesuai filter. Silakan isi form di atas untuk mendaftarkan jadwal kedatangan baru.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map((item, idx) => {
    const stMeta = getScheduleStatusMeta(item.status);
    const safeId = schedEscapeJsAttr(item.id);
    const pdfRec = getSchedulePdfSjRecord(item);
    return `
      <tr class="hover:bg-sky-50/50 transition border-b border-slate-100 last:border-b-0 text-xs">
        <td class="py-2.5 px-3 text-center font-bold text-slate-400">${idx + 1}</td>
        <td class="py-2.5 px-3 font-extrabold text-[#1d236e] whitespace-nowrap">
          <div class="flex items-center gap-1.5">
            <i class="fa-solid fa-truck-clock text-[#0077d8]"></i>
            <span>${formatIndonesianDateDisplay(item.tanggalKedatangan)}</span>
          </div>
        </td>
        <td class="py-2.5 px-3 text-slate-600 font-semibold whitespace-nowrap">${formatIndonesianDateDisplay(item.tanggalPoRelease)}</td>
        <td class="py-2.5 px-3 font-extrabold text-slate-800">${escapeHtml(item.namaPtSupplier)}</td>
        <td class="py-2.5 px-3 font-bold text-[#0077d8]">${escapeHtml(item.namaBrand)}</td>
        <td class="py-2.5 px-3 text-right font-extrabold text-emerald-700 whitespace-nowrap">${Number(item.qtyPcs || 0).toLocaleString('id-ID')} Pcs</td>
        <td class="py-2.5 px-3 text-center whitespace-nowrap">
          <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${stMeta.badgeClass}">
            <i class="fa-solid ${stMeta.icon} text-[9px]"></i>
            <span>${stMeta.label}</span>
          </span>
        </td>
        <td class="py-2.5 px-3 text-slate-600 max-w-[220px] truncate" title="${escapeHtml(item.keterangan || '-')}">${escapeHtml(item.keterangan || '-')}</td>
        <td class="py-2.5 px-3 text-center whitespace-nowrap">
          <div class="inline-flex items-center gap-1">
            ${pdfRec ? `
              <button type="button" onclick="downloadRecordPdfSjDo('${schedEscapeJsAttr(pdfRec.id)}')"
                class="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[10.5px] transition cursor-pointer flex items-center gap-1 shadow-2xs"
                title="Export / Download File PDF SJ / PO / DO">
                <i class="fa-solid fa-file-pdf"></i> PDF SJ/PO/DO
              </button>
            ` : ''}
            ${(typeof canCurrentUserViewCreatePo !== 'function' || canCurrentUserViewCreatePo()) ? `
              <button type="button" onclick="openCreatePoFromSchedule('${safeId}')"
                class="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 font-bold text-[10.5px] transition cursor-pointer flex items-center gap-1 shadow-2xs"
                title="Buat / Upload Template PO &amp; Cetak PDF PO untuk Jadwal Ini">
                <i class="fa-solid fa-file-invoice"></i> Buat PO
              </button>
            ` : ''}
            <button type="button" onclick="openScheduleDetailModal('${safeId}')"
              class="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-[#1d236e] border border-indigo-200 font-bold text-[11px] transition cursor-pointer"
              title="Detail Jadwal">
              <i class="fa-solid fa-eye"></i>
            </button>
            ${canUserEditSchedule(item) ? `
              <button type="button" onclick="editScheduleInboundInForm('${safeId}')"
                class="px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#0077d8] border border-sky-200 font-bold text-[11px] transition cursor-pointer"
                title="Edit Jadwal">
                <i class="fa-solid fa-pen-to-square"></i>
              </button>
            ` : ''}
            ${canUserDeleteSchedule(item) ? `
              <button type="button" onclick="deleteScheduleInboundFromDB9('${safeId}')"
                class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-bold text-[11px] transition cursor-pointer"
                title="Hapus Jadwal">
                <i class="fa-solid fa-trash-can"></i>
              </button>
            ` : ''}
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// ============================================================================
// HARI LIBUR NASIONAL INDONESIA (AUTO-LINK PUBLIC API & FALLBACK DICTIONARY)
// ============================================================================
let indonesianHolidaysMap = new Map();
let holidayFetchPromises = {};

const FALLBACK_INDONESIAN_HOLIDAYS = {
  '2025-01-01': 'Tahun Baru 2025 Masehi',
  '2025-01-27': 'Isra Mikraj Nabi Muhammad SAW',
  '2025-01-29': 'Tahun Baru Imlek 2576 Kongzili',
  '2025-03-29': 'Hari Suci Nyepi (Tahun Baru Saka 1947)',
  '2025-03-31': 'Hari Raya Idul Fitri 1446 H',
  '2025-04-01': 'Hari Raya Idul Fitri 1446 H',
  '2025-04-18': 'Wafat Yesus Kristus',
  '2025-04-20': 'Kebangkitan Yesus Kristus (Paskah)',
  '2025-05-01': 'Hari Buruh Internasional',
  '2025-05-12': 'Hari Raya Waisak 2569 BE',
  '2025-05-29': 'Kenaikan Yesus Kristus',
  '2025-06-01': 'Hari Lahir Pancasila',
  '2025-06-07': 'Hari Raya Idul Adha 1446 H',
  '2025-06-27': 'Tahun Baru Islam 1447 H',
  '2025-08-17': 'Proklamasi Kemerdekaan RI',
  '2025-09-05': 'Maulid Nabi Muhammad SAW',
  '2025-12-25': 'Kelahiran Yesus Kristus (Hari Raya Natal)',

  '2026-01-01': 'Tahun Baru 2026 Masehi',
  '2026-01-16': 'Isra Mikraj Nabi Muhammad SAW',
  '2026-02-17': 'Tahun Baru Imlek 2577 Kongzili',
  '2026-03-20': 'Hari Raya Idul Fitri 1447 H',
  '2026-03-21': 'Hari Raya Idul Fitri 1447 H',
  '2026-03-22': 'Hari Suci Nyepi (Tahun Baru Saka 1948)',
  '2026-04-03': 'Wafat Yesus Kristus',
  '2026-04-05': 'Hari Kebangkitan Yesus Kristus (Paskah)',
  '2026-05-01': 'Hari Buruh Internasional',
  '2026-05-14': 'Kenaikan Yesus Kristus',
  '2026-05-27': 'Hari Raya Idul Adha 1447 H',
  '2026-05-31': 'Hari Raya Waisak 2570 BE',
  '2026-06-01': 'Hari Lahir Pancasila',
  '2026-06-16': 'Tahun Baru Islam 1448 H',
  '2026-08-17': 'Hari Kemerdekaan RI Ke-81',
  '2026-08-25': 'Maulid Nabi Muhammad SAW',
  '2026-12-25': 'Hari Raya Natal',

  '2027-01-01': 'Tahun Baru 2027 Masehi',
  '2027-02-06': 'Tahun Baru Imlek 2578 Kongzili',
  '2027-03-10': 'Hari Raya Idul Fitri 1448 H',
  '2027-03-11': 'Hari Raya Idul Fitri 1448 H',
  '2027-03-26': 'Wafat Yesus Kristus',
  '2027-05-01': 'Hari Buruh Internasional',
  '2027-05-17': 'Hari Raya Idul Adha 1448 H',
  '2027-06-01': 'Hari Lahir Pancasila',
  '2027-08-17': 'Hari Kemerdekaan RI Ke-82',
  '2027-12-25': 'Hari Raya Natal'
};

async function loadIndonesianHolidays(year) {
  const y = Number(year) || new Date().getFullYear();
  if (holidayFetchPromises[y]) return holidayFetchPromises[y];

  holidayFetchPromises[y] = (async () => {
    // 1. Muat fallback kamus bawaan terlebih dahulu
    Object.keys(FALLBACK_INDONESIAN_HOLIDAYS).forEach(dt => {
      if (dt.startsWith(String(y))) {
        if (!indonesianHolidaysMap.has(dt)) {
          indonesianHolidaysMap.set(dt, {
            tanggal: dt,
            keterangan: FALLBACK_INDONESIAN_HOLIDAYS[dt],
            isCuti: false
          });
        }
      }
    });

    // 2. Cek cache localStorage
    try {
      const cacheKey = `oxy_id_holidays_${y}`;
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          parsed.forEach(h => {
            if (h && h.tanggal) {
              indonesianHolidaysMap.set(h.tanggal, {
                tanggal: h.tanggal,
                keterangan: h.keterangan || h.name || 'Hari Libur Nasional',
                isCuti: !!h.is_cuti
              });
            }
          });
        }
      }
    } catch (e) {}

    // 3. Auto-link ke API Hari Libur Nasional Indonesia (Local Backend /api/holidays bebas CORS)
    try {
      const abortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const abortTimer = abortCtrl ? setTimeout(() => abortCtrl.abort(), 5000) : null;
      const res = await fetch(`/api/holidays?year=${y}`, {
        signal: abortCtrl ? abortCtrl.signal : undefined
      }).finally(() => {
        if (abortTimer) clearTimeout(abortTimer);
      });
      if (res && res.ok) {
        const json = await res.json();
        const data = Array.isArray(json) ? json : json?.data;
        if (Array.isArray(data) && data.length > 0) {
          data.forEach(h => {
            if (h && h.tanggal) {
              indonesianHolidaysMap.set(h.tanggal, {
                tanggal: h.tanggal,
                keterangan: h.keterangan || 'Hari Libur Nasional',
                isCuti: !!h.is_cuti
              });
            }
          });
          try {
            localStorage.setItem(`oxy_id_holidays_${y}`, JSON.stringify(data));
          } catch (e) {}
          if (typeof renderScheduleCalendarView === 'function') {
            renderScheduleCalendarView();
          }
        }
      }
    } catch (err) {
      // Offline / network fallback sudah terisi dari kamus
    }
    return indonesianHolidaysMap;
  })();

  return holidayFetchPromises[y];
}

function getIndonesianHolidayInfo(dateStr) {
  if (!dateStr) return null;
  const yr = String(dateStr).split('-')[0];
  if (yr && !holidayFetchPromises[yr]) {
    loadIndonesianHolidays(yr).catch(() => null);
  }
  return indonesianHolidaysMap.get(dateStr) || (FALLBACK_INDONESIAN_HOLIDAYS[dateStr] ? {
    tanggal: dateStr,
    keterangan: FALLBACK_INDONESIAN_HOLIDAYS[dateStr],
    isCuti: false
  } : null);
}

function isSundayDate(dateStr) {
  if (!dateStr) return false;
  const parts = String(dateStr).trim().split('-');
  if (parts.length !== 3) return false;
  const yr = parseInt(parts[0], 10);
  const mo = parseInt(parts[1], 10) - 1;
  const da = parseInt(parts[2], 10);
  if (isNaN(yr) || isNaN(mo) || isNaN(da)) return false;
  const d = new Date(yr, mo, da);
  return d.getDay() === 0;
}

function checkScheduleDateBlock(dateStr) {
  if (!dateStr) return { isBlocked: false, reason: '', type: 'VALID' };
  if (isSundayDate(dateStr)) {
    return {
      isBlocked: true,
      reason: 'Hari Minggu (Gudang Libur / Tutup Operasional)',
      type: 'SUNDAY'
    };
  }
  const hol = typeof getIndonesianHolidayInfo === 'function' ? getIndonesianHolidayInfo(dateStr) : null;
  if (hol && hol.keterangan) {
    return {
      isBlocked: true,
      reason: `Hari Libur Nasional: ${hol.keterangan}`,
      type: 'HOLIDAY',
      holiday: hol
    };
  }
  return { isBlocked: false, reason: '', type: 'VALID' };
}

function getNextValidScheduleDate(startDateStr) {
  let cur = startDateStr || (typeof getTodayDateStr === 'function' ? getTodayDateStr() : new Date().toISOString().split('T')[0]);
  let count = 0;
  while (count < 60) {
    const check = checkScheduleDateBlock(cur);
    if (!check.isBlocked) {
      return cur;
    }
    cur = getTomorrowDateStr(cur);
    count++;
  }
  return cur;
}

// ============================================================================
// LOGIKA CUTOFF JAM 20.00 WIB & VALIDASI ATURAN TANGGAL SCHEDULE INBOUND
// Aturan:
// 1. Tidak bisa input / drag & drop / reschedule ke hari yang sedang berjalan (same-day)
// 2. Tidak bisa input / drag & drop / reschedule ke tanggal lampau (past date)
// 3. Batas waktu pembuatan / pemindahan jadwal: pukul 20.00 WIB (8 malam)
//    - Sebelum 20.00 WIB (< 20.00): jadwal tercepat adalah H+1 (hari esok)
//    - Mulai 20.00 WIB (>= 20.00): H+1 ditutup, jadwal tercepat bergeser ke H+2 (lusa)
// 4. Jika tanggal tercepat jatuh pada Hari Minggu atau Hari Libur Nasional,
//    otomatis melompat (skip) ke hari kerja operasional berikutnya.
// ============================================================================
const SCHEDULE_CUTOFF_HOUR = 20; // 20.00 WIB (Jam 8 Malam)
const SCHEDULE_CUTOFF_MINUTE = 0;

function parseScheduleTimeContext(nowInput = new Date()) {
  let dateObj;
  let hour = 0;
  let minute = 0;

  if (nowInput instanceof Date && !isNaN(nowInput.getTime())) {
    dateObj = new Date(nowInput.getTime());
    hour = dateObj.getHours();
    minute = dateObj.getMinutes();
  } else if (typeof nowInput === 'object' && nowInput !== null) {
    const rawDateStr = nowInput.dateStr || nowInput.date || (typeof getTodayDateStr === 'function' ? getTodayDateStr() : new Date().toISOString().split('T')[0]);
    const parts = String(rawDateStr).trim().split('-');
    if (parts.length === 3) {
      dateObj = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    } else {
      dateObj = new Date();
    }
    if (nowInput.timeStr) {
      const tParts = String(nowInput.timeStr).trim().split(':');
      hour = parseInt(tParts[0], 10) || 0;
      minute = parseInt(tParts[1], 10) || 0;
    } else {
      hour = typeof nowInput.hour === 'number' ? nowInput.hour : (nowInput.hours || 0);
      minute = typeof nowInput.minute === 'number' ? nowInput.minute : (nowInput.minutes || 0);
    }
  } else if (typeof nowInput === 'string') {
    const trimmed = nowInput.trim();
    if (trimmed.includes('T') || trimmed.includes(' ')) {
      const sep = trimmed.includes('T') ? 'T' : ' ';
      const [dPart, tPart] = trimmed.split(sep);
      const parts = dPart.split('-');
      dateObj = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      if (tPart) {
        const tParts = tPart.split(':');
        hour = parseInt(tParts[0], 10) || 0;
        minute = parseInt(tParts[1], 10) || 0;
      }
    } else {
      const parts = trimmed.split('-');
      if (parts.length === 3) {
        dateObj = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      } else {
        dateObj = new Date();
      }
      hour = 0;
      minute = 0;
    }
  } else {
    dateObj = new Date();
    hour = dateObj.getHours();
    minute = dateObj.getMinutes();
  }

  const ymd = formatDateYmd(dateObj);
  // Cutoff jam 20.00 WIB: sebelum 20:00 = false, mulai 20:00 = true
  const isAfterCutoff = (hour > SCHEDULE_CUTOFF_HOUR) || (hour === SCHEDULE_CUTOFF_HOUR && minute >= SCHEDULE_CUTOFF_MINUTE);

  return { dateObj, ymd, hour, minute, isAfterCutoff };
}

function getEarliestAllowedScheduleDate(nowInput = new Date()) {
  const ctx = parseScheduleTimeContext(nowInput);
  // Jika sebelum cutoff (< 20:00), tanggal awal yang diperiksa adalah H+1 (esok)
  // Jika setelah cutoff (>= 20:00), H+1 sudah ditutup, maka tanggal awal yang diperiksa adalah H+2 (lusa)
  const initialDaysToAdd = ctx.isAfterCutoff ? 2 : 1;

  let candidateDate = new Date(ctx.dateObj.getFullYear(), ctx.dateObj.getMonth(), ctx.dateObj.getDate() + initialDaysToAdd);
  let candidateYmd = formatDateYmd(candidateDate);

  // Periksa apakah candidateDate diblokir (hari Minggu atau Libur Nasional)
  let guard = 0;
  while (guard < 60) {
    const blockCheck = checkScheduleDateBlock(candidateYmd);
    if (!blockCheck.isBlocked) {
      return candidateYmd;
    }
    candidateDate.setDate(candidateDate.getDate() + 1);
    candidateYmd = formatDateYmd(candidateDate);
    guard++;
  }

  return candidateYmd;
}

function validateScheduleTargetDate(targetDateYmd, nowInput = new Date()) {
  const targetStr = String(targetDateYmd || '').trim();
  if (!targetStr) {
    return {
      isValid: false,
      code: 'EMPTY_DATE',
      message: 'Tanggal kedatangan jadwal inbound wajib diisi!',
      earliestAllowedDate: getEarliestAllowedScheduleDate(nowInput)
    };
  }

  // Validasi format tanggal YYYY-MM-DD
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  if (!datePattern.test(targetStr)) {
    return {
      isValid: false,
      code: 'INVALID_FORMAT',
      message: 'Format tanggal kedatangan tidak valid (harus YYYY-MM-DD)!',
      earliestAllowedDate: getEarliestAllowedScheduleDate(nowInput)
    };
  }

  const parts = targetStr.split('-');
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  const testDate = new Date(y, m - 1, d);
  if (isNaN(testDate.getTime()) || testDate.getFullYear() !== y || testDate.getMonth() !== (m - 1) || testDate.getDate() !== d) {
    return {
      isValid: false,
      code: 'INVALID_DATE',
      message: 'Tanggal kalender yang dimasukkan tidak valid!',
      earliestAllowedDate: getEarliestAllowedScheduleDate(nowInput)
    };
  }

  const ctx = parseScheduleTimeContext(nowInput);
  const todayYmd = ctx.ymd;
  const earliestAllowed = getEarliestAllowedScheduleDate(nowInput);
  const fmt = (d) => (typeof formatIndonesianDateDisplay === 'function' ? (formatIndonesianDateDisplay(d) || d) : d);

  // 1. Tanggal lampau (sebelum hari ini)
  if (targetStr < todayYmd) {
    return {
      isValid: false,
      code: 'PAST_DATE',
      message: `Tanggal yang dipilih (${fmt(targetStr)}) sudah lewat! Tidak dapat membuat, memindahkan, atau mereschedule jadwal ke tanggal lampau.`,
      earliestAllowedDate: earliestAllowed,
      isPast: true
    };
  }

  // 2. Hari berjalan (same-day / hari ini)
  if (targetStr === todayYmd) {
    return {
      isValid: false,
      code: 'SAME_DAY',
      message: `Jadwal inbound tidak dapat dibuat atau dipindahkan ke hari yang sedang berjalan (${fmt(todayYmd)})! Tanggal tercepat yang diizinkan adalah ${fmt(earliestAllowed)}.`,
      earliestAllowedDate: earliestAllowed,
      isSameDay: true
    };
  }

  // 3. Batas waktu cutoff jam 20.00 WIB (H+1 ditutup jika >= 20.00)
  if (targetStr < earliestAllowed) {
    const tomorrowYmd = getTomorrowDateStr(todayYmd);
    const isTomorrow = (targetStr === tomorrowYmd);
    return {
      isValid: false,
      code: 'PAST_CUTOFF',
      message: isTomorrow && ctx.isAfterCutoff
        ? `Batas waktu cutoff pukul 20.00 WIB telah terlewati! Pendaftaran jadwal untuk besok (${fmt(tomorrowYmd)}) telah ditutup. Tanggal tercepat berikutnya yang diizinkan adalah ${fmt(earliestAllowed)}.`
        : `Tanggal yang dipilih (${fmt(targetStr)}) tidak memenuhi syarat cutoff operasional! Tanggal tercepat yang diizinkan adalah ${fmt(earliestAllowed)}.`,
      earliestAllowedDate: earliestAllowed,
      isPastCutoff: true
    };
  }

  // 4. Hari Minggu atau Hari Libur Nasional
  const blockCheck = checkScheduleDateBlock(targetStr);
  if (blockCheck.isBlocked) {
    return {
      isValid: false,
      code: blockCheck.type || 'BLOCKED_DATE',
      message: `Tanggal yang dipilih (${fmt(targetStr)}) adalah ${blockCheck.reason}. Gudang libur/tutup operasional dan tidak menerima jadwal inbound.`,
      earliestAllowedDate: earliestAllowed,
      isBlockedHoliday: true,
      reason: blockCheck.reason
    };
  }

  return {
    isValid: true,
    code: 'VALID',
    message: 'Tanggal jadwal inbound valid dan sesuai operasional gudang.',
    earliestAllowedDate: earliestAllowed
  };
}

function handleScheduleInputDateChange(val) {
  const dateStr = String(val || '').trim();
  const warnEl = getEl('inputScheduleDateWarning');
  const btnSubmit = getEl('btnSubmitSchedule');
  if (!dateStr) {
    if (warnEl) {
      warnEl.classList.add('hidden');
      warnEl.innerHTML = '';
    }
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.classList.remove('opacity-50', 'cursor-not-allowed');
    }
    return;
  }
  const check = validateScheduleTargetDate(dateStr);
  if (!check.isValid) {
    if (warnEl) {
      warnEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation mr-1.5 text-rose-600"></i><strong class="text-rose-700">Tanggal Dilarang:</strong> ${check.message} Silakan pilih tanggal mulai <strong>${formatIndonesianDateDisplay(check.earliestAllowedDate)}</strong>.`;
      warnEl.classList.remove('hidden');
    }
    if (btnSubmit) {
      btnSubmit.disabled = true;
      btnSubmit.classList.add('opacity-50', 'cursor-not-allowed');
    }
  } else {
    if (warnEl) {
      warnEl.classList.add('hidden');
      warnEl.innerHTML = '';
    }
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.classList.remove('opacity-50', 'cursor-not-allowed');
    }
  }
}

function handleScheduleRescheduleDateChange(val) {
  const dateStr = String(val || '').trim();
  const warnEl = getEl('schedModalRescheduleDateWarning');
  const btnConfirm = getEl('btnConfirmReschedule');
  if (!dateStr) {
    if (warnEl) {
      warnEl.classList.add('hidden');
      warnEl.innerHTML = '';
    }
    if (btnConfirm) {
      btnConfirm.disabled = false;
      btnConfirm.classList.remove('opacity-50', 'cursor-not-allowed');
    }
    return;
  }
  const check = validateScheduleTargetDate(dateStr);
  if (!check.isValid) {
    if (warnEl) {
      warnEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation mr-1.5 text-rose-600"></i><strong class="text-rose-700">Reschedule Dilarang:</strong> ${check.message}`;
      warnEl.classList.remove('hidden');
    }
    if (btnConfirm) {
      btnConfirm.disabled = true;
      btnConfirm.classList.add('opacity-50', 'cursor-not-allowed');
    }
  } else {
    if (warnEl) {
      warnEl.classList.add('hidden');
      warnEl.innerHTML = '';
    }
    if (btnConfirm) {
      btnConfirm.disabled = false;
      btnConfirm.classList.remove('opacity-50', 'cursor-not-allowed');
    }
  }
}

// ============================================================================
// HELPER PERIODE KALENDER: KONVERSI ISO WEEK & DATE / MONTH
// ============================================================================
function getWeekStringFromDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (isNaN(d.getTime())) return '';
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  // Kamis di minggu berjalan menentukan tahun ISO
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function getDateFromWeekString(weekStr) {
  if (!weekStr) return null;
  const str = String(weekStr).trim();
  if (!str.includes('-W')) {
    return str;
  }
  const parts = str.split('-W');
  if (parts.length !== 2) return null;
  const year = parseInt(parts[0], 10);
  const week = parseInt(parts[1], 10);
  if (isNaN(year) || isNaN(week)) return null;
  // 4 Januari selalu berada di minggu pertama (ISO week 1)
  const simple = new Date(Date.UTC(year, 0, 4));
  const dayOfWeek = simple.getUTCDay() || 7;
  simple.setUTCDate(simple.getUTCDate() - dayOfWeek + 1 + (week - 1) * 7);
  const y = simple.getUTCFullYear();
  const m = String(simple.getUTCMonth() + 1).padStart(2, '0');
  const d = String(simple.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function syncScheduleCalendarJumpInput(focusDate, mode) {
  const jumpDateEl = getEl('scheduleCalendarJumpDate');
  const labelEl = getEl('labelScheduleCalendarJumpDate');
  const iconEl = getEl('iconScheduleCalendarJumpDate');
  if (!jumpDateEl) return;

  const focus = focusDate || scheduleCalendarFocusDate || getTodayDateStr();
  const currentMode = mode || scheduleCalendarMode || 'WEEKLY';

  if (currentMode === 'DAILY') {
    if (labelEl) labelEl.textContent = 'Pilih Tanggal:';
    if (iconEl) iconEl.className = 'fa-regular fa-calendar-check text-indigo-600 text-xs';
    if (jumpDateEl.type !== 'date') {
      try { jumpDateEl.type = 'date'; } catch (e) {}
    }
    jumpDateEl.title = 'Pilih Tanggal (Harian)';
    jumpDateEl.value = focus;
  } else if (currentMode === 'WEEKLY') {
    if (labelEl) labelEl.textContent = 'Pilih Minggu:';
    if (iconEl) iconEl.className = 'fa-solid fa-calendar-week text-indigo-600 text-xs';
    if (jumpDateEl.type !== 'week') {
      try { jumpDateEl.type = 'week'; } catch (e) {}
    }
    jumpDateEl.title = 'Pilih Minggu (Mingguan)';
    jumpDateEl.value = getWeekStringFromDate(focus);
  } else {
    // MONTHLY
    if (labelEl) labelEl.textContent = 'Pilih Bulan:';
    if (iconEl) iconEl.className = 'fa-solid fa-calendar-days text-indigo-600 text-xs';
    if (jumpDateEl.type !== 'month') {
      try { jumpDateEl.type = 'month'; } catch (e) {}
    }
    jumpDateEl.title = 'Pilih Bulan (Bulanan)';
    jumpDateEl.value = focus.slice(0, 7);
  }
}

// ============================================================================
// MONITORING SCHEDULE INBOUND: KALENDER INTERAKTIF (DAILY / WEEKLY / MONTHLY)
// ============================================================================
function updateScheduleCalendarNavContext() {
  const btnCurrent = getEl('btnCalNavCurrent');
  const textCurrent = getEl('textCalNavCurrent');
  const iconCurrent = getEl('iconCalNavCurrent');
  const btnPrev = getEl('btnCalNavPrev');
  const btnNext = getEl('btnCalNavNext');

  const todayStr = getTodayDateStr();
  const focus = scheduleCalendarFocusDate || todayStr;

  syncScheduleCalendarJumpInput(focus, scheduleCalendarMode);

  if (scheduleCalendarMode === 'DAILY') {
    const isToday = (focus === todayStr);
    if (textCurrent) textCurrent.textContent = isToday ? 'Hari Ini' : 'Ke Hari Ini';
    if (iconCurrent) iconCurrent.className = 'fa-solid fa-calendar-day ' + (isToday ? 'text-indigo-600' : 'text-amber-600');
    if (btnPrev) btnPrev.title = '1 Hari Sebelumnya (Kemarin)';
    if (btnNext) btnNext.title = '1 Hari Berikutnya (Besok)';
    if (btnCurrent) {
      btnCurrent.className = isToday
        ? 'px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-[#1d236e] font-extrabold text-xs transition cursor-pointer flex items-center gap-1.5'
        : 'px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-extrabold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-2xs';
    }
  } else if (scheduleCalendarMode === 'WEEKLY') {
    const focusMonday = formatDateYmd(getMondayOfWeek(focus));
    const todayMonday = formatDateYmd(getMondayOfWeek(todayStr));
    const isThisWeek = (focusMonday === todayMonday);
    if (textCurrent) textCurrent.textContent = isThisWeek ? 'Minggu Ini' : 'Ke Minggu Ini';
    if (iconCurrent) iconCurrent.className = 'fa-solid fa-calendar-week ' + (isThisWeek ? 'text-indigo-600' : 'text-amber-600');
    if (btnPrev) btnPrev.title = '1 Minggu Sebelumnya (7 Hari)';
    if (btnNext) btnNext.title = '1 Minggu Berikutnya (7 Hari)';
    if (btnCurrent) {
      btnCurrent.className = isThisWeek
        ? 'px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-[#1d236e] font-extrabold text-xs transition cursor-pointer flex items-center gap-1.5'
        : 'px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-extrabold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-2xs';
    }
  } else {
    // MONTHLY
    const isThisMonth = (focus.slice(0, 7) === todayStr.slice(0, 7));
    if (textCurrent) textCurrent.textContent = isThisMonth ? 'Bulan Ini' : 'Ke Bulan Ini';
    if (iconCurrent) iconCurrent.className = 'fa-solid fa-calendar-days ' + (isThisMonth ? 'text-indigo-600' : 'text-amber-600');
    if (btnPrev) btnPrev.title = '1 Bulan Sebelumnya';
    if (btnNext) btnNext.title = '1 Bulan Berikutnya';
    if (btnCurrent) {
      btnCurrent.className = isThisMonth
        ? 'px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-[#1d236e] font-extrabold text-xs transition cursor-pointer flex items-center gap-1.5'
        : 'px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-extrabold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-2xs';
    }
  }
}

function syncScheduleCalendarModeButtons() {
  ['DAILY', 'WEEKLY', 'MONTHLY'].forEach(m => {
    const btn = getEl(`btnCalMode_${m}`);
    if (!btn) return;
    const base = 'w-full justify-center h-[30px] sm:h-auto px-1.5 sm:px-3.5 py-1 sm:py-2 rounded-lg sm:rounded-xl font-extrabold text-[11px] sm:text-xs transition flex items-center gap-1 sm:gap-1.5 cursor-pointer active:scale-95';
    if (m === scheduleCalendarMode) {
      btn.className = `${base} bg-[#1d236e] text-white shadow-sm`;
    } else {
      btn.className = `${base} bg-white text-slate-700 hover:bg-indigo-50 border border-slate-200`;
    }
  });
}

function setScheduleCalendarMode(mode) {
  _scheduleCalendarUserPickedMode = true;
  const validModes = ['DAILY', 'WEEKLY', 'MONTHLY'];
  scheduleCalendarMode = validModes.includes(mode) ? mode : 'WEEKLY';

  syncScheduleCalendarModeButtons();
  updateScheduleCalendarNavContext();
  renderScheduleCalendarView();
}

function selectMobileScheduleFocusDate(dateStr) {
  if (!dateStr) return;
  scheduleCalendarFocusDate = dateStr;
  updateScheduleCalendarNavContext();
  renderScheduleCalendarView();
}

function initScheduleGridSwipeGesture() {
  const container = getEl('scheduleCalendarGridContainer');
  if (!container || _scheduleGridSwipeBound) return;
  _scheduleGridSwipeBound = true;

  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let skipSwipe = false;

  container.addEventListener('touchstart', (e) => {
    if (!e.touches || e.touches.length !== 1) return;
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function' && !window.matchMedia('(max-width: 640px)').matches) {
      skipSwipe = true;
      return;
    }
    skipSwipe = Boolean(e.target && e.target.closest && e.target.closest('.overflow-x-auto'));
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    startTime = Date.now();
  }, { passive: true });

  container.addEventListener('touchend', (e) => {
    if (skipSwipe || !e.changedTouches || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - startX;
    const dy = e.changedTouches[0].clientY - startY;
    const elapsed = Date.now() - startTime;
    if (elapsed > 750 || Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    navigateScheduleCalendar(dx < 0 ? 1 : -1);
  }, { passive: true });
}

function navigateScheduleCalendar(direction) {
  if (!scheduleCalendarFocusDate) {
    scheduleCalendarFocusDate = getTodayDateStr();
  }
  if (direction === 'TODAY' || direction === 0) {
    scheduleCalendarFocusDate = getTodayDateStr();
  } else if (direction === 'TOMORROW') {
    scheduleCalendarFocusDate = getTomorrowDateStr();
  } else {
    const delta = (direction === 'NEXT' || direction === 1) ? 1 : -1;
    const d = new Date(`${scheduleCalendarFocusDate}T00:00:00`);
    if (scheduleCalendarMode === 'DAILY') {
      d.setDate(d.getDate() + delta);
    } else if (scheduleCalendarMode === 'WEEKLY') {
      d.setDate(d.getDate() + delta * 7);
    } else {
      d.setMonth(d.getMonth() + delta);
    }
    scheduleCalendarFocusDate = formatDateYmd(d);
  }

  updateScheduleCalendarNavContext();
  renderScheduleCalendarView();
}

function handleScheduleCalendarJumpDate(dateVal) {
  if (!dateVal) return;
  const val = String(dateVal).trim();
  if (scheduleCalendarMode === 'WEEKLY') {
    if (val.includes('-W')) {
      const mon = getDateFromWeekString(val);
      if (mon) scheduleCalendarFocusDate = mon;
      else scheduleCalendarFocusDate = val;
    } else {
      const mon = getMondayOfWeek(val);
      scheduleCalendarFocusDate = formatDateYmd(mon);
    }
  } else if (scheduleCalendarMode === 'MONTHLY') {
    if (val.length === 7) {
      scheduleCalendarFocusDate = `${val}-01`;
    } else {
      scheduleCalendarFocusDate = val;
    }
  } else {
    // DAILY
    scheduleCalendarFocusDate = val;
  }
  updateScheduleCalendarNavContext();
  renderScheduleCalendarView();
}

function selectCalendarDateAndOpenDaily(dateStr) {
  if (!dateStr) return;
  scheduleCalendarFocusDate = dateStr;
  setScheduleCalendarMode('DAILY');
}

function renderScheduleCalendarStatusFilterBar(scopeRecords = []) {
  const bar = getEl('scheduleCalendarStatusFilterBar');
  if (!bar) return;

  const counts = {
    ALL: scopeRecords.length,
    'Belum Datang': 0,
    'Sudah di Gudang': 0,
    'Sedang Bongkar': 0,
    'Selesai Bongkar': 0,
    Done: 0,
    Reschedule: 0,
    'Ada di Jadwal': 0,
    'Tidak Ada di Jadwal': 0,
    'Diluar Jadwal': 0
  };

  scopeRecords.forEach(item => {
    if (!item) return;
    if (item.isOutOfSchedule || String(item.status || '').toLowerCase() === 'diluar jadwal' || String(item.status || '').toLowerCase() === 'tidak ada di jadwal') {
      counts['Tidak Ada di Jadwal'] += 1;
      counts['Diluar Jadwal'] += 1;
    } else {
      counts['Ada di Jadwal'] += 1;
    }
    const bSt = getScheduleBongkarStatus(item);
    const meta = getScheduleStatusMeta(bSt);
    if (counts.hasOwnProperty(meta.label)) {
      counts[meta.label] += 1;
    } else {
      counts['Belum Datang'] += 1;
    }
  });

  const activeKey = scheduleCalendarActiveStatusFilter || 'ALL';
  const activeCfg = SCHEDULE_STATUS_FILTER_CONFIG.find(c => c.key === activeKey || c.aliasKey === activeKey) || SCHEDULE_STATUS_FILTER_CONFIG[0];
  const activeCount = counts[activeKey] ?? counts[activeCfg.key] ?? 0;

  const activeBadgeClass = (activeKey === 'ALL')
    ? 'bg-indigo-100 text-[#1d236e] font-black'
    : (activeKey === 'Ada di Jadwal'
        ? 'bg-blue-100 text-blue-900 font-black'
        : ((activeKey === 'Tidak Ada di Jadwal' || activeKey === 'Diluar Jadwal')
            ? 'bg-amber-100 text-amber-900 font-black'
            : (activeKey === 'Done'
                ? 'bg-emerald-100 text-emerald-900 font-black'
                : (activeKey === 'Sedang Bongkar'
                    ? 'bg-amber-100 text-amber-900 font-black'
                    : (activeKey === 'Selesai Bongkar'
                        ? 'bg-purple-100 text-purple-900 font-black'
                        : (activeKey === 'Sudah di Gudang'
                            ? 'bg-sky-100 text-sky-900 font-black'
                            : (activeKey === 'Belum Datang'
                                ? 'bg-rose-100 text-rose-900 font-black'
                                : 'bg-slate-200 text-slate-800 font-black')))))));

  const itemsHtml = SCHEDULE_STATUS_FILTER_CONFIG.map(cfg => {
    const isSelected = (activeKey === cfg.key || activeKey === cfg.aliasKey);
    const count = counts[cfg.key] ?? counts[cfg.aliasKey] ?? 0;
    const itemActiveBg = isSelected
      ? 'bg-indigo-50/90 text-[#1d236e] font-black border border-indigo-200/80 shadow-2xs'
      : 'text-slate-700 hover:bg-slate-50 border border-transparent font-bold';
    const badgeClass = isSelected
      ? 'bg-[#1d236e] text-white font-black'
      : 'bg-slate-100 text-slate-700 font-extrabold border border-slate-200/80';

    return `
      <button type="button" onclick="setScheduleCalendarStatusFilter('${cfg.key}')"
        class="w-full px-3 py-2 rounded-xl transition flex items-center justify-between gap-2 cursor-pointer text-left ${itemActiveBg}">
        <div class="flex items-center gap-2 min-w-0">
          ${cfg.key === 'ALL'
            ? `<i class="fa-solid ${cfg.icon} text-xs text-[#1d236e]"></i>`
            : (cfg.key === 'Ada di Jadwal'
                ? `<i class="fa-solid fa-calendar-check text-xs text-blue-600"></i>`
                : ((cfg.key === 'Tidak Ada di Jadwal' || cfg.key === 'Diluar Jadwal')
                    ? `<i class="fa-solid fa-triangle-exclamation text-xs text-amber-500"></i>`
                    : `<span class="w-2.5 h-2.5 rounded-full ${cfg.dotClass} shrink-0"></span>`))}
          <span class="text-xs truncate">${cfg.label}</span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <span class="font-mono text-xs px-2 py-0.5 rounded-md ${badgeClass}">${count}</span>
          ${isSelected ? '<i class="fa-solid fa-check text-xs text-indigo-600 ml-0.5"></i>' : ''}
        </div>
      </button>
    `;
  }).join('');

  bar.innerHTML = `
    <div class="relative inline-block text-left w-full sm:w-auto">
      <div class="flex items-center gap-1.5">
        <button type="button" onclick="toggleScheduleCalendarStatusDropdown(event)"
          id="scheduleCalendarStatusDropdownTrigger"
          title="Filter Status Jadwal Kalender (${activeCfg.label})"
          class="w-full sm:w-64 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 hover:border-indigo-400 transition flex items-center justify-between gap-2 cursor-pointer shadow-2xs select-none">
          <div class="flex items-center gap-2 min-w-0">
            ${activeKey === 'ALL'
              ? `<i class="fa-solid ${activeCfg.icon} text-xs text-[#1d236e]"></i>`
              : (activeKey === 'Ada di Jadwal'
                  ? `<i class="fa-solid fa-calendar-check text-xs text-blue-600"></i>`
                  : ((activeKey === 'Tidak Ada di Jadwal' || activeKey === 'Diluar Jadwal')
                      ? `<i class="fa-solid fa-triangle-exclamation text-xs text-amber-500"></i>`
                      : `<span class="w-2.5 h-2.5 rounded-full ${activeCfg.dotClass} shrink-0"></span>`))}
            <span class="font-extrabold text-xs text-slate-800 truncate">${activeCfg.label}</span>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <span class="font-mono font-black text-xs px-2 py-0.5 rounded-full ${activeBadgeClass}">${activeCount}</span>
            <i id="scheduleCalendarStatusDropdownChevron" class="fa-solid fa-chevron-down text-[11px] text-slate-400 transition-transform duration-200"></i>
          </div>
        </button>

        ${activeKey !== 'ALL' ? `
          <button type="button" onclick="event.stopPropagation(); setScheduleCalendarStatusFilter('ALL')"
            title="Reset Filter ke Semua Status"
            class="w-8 h-8 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 flex items-center justify-center transition cursor-pointer shadow-2xs shrink-0">
            <i class="fa-solid fa-xmark text-xs"></i>
          </button>
        ` : ''}
      </div>

      <div id="scheduleCalendarStatusDropdownMenu" class="hidden absolute right-0 top-full mt-1.5 w-full sm:w-72 bg-white rounded-2xl border border-slate-200 shadow-xl p-2 z-50 transition">
        <div class="px-2.5 py-1.5 border-b border-slate-100 mb-1 flex items-center justify-between text-[10px] font-black uppercase text-slate-400 tracking-wider">
          <span>Pilih Status Jadwal</span>
          <span class="text-indigo-600 font-bold">${counts.ALL} Total</span>
        </div>
        <div class="space-y-1 max-h-72 overflow-y-auto pr-0.5">
          ${itemsHtml}
        </div>
      </div>
    </div>
  `;
}

function toggleScheduleCalendarStatusDropdown(e) {
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  const menu = getEl('scheduleCalendarStatusDropdownMenu');
  const chevron = getEl('scheduleCalendarStatusDropdownChevron');
  if (!menu) return;
  const isHidden = menu.classList.contains('hidden');
  if (isHidden) {
    menu.classList.remove('hidden');
    if (chevron) chevron.classList.add('rotate-180');
  } else {
    menu.classList.add('hidden');
    if (chevron) chevron.classList.remove('rotate-180');
  }
}

function closeScheduleCalendarStatusDropdown() {
  const menu = getEl('scheduleCalendarStatusDropdownMenu');
  const chevron = getEl('scheduleCalendarStatusDropdownChevron');
  if (menu) menu.classList.add('hidden');
  if (chevron) chevron.classList.remove('rotate-180');
}

function renderScheduleTableStatusFilterBar(scopeRecords = []) {
  const bar = getEl('scheduleTableStatusFilterBar');
  if (!bar) return;

  const counts = {
    ALL: scopeRecords.length,
    'Belum Datang': 0,
    'Sudah di Gudang': 0,
    'Sedang Bongkar': 0,
    'Selesai Bongkar': 0,
    Done: 0,
    Reschedule: 0,
    'Ada di Jadwal': 0,
    'Tidak Ada di Jadwal': 0,
    'Diluar Jadwal': 0
  };

  scopeRecords.forEach(item => {
    if (!item) return;
    if (item.isOutOfSchedule || String(item.status || '').toLowerCase() === 'diluar jadwal' || String(item.status || '').toLowerCase() === 'tidak ada di jadwal') {
      counts['Tidak Ada di Jadwal'] += 1;
      counts['Diluar Jadwal'] += 1;
    } else {
      counts['Ada di Jadwal'] += 1;
    }
    const bSt = getScheduleBongkarStatus(item);
    const meta = getScheduleStatusMeta(bSt);
    if (counts.hasOwnProperty(meta.label)) {
      counts[meta.label] += 1;
    } else {
      counts['Belum Datang'] += 1;
    }
  });

  const activeKey = scheduleTableActiveStatusFilter || 'ALL';
  const activeCfg = SCHEDULE_STATUS_FILTER_CONFIG.find(c => c.key === activeKey || c.aliasKey === activeKey) || SCHEDULE_STATUS_FILTER_CONFIG[0];
  const activeCount = counts[activeKey] ?? counts[activeCfg.key] ?? 0;

  const activeBadgeClass = (activeKey === 'ALL')
    ? 'bg-indigo-100 text-[#1d236e] font-black'
    : (activeKey === 'Ada di Jadwal'
        ? 'bg-blue-100 text-blue-900 font-black'
        : ((activeKey === 'Tidak Ada di Jadwal' || activeKey === 'Diluar Jadwal')
            ? 'bg-amber-100 text-amber-900 font-black'
            : (activeKey === 'Done'
                ? 'bg-emerald-100 text-emerald-900 font-black'
                : (activeKey === 'Sedang Bongkar'
                    ? 'bg-amber-100 text-amber-900 font-black'
                    : (activeKey === 'Selesai Bongkar'
                        ? 'bg-purple-100 text-purple-900 font-black'
                        : (activeKey === 'Sudah di Gudang'
                            ? 'bg-sky-100 text-sky-900 font-black'
                            : (activeKey === 'Belum Datang'
                                ? 'bg-rose-100 text-rose-900 font-black'
                                : 'bg-slate-200 text-slate-800 font-black')))))));

  const itemsHtml = SCHEDULE_STATUS_FILTER_CONFIG.map(cfg => {
    const isSelected = (activeKey === cfg.key || activeKey === cfg.aliasKey);
    const count = counts[cfg.key] ?? counts[cfg.aliasKey] ?? 0;
    const itemActiveBg = isSelected
      ? 'bg-indigo-50/90 text-[#1d236e] font-black border border-indigo-200/80 shadow-2xs'
      : 'text-slate-700 hover:bg-slate-50 border border-transparent font-bold';
    const badgeClass = isSelected
      ? 'bg-[#1d236e] text-white font-black'
      : 'bg-slate-100 text-slate-700 font-extrabold border border-slate-200/80';

    return `
      <button type="button" onclick="setScheduleTableStatusFilter('${cfg.key}')"
        class="w-full px-3 py-2 rounded-xl transition flex items-center justify-between gap-2 cursor-pointer text-left ${itemActiveBg}">
        <div class="flex items-center gap-2 min-w-0">
          ${cfg.key === 'ALL'
            ? `<i class="fa-solid ${cfg.icon} text-xs text-[#1d236e]"></i>`
            : (cfg.key === 'Ada di Jadwal'
                ? `<i class="fa-solid fa-calendar-check text-xs text-blue-600"></i>`
                : ((cfg.key === 'Tidak Ada di Jadwal' || cfg.key === 'Diluar Jadwal')
                    ? `<i class="fa-solid fa-triangle-exclamation text-xs text-amber-500"></i>`
                    : `<span class="w-2.5 h-2.5 rounded-full ${cfg.dotClass} shrink-0"></span>`))}
          <span class="text-xs truncate">${cfg.label}</span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <span class="font-mono text-xs px-2 py-0.5 rounded-md ${badgeClass}">${count}</span>
          ${isSelected ? '<i class="fa-solid fa-check text-xs text-indigo-600 ml-0.5"></i>' : ''}
        </div>
      </button>
    `;
  }).join('');

  bar.innerHTML = `
    <div class="relative inline-block text-left w-full">
      <div class="flex items-center gap-1.5">
        <button type="button" onclick="toggleScheduleTableStatusDropdown(event)"
          id="scheduleTableStatusDropdownTrigger"
          title="Filter Status Jadwal Tabel (${activeCfg.label})"
          class="w-full px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 hover:border-indigo-400 transition flex items-center justify-between gap-2 cursor-pointer shadow-2xs select-none">
          <div class="flex items-center gap-2 min-w-0">
            ${activeKey === 'ALL'
              ? `<i class="fa-solid ${activeCfg.icon} text-xs text-[#1d236e]"></i>`
              : (activeKey === 'Ada di Jadwal'
                  ? `<i class="fa-solid fa-calendar-check text-xs text-blue-600"></i>`
                  : ((activeKey === 'Tidak Ada di Jadwal' || activeKey === 'Diluar Jadwal')
                      ? `<i class="fa-solid fa-triangle-exclamation text-xs text-amber-500"></i>`
                      : `<span class="w-2.5 h-2.5 rounded-full ${activeCfg.dotClass} shrink-0"></span>`))}
            <span class="font-extrabold text-xs text-slate-800 truncate">${activeCfg.label}</span>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <span class="font-mono font-black text-xs px-2 py-0.5 rounded-full ${activeBadgeClass}">${activeCount}</span>
            <i id="scheduleTableStatusDropdownChevron" class="fa-solid fa-chevron-down text-[11px] text-slate-400 transition-transform duration-200"></i>
          </div>
        </button>

        ${activeKey !== 'ALL' ? `
          <button type="button" onclick="event.stopPropagation(); setScheduleTableStatusFilter('ALL')"
            title="Reset Filter ke Semua Status"
            class="w-8 h-8 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 flex items-center justify-center transition cursor-pointer shadow-2xs shrink-0">
            <i class="fa-solid fa-xmark text-xs"></i>
          </button>
        ` : ''}
      </div>

      <div id="scheduleTableStatusDropdownMenu" class="hidden absolute left-0 sm:left-auto sm:right-0 top-full mt-1.5 w-full sm:w-72 bg-white rounded-2xl border border-slate-200 shadow-xl p-2 z-50 transition">
        <div class="px-2.5 py-1.5 border-b border-slate-100 mb-1 flex items-center justify-between text-[10px] font-black uppercase text-slate-400 tracking-wider">
          <span>Pilih Status Jadwal</span>
          <span class="text-indigo-600 font-bold">${counts.ALL} Total</span>
        </div>
        <div class="space-y-1 max-h-72 overflow-y-auto pr-0.5">
          ${itemsHtml}
        </div>
      </div>
    </div>
  `;
}

function toggleScheduleTableStatusDropdown(e) {
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  closeScheduleCalendarStatusDropdown();
  const menu = getEl('scheduleTableStatusDropdownMenu');
  const chevron = getEl('scheduleTableStatusDropdownChevron');
  if (!menu) return;
  const isHidden = menu.classList.contains('hidden');
  if (isHidden) {
    menu.classList.remove('hidden');
    if (chevron) chevron.classList.add('rotate-180');
  } else {
    menu.classList.add('hidden');
    if (chevron) chevron.classList.remove('rotate-180');
  }
}

function closeScheduleTableStatusDropdown() {
  const menu = getEl('scheduleTableStatusDropdownMenu');
  const chevron = getEl('scheduleTableStatusDropdownChevron');
  if (menu && !menu.classList.contains('hidden')) {
    menu.classList.add('hidden');
  }
  if (chevron) {
    chevron.classList.remove('rotate-180');
  }
}

function setScheduleTableStatusFilter(status) {
  const normStatus = (status === 'Diluar Jadwal') ? 'Tidak Ada di Jadwal' : status;
  const validStatuses = ['ALL', 'Belum Datang', 'Sudah di Gudang', 'Sedang Bongkar', 'Selesai Bongkar', 'Done', 'Reschedule', 'Ada di Jadwal', 'Tidak Ada di Jadwal', 'Diluar Jadwal'];
  const target = validStatuses.includes(normStatus) ? normStatus : 'ALL';
  scheduleTableActiveStatusFilter = target;

  const nativeSel = getEl('scheduleReportStatusFilter');
  if (nativeSel) nativeSel.value = target;

  closeScheduleTableStatusDropdown();
  renderNextDayScheduleReportTable();
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const calBar = getEl('scheduleCalendarStatusFilterBar');
    if (calBar && !calBar.contains(e.target)) {
      closeScheduleCalendarStatusDropdown();
    }
    const tblBar = getEl('scheduleTableStatusFilterBar');
    if (tblBar && !tblBar.contains(e.target)) {
      closeScheduleTableStatusDropdown();
    }
  });
}

function setScheduleCalendarStatusFilter(status) {
  const normStatus = (status === 'Diluar Jadwal') ? 'Tidak Ada di Jadwal' : status;
  const validStatuses = ['ALL', 'Belum Datang', 'Sudah di Gudang', 'Sedang Bongkar', 'Selesai Bongkar', 'Done', 'Reschedule', 'Ada di Jadwal', 'Tidak Ada di Jadwal', 'Diluar Jadwal'];
  const target = validStatuses.includes(normStatus) ? normStatus : 'ALL';
  scheduleCalendarActiveStatusFilter = target;
  scheduleActiveStatusFilter = target; // backward compatibility

  closeScheduleCalendarStatusDropdown();

  // Render ulang kalender (INDEPENDEN, tanpa mengubah tabel!)
  renderScheduleCalendarView();
}

function setScheduleStatusFilter(status) {
  setScheduleCalendarStatusFilter(status);
}

function updateTableSummaryButtonsActiveState(activeStatus) {
  // Graceful handling jika tombol summary lama tidak ada di DOM
}

function handleScheduleReportStatusFilterChange(val) {
  setScheduleTableStatusFilter(val);
}

function getMondayOfWeek(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (isNaN(d.getTime())) return new Date();
  const day = d.getDay(); // 0 Minggu .. 6 Sabtu
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.setDate(diff));
}

// ============================================================================
// ENGINE PENYATUAN JADWAL INBOUND (DB 9) & ARMADA DATANG OPERASIONAL (DB 1)
// Menampilkan semua armada yang datang. Jika tidak ada di schedule, remarks:
// "tidak ada di jadwal inbound"
// ============================================================================
function getUnifiedCalendarRecords() {
  if (typeof reconcileScheduleAndInboundRecords === 'function') {
    reconcileScheduleAndInboundRecords({ syncToCloud: false });
  }
  const scheds = Array.isArray(scheduleInboundRecords) ? scheduleInboundRecords : [];
  const records = (typeof window !== 'undefined' && Array.isArray(window.allRecords) && window.allRecords.length > 0)
    ? window.allRecords
    : (typeof allRecords !== 'undefined' && Array.isArray(allRecords) ? allRecords : []);

  const result = [];
  const matchedRecordIds = new Set();
  const matchedScheduleIds = new Set();

  // 1. Masukkan semua schedule resmi dari DB 9 (termasuk baris UNSCHED_ yang sudah diberi ASN)
  const recordMapById = new Map();
  records.forEach(rec => {
    if (rec && rec.id) recordMapById.set(String(rec.id).trim(), rec);
  });
  scheds.forEach(sch => {
    if (!sch) return;
    const isPersistedOut = Boolean(
      sch.statusJadwal === 'tidak_ada_di_schedule' ||
      String(sch.id || '').startsWith('UNSCHED_')
    );
    const linkedRec = isPersistedOut && sch.inbRecordId
      ? recordMapById.get(String(sch.inbRecordId).trim())
      : null;
    if (linkedRec) {
      const schedStatus = (typeof deriveScheduleStatusFromInbound === 'function')
        ? deriveScheduleStatusFromInbound(linkedRec)
        : (sch.status || 'Sudah di Gudang');
      const recParsedPcs = Math.max(0, Math.round(Number(String(linkedRec.totalPcs || linkedRec.pcs || sch.qtyPcs || 0).replace(/[^0-9.-]/g, '')) || 0));
      result.push({
        ...sch,
        isOutOfSchedule: true,
        recordId: String(linkedRec.id || '').trim(),
        inbRecordId: String(linkedRec.id || '').trim(),
        qtyPcs: recParsedPcs,
        totalPcs: linkedRec.totalPcs || sch.totalPcs || '',
        totalKoli: linkedRec.totalKoli || sch.totalKoli || '',
        totalPalet: linkedRec.totalPalet || sch.totalPalet || '',
        status: schedStatus,
        operationalStatus: schedStatus,
        noAntrian: linkedRec.noAntrian || sch.noAntrian || '-',
        noPolisi: linkedRec.noPolisi || sch.noPolisi || '-',
        driver: linkedRec.namaDriver || linkedRec.driver || sch.driver || '-',
        waktuMasuk: linkedRec.waktuMasuk || sch.waktuMasuk || '-',
        waktuStartUnloading: linkedRec.waktuStartUnloading || sch.waktuStartUnloading || '',
        waktuFinishUnloading: linkedRec.waktuFinishUnloading || sch.waktuFinishUnloading || '',
        waktuUploadSj: linkedRec.waktuUploadSj || sch.waktuUploadSj || '',
        waktuUploadPdfSj: linkedRec.waktuUploadPdfSj || sch.waktuUploadPdfSj || '',
        unloadingStatus: linkedRec.unloadingStatus || sch.unloadingStatus || ''
      });
      return;
    }
    result.push({
      ...sch,
      isOutOfSchedule: isPersistedOut
    });
  });

  // 2. Tandai armada operasional yang terhubung ke schedule
  records.forEach(rec => {
    if (!rec) return;
    const recId = String(rec.id || '').trim();
    const schedId = String(rec.scheduleId || '').trim();

    if (schedId && scheds.some(s => String(s.id).trim() === schedId)) {
      matchedRecordIds.add(recId);
      matchedScheduleIds.add(schedId);
      return;
    }

    if (scheds.some(s => String(s.inbRecordId || '').trim() === recId)) {
      matchedRecordIds.add(recId);
      return;
    }

    // Jika tidak ada scheduleId eksplisit, cocokkan tanggal dan nama supplier (normalized)
    const recDate = String(rec.tanggal || (rec.waktuMasuk ? rec.waktuMasuk.split(' ')[0] : '')).trim();
    const recSupp = String(rec.namaSupplier || '').trim().toUpperCase();
    const recNorm = normalizeCompareName(recSupp);

    if (recDate && (recSupp || recNorm)) {
      const match = scheds.find(s => {
        if (matchedScheduleIds.has(String(s.id).trim())) return false;
        if (String(s.tanggalKedatangan || '').trim() !== recDate) return false;
        const sNorm = normalizeCompareName(s.namaPtSupplier);
        return String(s.namaPtSupplier || '').trim().toUpperCase() === recSupp ||
               (sNorm && recNorm && (sNorm === recNorm || sNorm.includes(recNorm) || recNorm.includes(sNorm)));
      });
      if (match) {
        matchedRecordIds.add(recId);
        matchedScheduleIds.add(String(match.id).trim());
        return;
      }
    }
  });

  // 3. Untuk setiap armada yang datang tapi TIDAK ADA di schedule, tambahkan entri khusus
  records.forEach((rec, idx) => {
    if (!rec) return;
    if (typeof isArmadaRejected === 'function' && isArmadaRejected(rec)) return; // Jangan tampilkan armada ditolak di kalender jadwal
    const recId = String(rec.id || `REC-${idx}`).trim();
    if (matchedRecordIds.has(recId)) return; // sudah terdaftar di schedule

    const recDate = String(rec.tanggal || (rec.waktuMasuk ? rec.waktuMasuk.split(' ')[0] : '') || (typeof getTodayDateStr === 'function' ? getTodayDateStr() : '')).trim();
    if (!recDate) return;

    const schedStatus = (typeof deriveScheduleStatusFromInbound === 'function')
      ? deriveScheduleStatusFromInbound(rec)
      : 'Sudah di Gudang';

    const brandName = (rec.namaBrand && rec.namaBrand !== '-')
      ? rec.namaBrand
      : (rec.namaSupplier || 'Armada Masuk');

    const recParsedPcs = Math.max(0, Math.round(Number(String(rec.totalPcs || rec.pcs || 0).replace(/[^0-9.-]/g, '')) || 0));
    const outItem = {
      id: `UNSCHED_${recId}`,
      recordId: recId,
      inbRecordId: recId,
      isOutOfSchedule: true,
      tanggalKedatangan: recDate,
      tanggalPoRelease: recDate,
      namaPtSupplier: rec.namaSupplier || 'Supplier Tidak Ada di Jadwal',
      namaBrand: brandName,
      qtyPcs: recParsedPcs,
      totalPcs: rec.totalPcs || '',
      totalKoli: rec.totalKoli || '',
      totalPalet: rec.totalPalet || '',
      keterangan: 'tidak ada di jadwal inbound',
      remarks: 'tidak ada di jadwal inbound',
      status: schedStatus,
      operationalStatus: schedStatus,
      noAntrian: rec.noAntrian || '-',
      noPolisi: rec.noPolisi || '-',
      driver: rec.namaDriver || rec.driver || '-',
      waktuMasuk: rec.waktuMasuk || '-',
      waktuStartUnloading: rec.waktuStartUnloading || '',
      waktuFinishUnloading: rec.waktuFinishUnloading || '',
      waktuUploadSj: rec.waktuUploadSj || '',
      waktuUploadPdfSj: rec.waktuUploadPdfSj || '',
      fotoDokumenUnloading: rec.fotoDokumenUnloading || '',
      hasFotoDokumen: rec.hasFotoDokumen || false,
      hasFotoStart: rec.hasFotoStart || false,
      hasFotoFinish: rec.hasFotoFinish || false,
      hasFotoBarang: rec.hasFotoBarang || false,
      unloadingStatus: rec.unloadingStatus || '',
      createdBy: rec.securityMasuk || 'Security (Gate-In)',
      createdByRole: 'Security Gate',
      warehouse: 'WH BEKASI'
    };

    result.push(outItem);
  });

  return result;
}

// ============================================================================
// DRAG & DROP SCHEDULE CALENDAR CARDS (INTERACTIVE DATE RE-SCHEDULING)
// ============================================================================
let draggedScheduleId = null;
let isDraggingScheduleCard = false;

function isScheduleDraggable(item) {
  if (!item || typeof item !== 'object') return false;
  if (item.isOutOfSchedule) return false;
  if (isOriginalRescheduledHistory(item)) return false;

  // Hanya jadwal yang masih dalam status "Belum Datang"
  const stMeta = getScheduleStatusMeta(item.status);
  if (stMeta.label !== 'Belum Datang') return false;

  // Untuk hari sebelumnya atau yang sudah lewat sudah tidak bisa drag & drop lagi
  const todayStr = typeof getTodayDateStr === 'function' ? getTodayDateStr() : new Date().toISOString().split('T')[0];
  if (item.tanggalKedatangan && item.tanggalKedatangan < todayStr) {
    return false;
  }

  // Hak akses reschedule
  const canResched = typeof canCurrentUserRescheduleInbound === 'function' ? canCurrentUserRescheduleInbound() : true;
  if (!canResched) return false;

  return true;
}

function handleScheduleCardDragStart(event, scheduleId) {
  const schId = String(scheduleId || '').trim();
  const allList = typeof getUnifiedCalendarRecords === 'function' ? getUnifiedCalendarRecords() : [];
  const target = allList.find(x => String(x.id).trim() === schId) ||
                 (scheduleInboundRecords || []).find(x => String(x.id).trim() === schId);

  if (!isScheduleDraggable(target)) {
    event.preventDefault();
    return false;
  }

  draggedScheduleId = schId;
  window.isDraggingScheduleCard = true;
  isDraggingScheduleCard = true;

  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', draggedScheduleId);
  }

  const el = event.currentTarget;
  if (el) {
    setTimeout(() => {
      el.classList.add('is-dragging');
    }, 10);
  }
}

function handleScheduleCardDragEnd(event) {
  const el = event.currentTarget;
  if (el) {
    el.classList.remove('is-dragging');
  }
  document.querySelectorAll('.schedule-drop-col.drag-over').forEach(c => {
    c.classList.remove('drag-over');
  });
  setTimeout(() => {
    isDraggingScheduleCard = false;
    window.isDraggingScheduleCard = false;
    draggedScheduleId = null;
  }, 120);
}

function handleScheduleDateDragOver(event, targetDateYmd) {
  event.preventDefault();

  const valCheck = typeof validateScheduleTargetDate === 'function'
    ? validateScheduleTargetDate(targetDateYmd)
    : { isValid: true };

  if (!valCheck.isValid) {
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'none';
    }
    return;
  }

  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move';
  }
  const col = event.currentTarget;
  if (col && !col.classList.contains('drag-over')) {
    col.classList.add('drag-over');
  }
}

function handleScheduleDateDragLeave(event, targetDateYmd) {
  const col = event.currentTarget;
  if (col && event.relatedTarget && !col.contains(event.relatedTarget)) {
    col.classList.remove('drag-over');
  }
}

async function handleScheduleDateDrop(event, targetDateYmd) {
  event.preventDefault();
  const col = event.currentTarget;
  if (col) col.classList.remove('drag-over');
  document.querySelectorAll('.schedule-drop-col.drag-over').forEach(c => c.classList.remove('drag-over'));

  const schId = draggedScheduleId || (event.dataTransfer ? event.dataTransfer.getData('text/plain') : '');
  if (!schId || !targetDateYmd) return;

  const valCheck = typeof validateScheduleTargetDate === 'function'
    ? validateScheduleTargetDate(targetDateYmd)
    : { isValid: true };

  if (!valCheck.isValid) {
    if (typeof showCustomToast === 'function') {
      showCustomToast(`Pindah Jadwal Ditolak: ${valCheck.message}`, false);
    } else {
      alert(`Pindah Jadwal Ditolak:\n${valCheck.message}`);
    }
    return;
  }

  const scheds = Array.isArray(scheduleInboundRecords) ? scheduleInboundRecords : [];
  const target = scheds.find(x => String(x.id).trim() === String(schId).trim());

  if (!target) {
    if (String(schId).startsWith('UNSCHED_')) {
      if (typeof showCustomToast === 'function') {
        showCustomToast('Armada tidak ada di jadwal yang sudah tiba di gudang tidak dapat dipindah tanggalnya.', false);
      }
    }
    return;
  }

  // Cek apakah jadwal memenuhi syarat: hanya yang masih dalam schedule "Belum Datang" dan belum lewat
  if (!isScheduleDraggable(target)) {
    if (typeof showCustomToast === 'function') {
      if (target.tanggalKedatangan && target.tanggalKedatangan < todayStr) {
        showCustomToast('Jadwal pada hari sebelumnya (sudah lewat) tidak bisa di-drag & drop lagi!', false);
      } else {
        showCustomToast('Hanya jadwal yang masih dalam status "Belum Datang" yang bisa di-drag & drop!', false);
      }
    }
    return;
  }

  const oldDate = target.tanggalKedatangan;
  if (oldDate === targetDateYmd) {
    return; // Tanggal sama, abaikan
  }

  const oldDisplay = formatIndonesianDateDisplay(oldDate);
  const newDisplay = formatIndonesianDateDisplay(targetDateYmd);

  // Perbarui tanggal kedatangan pada jadwal
  target.tanggalKedatangan = targetDateYmd;
  target.updatedAtMs = Date.now();

  try {
    await upsertSingleScheduleToDB9(target);

    if (typeof pushSystemNotification === 'function') {
      pushSystemNotification({
        type: 'DRAG_DROP_RESCHEDULE',
        title: 'Jadwal Dipindahkan (Drag & Drop)',
        message: `Jadwal ${target.namaPtSupplier} (${target.namaBrand}) berhasil dipindah dari ${oldDisplay} ke ${newDisplay}.`,
        icon: 'fa-arrows-split-up-and-left',
        badgeClass: 'bg-emerald-100 text-emerald-800'
      });
    }

    if (typeof showCustomToast === 'function') {
      showCustomToast(`Jadwal ${target.namaBrand || target.namaPtSupplier} berhasil dipindah ke ${newDisplay}!`, true);
    }
  } catch (err) {
    console.error('Gagal update drag-drop schedule:', err);
    if (typeof showCustomToast === 'function') {
      showCustomToast('Terjadi kendala saat memindahkan jadwal ke server!', false);
    }
  }
}

function updateMobileScheduleHeaderMeta(mobileTitleText, countVal, isRedTitle = false, hasActiveFilter = false) {
  const mobTitleEl = getEl('scheduleCalendarMobileTitle');
  if (mobTitleEl) {
    mobTitleEl.textContent = mobileTitleText || '-';
    mobTitleEl.className = `font-black text-[11.5px] truncate ${isRedTitle ? 'text-rose-600' : 'text-[#1d236e]'}`;
  }
  const mobBadgeEl = getEl('scheduleCalendarMobileCountBadge');
  if (mobBadgeEl) {
    if (Number(countVal) > 0) {
      mobBadgeEl.textContent = String(countVal);
      mobBadgeEl.classList.remove('hidden');
    } else {
      mobBadgeEl.classList.add('hidden');
    }
  }
  const filterDotEl = getEl('mobileScheduleFilterActiveDot');
  if (filterDotEl) {
    filterDotEl.classList.toggle('hidden', !hasActiveFilter);
  }
}

function renderMobileScheduleAgendaHtml(items = [], ymd = '', holiday = null) {
  const safeItems = Array.isArray(items) ? items : [];
  const holChipHtml = holiday ? `
    <div class="px-2.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold flex items-center gap-1.5">
      <i class="fa-solid fa-flag text-rose-600 text-[10px] shrink-0"></i>
      <span class="truncate">Hari Libur Nasional: ${escapeHtml(holiday.keterangan)}</span>
    </div>
  ` : '';

  if (safeItems.length === 0) {
    return `
      ${holChipHtml}
      <div class="min-h-[42px] px-3 py-2 rounded-xl bg-slate-50 border border-dashed border-slate-200 flex items-center justify-between gap-2 text-xs font-semibold text-slate-500">
        <span class="flex items-center gap-1.5">
          <i class="fa-regular fa-calendar text-slate-400 text-xs"></i>
          <span>Tidak ada jadwal</span>
        </span>
        <span class="text-[10px] text-slate-400 font-medium truncate">${formatIndonesianDateDisplay(ymd)}</span>
      </div>
    `;
  }

  return `
    ${holChipHtml}
    <div class="space-y-1.5">
      ${safeItems.map(item => {
        const bongkarStatus = getScheduleBongkarStatus(item);
        const stMeta = getScheduleStatusMeta(bongkarStatus);
        const effQty = getEffectiveScheduleQty(item);
        const safeId = schedEscapeJsAttr(item.id);
        const isOut = !!item.isOutOfSchedule;
        const pdfRec = getSchedulePdfSjRecord(item);
        const primaryCode = (item.noAntrian && item.noAntrian !== '-')
          ? `#${escapeHtml(item.noAntrian)}`
          : (item.nomorPo
              ? `PO ${escapeHtml(String(item.nomorPo).split(',')[0].trim())}`
              : formatIndonesianDateDisplay(item.tanggalPoRelease));
        const statusShort = escapeHtml(stMeta.shortLabel || stMeta.label);

        return `
          <div onclick="openScheduleDetailModal('${safeId}')"
            class="min-h-[44px] p-2 rounded-xl border ${isOut ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200 bg-white'} hover:border-[#0077d8] active:scale-[0.99] transition cursor-pointer flex items-center gap-2 shadow-2xs">
            <span class="w-1 self-stretch rounded-full ${stMeta.dotClass} shrink-0"></span>
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="font-mono text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-slate-100 text-[#1d236e] shrink-0">${primaryCode}</span>
                <span class="text-[11.5px] font-extrabold text-[#1d236e] truncate">${escapeHtml(item.namaPtSupplier)}</span>
              </div>
              <div class="flex items-center justify-between gap-2 mt-0.5">
                <span class="text-[10.5px] truncate min-w-0">
                  <strong class="text-[#0077d8] font-bold">${escapeHtml(item.namaBrand || '-')}</strong>
                  <span class="${isOut ? 'text-amber-800 font-bold' : 'text-slate-500 font-medium'}"> &bull; ${isOut ? 'Diluar Jadwal' : 'Terjadwal'}${item.noPolisi ? ` &bull; ${escapeHtml(item.noPolisi)}` : ''}</span>
                </span>
                <span class="text-[11px] font-black ${effQty.isActual ? 'text-emerald-900 font-mono' : 'text-emerald-700'} shrink-0 whitespace-nowrap">${effQty.label}</span>
              </div>
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold border ${stMeta.badgeClass} whitespace-nowrap">
                ${statusShort}
              </span>
              ${pdfRec ? `
                <button type="button" onclick="event.stopPropagation(); downloadRecordPdfSjDo('${schedEscapeJsAttr(pdfRec.id)}')"
                  title="Export File PDF SJ / PO / DO"
                  class="w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 flex items-center justify-center shrink-0 cursor-pointer transition">
                  <i class="fa-solid fa-file-pdf text-[10px]"></i>
                </button>
              ` : ''}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderScheduleCalendarView() {
  const calSec = getEl('scheduleCalendarSection');
  if (typeof canCurrentUserViewScheduleCalendar === 'function' && !canCurrentUserViewScheduleCalendar()) {
    if (calSec) calSec.classList.add('hidden');
    return;
  }
  const container = getEl('scheduleCalendarGridContainer');
  const titleEl = getEl('scheduleCalendarPeriodTitle');
  const subtitleEl = getEl('scheduleCalendarPeriodSubtitle');
  if (!container) return;
  if (calSec) calSec.classList.remove('hidden');

  const btnNewMob = getEl('btnCalNewScheduleMobile');
  if (btnNewMob) {
    const allowInputSched = typeof canCurrentUserInputScheduleInbound === 'function' ? canCurrentUserInputScheduleInbound() : true;
    btnNewMob.classList.toggle('hidden', !allowInputSched);
  }

  if (!scheduleCalendarFocusDate) {
    scheduleCalendarFocusDate = getTodayDateStr();
  }

  syncScheduleCalendarModeButtons();
  updateScheduleCalendarNavContext();

  const todayStr = getTodayDateStr();
  const tomorrowStr = getTomorrowDateStr(todayStr);
  const allList = getUnifiedCalendarRecords();
  // Filter armada yang ditolak: tidak perlu ditampilkan di kalender jadwal inbound (Daily, Weekly, Monthly)
  const nonRejectedList = allList.filter(item => !isScheduleItemRejected(item));

  const searchEl = getEl('monitorScheduleSearchInput');
  const q = searchEl ? String(searchEl.value || '').trim().toLowerCase() : '';

  // 1. Filter awal berdasarkan teks pencarian
  const searchedList = nonRejectedList.filter(item => {
    if (!item) return false;
    if (q) {
      const hay = `${item.namaPtSupplier} ${item.namaBrand} ${item.keterangan} ${item.remarks || ''} ${item.createdBy} ${item.status} ${item.noAntrian || ''} ${item.noPolisi || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const focusDateObj = new Date(`${scheduleCalendarFocusDate}T00:00:00`);
  const calYear = isNaN(focusDateObj.getTime()) ? new Date().getFullYear() : focusDateObj.getFullYear();
  loadIndonesianHolidays(calYear).catch(() => null);

  // Tentukan scope records untuk status bar kalender sesuai mode kalender aktif
  let scopeRecords = [];
  if (scheduleCalendarMode === 'DAILY') {
    scopeRecords = searchedList.filter(item => item.tanggalKedatangan === scheduleCalendarFocusDate);
  } else if (scheduleCalendarMode === 'WEEKLY') {
    const monday = getMondayOfWeek(scheduleCalendarFocusDate);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const startYmd = formatDateYmd(monday);
    const endYmd = formatDateYmd(sunday);
    scopeRecords = searchedList.filter(item => item.tanggalKedatangan >= startYmd && item.tanggalKedatangan <= endYmd);
  } else {
    // MONTHLY
    const curYear = focusDateObj.getFullYear();
    const curMonthStr = String(focusDateObj.getMonth() + 1).padStart(2, '0');
    const ymPrefix = `${curYear}-${curMonthStr}`;
    scopeRecords = searchedList.filter(item => String(item.tanggalKedatangan || '').startsWith(ymPrefix));
  }

  // Render Bar Filter Status Kalender Interaktif
  renderScheduleCalendarStatusFilterBar(scopeRecords);

  // 2. Filter item kalender berdasarkan status aktif
  const filteredList = searchedList.filter(item => {
    if (!matchesScheduleStatus(item, scheduleCalendarActiveStatusFilter)) return false;
    return true;
  });

  // Map jadwal berdasarkan tanggalKedatangan
  const byDateMap = new Map();
  filteredList.forEach(item => {
    const dt = item.tanggalKedatangan || '';
    if (!byDateMap.has(dt)) byDateMap.set(dt, []);
    byDateMap.get(dt).push(item);
  });

  const monthsIndo = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  const daysShort = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  const daysFull = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

  // 1. TAMPILAN HARIAN (DAILY)
  if (scheduleCalendarMode === 'DAILY') {
    const dayIdx = (focusDateObj.getDay() + 6) % 7;
    const isSunday = (dayIdx === 6);
    const holiday = getIndonesianHolidayInfo(scheduleCalendarFocusDate);
    const dayName = daysFull[dayIdx] || '';
    const dayItems = byDateMap.get(scheduleCalendarFocusDate) || [];
    const dayQtySummary = formatScheduleQtyBreakdown(dayItems);
    const outCount = dayItems.filter(x => x.isOutOfSchedule).length;
    const schedCount = dayItems.length - outCount;

    if (titleEl) {
      titleEl.textContent = `${dayName}, ${formatIndonesianDateDisplay(scheduleCalendarFocusDate)}`;
      titleEl.className = (isSunday || holiday) ? 'font-black text-base sm:text-lg text-rose-600' : 'font-black text-base sm:text-lg text-[#1d236e]';
    }
    const badgeEl = getEl('scheduleCalendarPeriodBadge');
    if (badgeEl) {
      if (scheduleCalendarFocusDate === todayStr) {
        badgeEl.className = 'text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800';
        badgeEl.textContent = 'Hari Ini';
        badgeEl.classList.remove('hidden');
      } else if (scheduleCalendarFocusDate === tomorrowStr) {
        badgeEl.className = 'text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-sky-100 text-sky-800';
        badgeEl.textContent = 'Besok (H+1)';
        badgeEl.classList.remove('hidden');
      } else if (holiday || isSunday) {
        badgeEl.className = 'text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-100 text-rose-800';
        badgeEl.textContent = holiday ? 'Libur Nasional' : 'Hari Minggu';
        badgeEl.classList.remove('hidden');
      } else {
        badgeEl.classList.add('hidden');
      }
    }
    if (subtitleEl) {
      const holTag = holiday ? ` • Hari Libur Nasional (${holiday.keterangan})` : (isSunday ? ' • Hari Minggu' : '');
      const filterTag = scheduleCalendarActiveStatusFilter !== 'ALL' ? ` • Filter Status: ${scheduleCalendarActiveStatusFilter}` : '';
      const subBreakdown = outCount > 0 ? ` (${schedCount} Terjadwal, ${outCount} Tidak Ada di Jadwal)` : '';
      subtitleEl.textContent = `Total ${dayItems.length} Inbound${subBreakdown} (${dayQtySummary.combinedText})${holTag}${filterTag}`;
    }

    const holidayBannerHtml = holiday ? `
      <div class="mb-3.5 p-3 sm:p-3.5 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-900 flex items-center justify-between gap-3 shadow-2xs">
        <div class="flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center text-sm shrink-0 shadow-xs">
            <i class="fa-solid fa-flag"></i>
          </div>
          <div>
            <div class="text-[10px] font-black uppercase tracking-wider text-rose-600 flex items-center gap-1.5">
              <span>Hari Libur Nasional Indonesia</span>
              <span class="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
            </div>
            <div class="text-xs sm:text-sm font-black text-rose-950">${holiday.keterangan}</div>
          </div>
        </div>
        <span class="px-2.5 py-1 rounded-full bg-rose-100 border border-rose-300 text-rose-800 text-[10px] font-black uppercase tracking-wider shrink-0">
          Libur Resmi
        </span>
      </div>
    ` : '';

    const mobDailyAgendaHtml = renderMobileScheduleAgendaHtml(dayItems, scheduleCalendarFocusDate, holiday);
    const focusDayNum = !isNaN(focusDateObj.getTime()) ? focusDateObj.getDate() : '';
    const focusMonthShort = !isNaN(focusDateObj.getTime()) ? monthsIndo[focusDateObj.getMonth()].slice(0, 3) : '';
    const isFocusToday = scheduleCalendarFocusDate === todayStr;
    const isFocusTomorrow = scheduleCalendarFocusDate === tomorrowStr;
    const hasActiveCalFilter = Boolean(q || (scheduleCalendarActiveStatusFilter && scheduleCalendarActiveStatusFilter !== 'ALL'));
    updateMobileScheduleHeaderMeta(`${daysShort[dayIdx] || ''}, ${focusDayNum} ${focusMonthShort} ${calYear}`, dayItems.length, isSunday || !!holiday, hasActiveCalFilter);

    const mobileDailyHeaderHtml = `
      <div class="flex items-center justify-between gap-2 px-1 py-1">
        <div class="flex items-center gap-2 min-w-0">
          <div class="w-9 h-9 rounded-full flex items-center justify-center text-sm font-black shrink-0 ${
            isFocusToday
              ? 'bg-[#0077d8] text-white shadow-2xs'
              : (isFocusTomorrow
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : (isSunday || holiday ? 'bg-rose-100 text-rose-700 border border-rose-200' : 'bg-[#1d236e] text-white'))
          }">${focusDayNum}</div>
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <span class="font-black text-xs ${isSunday || holiday ? 'text-rose-600' : 'text-[#1d236e]'}">${dayName}</span>
              ${isFocusToday ? '<span class="text-[9px] font-black uppercase px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800">Hari Ini</span>' : ''}
              ${isFocusTomorrow ? '<span class="text-[9px] font-black uppercase px-1.5 py-0.2 rounded-full bg-sky-100 text-sky-800">Besok</span>' : ''}
            </div>
            <div class="text-[10.5px] text-slate-500 font-semibold truncate">${focusDayNum} ${focusMonthShort} ${calYear} &bull; ${dayQtySummary.combinedText}</div>
          </div>
        </div>
        <span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-100 text-[#1d236e] border border-slate-200 shrink-0">${dayItems.length} Jadwal</span>
      </div>
    `;

    if (dayItems.length === 0) {
      container.innerHTML = `
        <div class="sm:hidden space-y-2">
          ${mobileDailyHeaderHtml}
          ${mobDailyAgendaHtml}
        </div>
        <div class="hidden sm:block">
          ${holidayBannerHtml}
          <div class="p-8 text-center bg-slate-50/70 rounded-2xl border border-dashed border-slate-300 space-y-3">
            <div class="w-12 h-12 rounded-2xl ${holiday || isSunday ? 'bg-rose-50 text-rose-600' : 'bg-indigo-50 text-[#1d236e]'} flex items-center justify-center text-xl mx-auto">
              <i class="fa-regular fa-calendar-check"></i>
            </div>
            <div>
              <h4 class="font-extrabold text-sm text-slate-700">Belum Ada Jadwal / Kedatangan Inbound pada ${formatIndonesianDateDisplay(scheduleCalendarFocusDate)}</h4>
              <p class="text-xs text-slate-500 mt-1">Pilih tanggal lain di kalender atau input antrian masuk armada.</p>
            </div>
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="sm:hidden space-y-2">
        ${mobileDailyHeaderHtml}
        ${mobDailyAgendaHtml}
      </div>
      <div class="hidden sm:block">
        ${holidayBannerHtml}
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        ${dayItems.map((item, idx) => {
          const bongkarStatus = getScheduleBongkarStatus(item);
          const stMeta = getScheduleStatusMeta(bongkarStatus);
          const effQty = getEffectiveScheduleQty(item);
          const safeId = schedEscapeJsAttr(item.id);
          const isOut = !!item.isOutOfSchedule;
          const pdfRec = getSchedulePdfSjRecord(item);

          return `
            <div onclick="openScheduleDetailModal('${safeId}')"
              class="schedule-interactive-card oxy-interactive-card group relative overflow-hidden bg-white hover:bg-gradient-to-b hover:from-white hover:to-sky-50/25 rounded-xl border-2 ${isOut ? 'border-amber-300 ring-2 ring-amber-400/20 hover:border-amber-500' : 'border-slate-200/90 hover:border-[#0077d8]'} p-3.5 sm:p-4 shadow-2xs hover:shadow-xl transition-all duration-300 cursor-pointer flex flex-col justify-between gap-3">
              
              <!-- Garis Aksen Interaktif Atas -->
              <div class="absolute top-0 left-0 right-0 h-1 ${isOut ? 'bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500' : 'bg-gradient-to-r from-[#1d236e] via-[#0077d8] to-sky-400'}"></div>

              <div class="space-y-2 pt-0.5">
                <div class="flex items-start justify-between gap-2">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-lg ${isOut ? 'bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs' : 'bg-blue-50 text-blue-800 border border-blue-300 shadow-2xs'} group-hover:scale-105 transition-transform duration-200">
                      ${isOut ? '<i class="fa-solid fa-triangle-exclamation text-amber-600 text-[9px] mr-0.5"></i>Tidak Ada di Jadwal' : '<i class="fa-solid fa-calendar-check text-blue-600 text-[9px] mr-0.5"></i>Ada di Jadwal'}
                    </span>
                    ${isOut && item.noPolisi ? `
                      <span class="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200">
                        Antrian #${item.noAntrian || '-'} • ${item.noPolisi}
                      </span>
                    ` : (!isOut ? `
                      <span class="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200">
                        ${item.noAntrian && item.noAntrian !== '-' ? `Antrian #${item.noAntrian}${item.noPolisi ? ' • ' + item.noPolisi : ''}` : (item.nomorPo ? `PO: ${escapeHtml(item.nomorPo)}` : `#${idx + 1} • PO: ${formatIndonesianDateDisplay(item.tanggalPoRelease)}`)}
                      </span>
                    ` : '')}
                  </div>
                  <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold border ${stMeta.badgeClass} group-hover:scale-105 group-hover:shadow-xs transition-all duration-200" title="Status Operasional: ${stMeta.label}">
                    <i class="fa-solid ${stMeta.icon} text-[9px]"></i>
                    <span>${stMeta.label}</span>
                  </span>
                </div>

                <div class="px-0.5">
                  <div class="text-xs font-extrabold text-[#1d236e] leading-snug tracking-tight">${escapeHtml(item.namaPtSupplier)}</div>
                  <div class="text-sm font-black text-[#0077d8] group-hover:text-blue-700 transition-colors mt-0.5 flex items-center justify-between gap-1">
                    <span class="truncate">${escapeHtml(item.namaBrand)}</span>
                    <i class="fa-solid fa-arrow-up-right-from-square text-xs text-slate-300 opacity-0 group-hover:opacity-100 group-hover:text-[#0077d8] group-hover:translate-x-0.5 transition-all duration-200 shrink-0" title="Klik untuk rincian"></i>
                  </div>
                  ${(!isOut && (item.nomorPo || (item.listNomorPo && item.listNomorPo.length))) ? `
                    <div class="mt-1 flex flex-wrap gap-1">
                      <span class="inline-flex items-center gap-1 text-[9.5px] font-bold text-indigo-800 bg-indigo-50 border border-indigo-200/90 px-1.5 py-0.5 rounded shadow-2xs truncate max-w-full" title="Nomor PO: ${escapeHtml(item.nomorPo || item.listNomorPo.join(', '))}">
                        <i class="fa-solid fa-file-invoice text-[8.5px] text-indigo-600 shrink-0"></i> PO: ${escapeHtml(item.nomorPo || item.listNomorPo.join(', '))}
                      </span>
                    </div>
                  ` : ''}
                  ${(!isOut && (item.nomorIn || (item.listNomorIn && item.listNomorIn.length))) ? `
                    <div class="mt-1 flex flex-wrap gap-1">
                      <span class="inline-flex items-center gap-1 text-[9.5px] font-bold text-violet-800 bg-violet-50 border border-violet-200/90 px-1.5 py-0.5 rounded shadow-2xs truncate max-w-full" title="Nomor ASN / No. IN: ${escapeHtml(item.nomorIn || item.listNomorIn.join(', '))}">
                        <i class="fa-solid fa-receipt text-[8.5px] text-violet-600 shrink-0"></i> IN: ${escapeHtml(item.nomorIn || item.listNomorIn.join(', '))}
                      </span>
                    </div>
                  ` : ''}
                </div>

                ${isOut ? `
                  <div class="text-[11px] font-bold text-amber-900 bg-amber-50/80 rounded-lg p-2.5 border border-amber-200/90 leading-relaxed flex items-center gap-2 shadow-2xs group-hover:bg-amber-100/70 transition-colors">
                    <i class="fa-solid fa-triangle-exclamation text-amber-600 text-sm shrink-0 group-hover:rotate-12 transition-transform duration-300"></i>
                    <div>
                      <span>Remarks:</span> <strong class="text-amber-950 font-black">tidak ada di jadwal inbound</strong>
                    </div>
                  </div>
                ` : `
                  <p class="text-[11px] text-slate-600 bg-slate-50 rounded-lg p-2.5 border border-slate-100 leading-relaxed group-hover:bg-white group-hover:border-slate-200 transition-colors">
                    <i class="fa-solid fa-note-sticky text-slate-400 mr-1"></i>
                    ${item.keterangan || 'Tidak ada catatan tambahan'}
                  </p>
                `}
                ${pdfRec ? `
                  <div class="pt-0.5">
                    <button type="button" onclick="event.stopPropagation(); downloadRecordPdfSjDo('${schedEscapeJsAttr(pdfRec.id)}')"
                      class="w-full py-1.5 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-[10.5px] transition flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                      title="Export / Download File PDF SJ / PO / DO (${escapeHtml(pdfRec.pdfSjDoFileName || 'SJ_PO_DO.pdf')})">
                      <i class="fa-solid fa-file-pdf"></i>
                      <span>Export PDF SJ/PO/DO</span>
                    </button>
                  </div>
                ` : ''}
              </div>

              <div class="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 px-0.5">
                <div class="text-[10px] text-slate-500 font-semibold truncate flex items-center gap-1">
                  <i class="fa-solid ${isOut ? 'fa-id-badge' : 'fa-user-pen'} text-slate-400"></i>
                  <span class="truncate">${escapeHtml(item.createdBy)} (${escapeHtml(item.createdByRole)})</span>
                </div>
                <div class="px-2.5 py-1 rounded-lg ${effQty.isActual ? 'bg-emerald-100 border-2 border-emerald-400 text-emerald-950 shadow-2xs' : 'bg-emerald-50 border border-emerald-200 text-emerald-800'} font-black text-xs shrink-0 flex items-center gap-1.5 group-hover:scale-105 group-hover:shadow-xs transition-all duration-200"
                  title="${effQty.isActual ? 'Qty Aktual dari Admin Proses Bongkar: ' + effQty.label + (effQty.estimatedQty ? ' (PO Awal: ' + effQty.estimatedQty.toLocaleString('id-ID') + ' Pcs)' : '') : 'Estimasi Qty Inbound'}">
                  ${effQty.isActual ? '<i class="fa-solid fa-boxes-packing text-[11px] text-emerald-700" title="Qty Aktual Admin Proses Bongkar"></i>' : ''}
                  <span>${effQty.label}</span>
                </div>
              </div>
            </div>
          `;
        }).join('')}
        </div>
      </div>
    `;
    return;
  }

  // 2. TAMPILAN MINGGUAN (WEEKLY)
  if (scheduleCalendarMode === 'WEEKLY') {
    const monday = getMondayOfWeek(scheduleCalendarFocusDate);
    const weekDays = [];
    let weekTotalSchedules = 0;
    const allWeekItems = [];

    for (let i = 0; i < 7; i++) {
      const cur = new Date(monday);
      cur.setDate(monday.getDate() + i);
      const ymd = formatDateYmd(cur);
      const items = byDateMap.get(ymd) || [];
      const dayQtySummary = formatScheduleQtyBreakdown(items);
      weekTotalSchedules += items.length;
      allWeekItems.push(...items);
      weekDays.push({
        ymd,
        dayName: daysFull[i],
        dayShort: daysShort[i],
        dayNum: cur.getDate(),
        monthShort: monthsIndo[cur.getMonth()].slice(0, 3),
        items,
        qtySummary: dayQtySummary
      });
    }

    const firstDay = weekDays[0];
    const lastDay = weekDays[6];
    const weekOutCount = filteredList.filter(x => {
      const dt = x.tanggalKedatangan || '';
      return dt >= firstDay.ymd && dt <= lastDay.ymd && x.isOutOfSchedule;
    }).length;
    const weekSchedCount = weekTotalSchedules - weekOutCount;
    const weekQtySummary = formatScheduleQtyBreakdown(allWeekItems);
    const isCurrentWeek = (formatDateYmd(monday) === formatDateYmd(getMondayOfWeek(todayStr)));
    if (titleEl) {
      titleEl.textContent = `${formatIndonesianDateDisplay(firstDay.ymd)} — ${formatIndonesianDateDisplay(lastDay.ymd)}`;
    }
    const badgeEl = getEl('scheduleCalendarPeriodBadge');
    if (badgeEl) {
      if (isCurrentWeek) {
        badgeEl.className = 'text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 flex items-center gap-1';
        badgeEl.innerHTML = '<i class="fa-solid fa-sparkles text-[9px]"></i><span>Minggu Ini</span>';
        badgeEl.classList.remove('hidden');
      } else {
        badgeEl.classList.add('hidden');
      }
    }
    if (subtitleEl) {
      const filterTag = scheduleCalendarActiveStatusFilter !== 'ALL' ? ` • Filter Status: ${scheduleCalendarActiveStatusFilter}` : '';
      const subBreakdown = weekOutCount > 0 ? ` (${weekSchedCount} Terjadwal, ${weekOutCount} Tidak Ada di Jadwal)` : '';
      subtitleEl.textContent = `Total ${weekTotalSchedules} Inbound${subBreakdown} (${weekQtySummary.combinedText})${filterTag}`;
    }

    const hasActiveCalFilter = Boolean(q || (scheduleCalendarActiveStatusFilter && scheduleCalendarActiveStatusFilter !== 'ALL'));
    const sameMonthWeek = firstDay.monthShort === lastDay.monthShort;
    const mobileWeekLabel = `${firstDay.dayNum}${sameMonthWeek ? '' : ' ' + firstDay.monthShort}–${lastDay.dayNum} ${lastDay.monthShort} ${String(firstDay.ymd).slice(0, 4)}`;
    updateMobileScheduleHeaderMeta(mobileWeekLabel, weekTotalSchedules, false, hasActiveCalFilter);

    const dayInitials = ['S', 'S', 'R', 'K', 'J', 'S', 'M'];
    const selectedWeekDay = weekDays.find(d => d.ymd === scheduleCalendarFocusDate) || weekDays[0];
    const selectedWeekHoliday = getIndonesianHolidayInfo(selectedWeekDay.ymd);
    const mobileWeekStripHtml = `
      <div class="sm:hidden space-y-2">
        <div class="grid grid-cols-7 gap-1 bg-slate-50/90 border border-slate-200 rounded-xl p-1.5">
          ${weekDays.map((d, idx) => {
            const isToday = d.ymd === todayStr;
            const isSelected = d.ymd === selectedWeekDay.ymd;
            const isSunday = (d.dayShort === 'Min');
            const holiday = getIndonesianHolidayInfo(d.ymd);
            const isRedDay = isSunday || !!holiday;
            const circleClass = isToday
              ? `bg-[#0077d8] text-white font-black ${isSelected ? 'ring-2 ring-[#1d236e] ring-offset-1' : 'shadow-2xs'}`
              : (isSelected
                  ? 'bg-[#1d236e] text-white font-black shadow-2xs'
                  : (isRedDay ? 'text-rose-600 font-black' : 'text-slate-800 font-bold'));
            const dotColors = d.items.slice(0, 3).map(it => getScheduleStatusMeta(getScheduleBongkarStatus(it)).dotClass);
            return `
              <button type="button" onclick="selectMobileScheduleFocusDate('${d.ymd}')"
                class="min-h-[52px] py-1 px-0.5 rounded-xl flex flex-col items-center justify-between cursor-pointer transition active:scale-95 ${isSelected ? 'bg-white shadow-2xs border border-slate-200' : 'border border-transparent hover:bg-white/60'}">
                <span class="text-[10px] font-extrabold uppercase ${isRedDay ? 'text-rose-600' : 'text-slate-500'}">${dayInitials[idx]}</span>
                <span class="w-7 h-7 rounded-full flex items-center justify-center text-xs leading-none ${circleClass}">${d.dayNum}</span>
                <span class="h-2 flex items-center justify-center gap-0.5">
                  ${dotColors.length > 0 ? dotColors.map(dc => `<span class="w-1 h-1 rounded-full ${dc}"></span>`).join('') : ''}
                </span>
              </button>
            `;
          }).join('')}
        </div>
        <div class="flex items-center justify-between gap-2 px-1">
          <div class="text-xs font-black ${selectedWeekDay.dayShort === 'Min' || selectedWeekHoliday ? 'text-rose-600' : 'text-[#1d236e]'} truncate">
            ${selectedWeekDay.dayName}, ${selectedWeekDay.dayNum} ${selectedWeekDay.monthShort}
            ${selectedWeekDay.ymd === todayStr ? '<span class="ml-1 text-[9px] font-black uppercase px-1.5 py-0.2 rounded-full bg-sky-100 text-[#0077d8]">Hari Ini</span>' : ''}
          </div>
          <span class="text-[10px] font-bold text-slate-500 shrink-0">${selectedWeekDay.items.length} Jadwal${selectedWeekDay.items.length ? ' • ' + selectedWeekDay.qtySummary.combinedText : ''}</span>
        </div>
        ${renderMobileScheduleAgendaHtml(selectedWeekDay.items, selectedWeekDay.ymd, selectedWeekHoliday)}
      </div>
    `;

    container.innerHTML = `
      ${mobileWeekStripHtml}
      <div class="hidden sm:grid sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
        ${weekDays.map(d => {
          const isToday = d.ymd === todayStr;
          const isTomorrow = d.ymd === tomorrowStr;
          const isSunday = (d.dayShort === 'Min');
          const holiday = getIndonesianHolidayInfo(d.ymd);
          const isRedDay = isSunday || !!holiday;
          const hasOut = d.items.some(x => x.isOutOfSchedule);
          const hasItems = d.items.length > 0;
          return `
            <div data-schedule-date="${d.ymd}"
              ondragover="handleScheduleDateDragOver(event, '${d.ymd}')"
              ondragleave="handleScheduleDateDragLeave(event, '${d.ymd}')"
              ondrop="handleScheduleDateDrop(event, '${d.ymd}')"
              class="schedule-drop-col schedule-weekly-column rounded-xl border-2 ${
              isToday
                ? 'border-[#0077d8] bg-sky-50/25 ring-2 ring-[#0077d8]/15 shadow-sm'
                : (isTomorrow
                    ? 'border-emerald-400 bg-emerald-50/20'
                    : (holiday
                        ? 'border-rose-300 bg-rose-50/20'
                        : (isSunday ? 'border-rose-200 bg-rose-50/10' : 'border-slate-200/90 bg-white hover:border-slate-300')))
            } flex flex-col ${hasItems ? 'min-h-[120px] sm:min-h-[240px]' : 'min-h-[64px] sm:min-h-[240px]'} overflow-hidden shadow-2xs hover:shadow-lg transition-all duration-300">
              <div onclick="selectCalendarDateAndOpenDaily('${d.ymd}')"
                class="p-2 sm:p-2.5 border-b ${
                  isToday
                    ? 'bg-gradient-to-r from-[#1d236e] via-[#005bb5] to-[#0077d8] text-white'
                    : (isTomorrow
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white'
                        : (holiday
                            ? 'bg-gradient-to-r from-rose-600 to-red-600 text-white'
                            : (isSunday ? 'bg-gradient-to-r from-rose-600 to-red-600 text-white' : 'bg-gradient-to-b from-slate-100 to-slate-50 text-slate-800 hover:from-slate-200 hover:to-slate-100 transition-colors')))
                } flex items-center justify-between cursor-pointer transition">
                <div class="min-w-0 pr-1">
                  <div class="text-[10px] font-black uppercase tracking-wider ${isToday || isTomorrow || isRedDay ? 'text-white/90' : 'text-[#1d236e]'}">${d.dayName}</div>
                  <div class="text-sm font-black leading-tight ${isToday || isTomorrow || isRedDay ? 'text-white' : 'text-[#0077d8]'}">${d.dayNum} ${d.monthShort}</div>
                  ${holiday ? `<span class="text-[8.5px] font-black uppercase px-1.5 py-0.5 rounded-md bg-white/20 text-white inline-block mt-0.5 truncate max-w-full" title="Hari Libur Nasional: ${escapeHtml(holiday.keterangan)}"><i class="fa-solid fa-flag text-[7.5px] mr-1"></i>Hari Libur Nasional</span>` : ''}
                </div>
                <div class="text-right shrink-0">
                  ${isToday ? `<span class="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-md bg-white/25 text-white block mb-0.5 shadow-2xs"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block mr-1 animate-pulse"></span>Hari Ini</span>` : ''}
                  ${isTomorrow ? `<span class="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-md bg-white/25 text-white block mb-0.5 shadow-2xs">Besok H+1</span>` : ''}
                  <span class="text-[10px] font-black px-2 py-0.5 rounded-md ${isToday || isTomorrow || isRedDay ? 'bg-white/20 text-white' : 'bg-blue-50 text-[#0077d8] border border-blue-200'}">${d.items.length} Item</span>
                </div>
              </div>
              <div class="p-2 flex-1 space-y-1.5 sm:overflow-y-auto sm:max-h-[260px]">
                ${d.items.length === 0
                  ? `<div class="h-full flex sm:flex-col items-center justify-center py-2 sm:py-8 text-[11px] text-slate-400 font-medium italic pointer-events-none select-none gap-1.5 sm:gap-0">
                      <i class="fa-regular fa-calendar-plus text-xs sm:text-base mb-0 sm:mb-1 text-slate-300"></i>
                      <span>${scheduleCalendarActiveStatusFilter !== 'ALL' ? 'Tidak Ada' : 'Kosong'}</span>
                      <span class="text-[9px] text-slate-400 font-normal mt-0.5 hidden sm:inline">${scheduleCalendarActiveStatusFilter !== 'ALL' ? escapeHtml(scheduleCalendarActiveStatusFilter) : 'Tarik jadwal ke sini'}</span>
                    </div>`
                  : d.items.map(item => {
                      const bongkarStatus = getScheduleBongkarStatus(item);
                      const stMeta = getScheduleStatusMeta(bongkarStatus);
                      const effQty = getEffectiveScheduleQty(item);
                      const safeId = schedEscapeJsAttr(item.id);
                      const isOut = !!item.isOutOfSchedule;
                      const canDrag = isScheduleDraggable(item);
                      const pdfRec = getSchedulePdfSjRecord(item);

                      if (isOut) {
                        return `
                          <div onclick="if (window.isDraggingScheduleCard) return; openScheduleDetailModal('${safeId}')"
                            class="schedule-weekly-card group relative overflow-hidden p-2.5 rounded-lg border border-amber-300 bg-gradient-to-b from-amber-50/90 to-amber-50/50 hover:bg-amber-100/90 text-amber-950 transition-all duration-200 cursor-pointer text-[11px] space-y-1.5 shadow-2xs">
                            <div class="absolute top-0 left-0 right-0 h-0.5 bg-amber-400"></div>
                            <div class="flex items-center justify-between gap-1 pt-0.5">
                              <span class="font-extrabold truncate text-[#1d236e] group-hover:text-amber-900 transition-colors leading-tight">${escapeHtml(item.namaBrand)}</span>
                              <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[8.5px] font-extrabold border ${stMeta.badgeClass} shrink-0 group-hover:scale-105 transition-transform" title="Status Bongkar: ${stMeta.label}">
                                <i class="fa-solid ${stMeta.icon} text-[7.5px]"></i>
                                <span>${stMeta.shortLabel || stMeta.label}</span>
                              </span>
                            </div>
                            <div class="text-[10px] text-slate-600 truncate">${item.namaPtSupplier}</div>
                            <div class="text-[8.5px] font-extrabold text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded-md border border-amber-200 truncate flex items-center gap-1 group-hover:bg-amber-200/80 transition-colors">
                              <i class="fa-solid fa-triangle-exclamation text-amber-600 text-[8px] shrink-0"></i>
                              <span class="truncate">Tidak Ada di Jadwal</span>
                            </div>
                            <div class="flex items-center justify-between text-[10px] pt-0.5">
                              <span class="text-slate-500 font-mono text-[9px] truncate">#${item.noAntrian || '-'} • ${item.noPolisi || '-'}</span>
                              <span class="font-black text-emerald-700 shrink-0 group-hover:scale-105 transition-transform">${effQty.label}</span>
                            </div>
                            ${pdfRec ? `
                              <button type="button" onclick="event.stopPropagation(); downloadRecordPdfSjDo('${schedEscapeJsAttr(pdfRec.id)}')"
                                class="w-full mt-1 py-1 px-2 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-[9.5px] transition flex items-center justify-center gap-1 cursor-pointer shadow-2xs"
                                title="Export File PDF SJ/PO/DO">
                                <i class="fa-solid fa-file-pdf text-[9px]"></i>
                                <span>Export PDF SJ/PO/DO</span>
                              </button>
                            ` : ''}
                          </div>
                        `;
                      }

                      return `
                        <div ${canDrag ? `draggable="true" ondragstart="handleScheduleCardDragStart(event, '${safeId}')" ondragend="handleScheduleCardDragEnd(event)"` : ''}
                          onclick="if (window.isDraggingScheduleCard) return; openScheduleDetailModal('${safeId}')"
                          class="schedule-weekly-card group relative overflow-hidden p-2.5 rounded-lg border border-slate-200/90 bg-white hover:border-[#0077d8] hover:bg-gradient-to-b hover:from-white hover:to-sky-50/20 text-slate-800 transition-all duration-200 ${canDrag ? 'schedule-draggable-card' : 'cursor-pointer'} text-[11px] space-y-1.5 shadow-2xs"
                          title="${escapeHtml(item.namaPtSupplier)} • ${escapeHtml(item.namaBrand)} (${effQty.label})${canDrag ? ' • Tarik & geser ke hari lain untuk ubah tanggal' : ''}">
                          <div class="absolute top-0 left-0 right-0 h-0.5 bg-blue-500 group-hover:h-1 transition-all"></div>
                          <div class="flex items-center justify-between gap-1 pt-0.5">
                            <span class="font-extrabold truncate text-[#1d236e] group-hover:text-[#0077d8] transition-colors leading-tight flex items-center gap-1 min-w-0">
                              ${canDrag ? '<i class="fa-solid fa-grip-vertical text-[9px] text-slate-300 group-hover:text-blue-500 shrink-0" title="Tarik & lepas untuk ubah tanggal"></i>' : ''}
                              <span class="truncate">${escapeHtml(item.namaBrand)}</span>
                            </span>
                            <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[8.5px] font-extrabold border ${stMeta.badgeClass} shrink-0 group-hover:scale-105 transition-transform" title="Status Bongkar: ${stMeta.label}">
                              <i class="fa-solid ${stMeta.icon} text-[7.5px]"></i>
                              <span>${stMeta.shortLabel || stMeta.label}</span>
                            </span>
                          </div>
                          <div class="text-[10px] text-slate-600 truncate">${item.namaPtSupplier}</div>
                          <div class="text-[8.5px] font-extrabold text-blue-900 bg-blue-50 px-1.5 py-0.5 rounded-md border border-blue-200 truncate flex items-center gap-1 group-hover:bg-blue-100 transition-colors">
                            <i class="fa-solid fa-calendar-check text-blue-600 text-[8px] shrink-0"></i>
                            <span class="truncate">Ada di Jadwal</span>
                          </div>
                          <div class="flex items-center justify-between text-[10px] pt-0.5">
                            <span class="text-slate-500 font-mono text-[9px] truncate">
                              ${item.noAntrian && item.noAntrian !== '-' ? `#${item.noAntrian} • ${item.noPolisi || '-'}` : (item.nomorPo ? `PO: ${item.nomorPo}` : `PO: ${formatIndonesianDateDisplay(item.tanggalPoRelease)}`)}
                            </span>
                            <span class="font-black ${effQty.isActual ? 'text-emerald-950 font-mono' : 'text-emerald-700'} shrink-0 group-hover:scale-105 transition-transform">${effQty.label}${effQty.isActual ? ' (Aktual)' : ''}</span>
                          </div>
                          ${pdfRec ? `
                            <button type="button" onclick="event.stopPropagation(); downloadRecordPdfSjDo('${schedEscapeJsAttr(pdfRec.id)}')"
                              class="w-full mt-1 py-1 px-2 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-[9.5px] transition flex items-center justify-center gap-1 cursor-pointer shadow-2xs"
                              title="Export File PDF SJ/PO/DO">
                              <i class="fa-solid fa-file-pdf text-[9px]"></i>
                              <span>Export PDF SJ/PO/DO</span>
                            </button>
                          ` : ''}
                        </div>
                      `;
                    }).join('')
                }
              </div>
              ${(d.qtySummary.totalPcs > 0 || d.qtySummary.totalKoli > 0) ? `
                <div class="px-2.5 py-1.5 bg-slate-50 border-t border-slate-200/80 text-[10px] font-extrabold text-slate-700 flex items-center justify-between">
                  <span>Total Qty:</span>
                  <span class="text-emerald-700 font-black">${d.qtySummary.combinedText}</span>
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;
    return;
  }

  // 3. TAMPILAN BULANAN (MONTHLY - DEFAULT)
  const year = focusDateObj.getFullYear();
  const month = focusDateObj.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const lastOfMonth = new Date(year, month + 1, 0);
  const startOffset = (firstOfMonth.getDay() + 6) % 7; // Senin = 0
  const daysInMonth = lastOfMonth.getDate();

  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const monthItems = filteredList.filter(x => String(x.tanggalKedatangan || '').startsWith(monthPrefix));
  const monthQtySummary = formatScheduleQtyBreakdown(monthItems);
  const monthOutCount = monthItems.filter(x => x.isOutOfSchedule).length;
  const monthSchedCount = monthItems.length - monthOutCount;

  const isCurrentMonth = (formatDateYmd(focusDateObj).slice(0, 7) === todayStr.slice(0, 7));
  if (titleEl) {
    titleEl.textContent = `${monthsIndo[month]} ${year}`;
  }
  const badgeEl = getEl('scheduleCalendarPeriodBadge');
  if (badgeEl) {
    if (isCurrentMonth) {
      badgeEl.className = 'text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 flex items-center gap-1';
      badgeEl.innerHTML = '<i class="fa-solid fa-sparkles text-[9px]"></i><span>Bulan Ini</span>';
      badgeEl.classList.remove('hidden');
    } else {
      badgeEl.classList.add('hidden');
    }
  }
  if (subtitleEl) {
    const filterTag = scheduleCalendarActiveStatusFilter !== 'ALL' ? ` • Filter Status: ${scheduleCalendarActiveStatusFilter}` : '';
    const subBreakdown = monthOutCount > 0 ? ` (${monthSchedCount} Terjadwal, ${monthOutCount} Tidak Ada di Jadwal)` : '';
    subtitleEl.textContent = `Total ${monthItems.length} Inbound${subBreakdown} (${monthQtySummary.combinedText})${filterTag}`;
  }

  const hasActiveCalFilter = Boolean(q || (scheduleCalendarActiveStatusFilter && scheduleCalendarActiveStatusFilter !== 'ALL'));
  updateMobileScheduleHeaderMeta(`${monthsIndo[month]} ${year}`, monthItems.length, false, hasActiveCalFilter);

  const mobileMonthCells = [];
  const prevMonthLastDate = new Date(year, month, 0).getDate();
  for (let i = startOffset - 1; i >= 0; i--) {
    const prevDayNum = prevMonthLastDate - i;
    const prevDateObj = new Date(year, month - 1, prevDayNum);
    const pYmd = formatDateYmd(prevDateObj);
    const pDayIdx = (prevDateObj.getDay() + 6) % 7;
    mobileMonthCells.push({
      ymd: pYmd,
      dayNum: prevDayNum,
      inCurrentMonth: false,
      isSunday: pDayIdx === 6,
      holiday: getIndonesianHolidayInfo(pYmd),
      items: byDateMap.get(pYmd) || []
    });
  }

  const cells = [];
  for (let i = 0; i < startOffset; i++) {
    cells.push(`<div class="min-h-[105px] sm:min-h-[125px] rounded-xl bg-slate-50/50 border border-slate-100 p-2 opacity-50"></div>`);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const ymd = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const items = byDateMap.get(ymd) || [];
    const cellQtySummary = formatScheduleQtyBreakdown(items);
    const isToday = ymd === todayStr;
    const isTomorrow = ymd === tomorrowStr;
    const dayOfWeek = (startOffset + day - 1) % 7;
    const isSunday = (dayOfWeek === 6);
    const holiday = getIndonesianHolidayInfo(ymd);
    mobileMonthCells.push({
      ymd,
      dayNum: day,
      inCurrentMonth: true,
      isSunday,
      holiday,
      items
    });

    const previewItems = items.slice(0, 3);
    const remainingCount = Math.max(0, items.length - previewItems.length);
    const hasOut = items.some(x => x.isOutOfSchedule);

    cells.push(`
      <div data-schedule-date="${ymd}"
        ondragover="handleScheduleDateDragOver(event, '${ymd}')"
        ondragleave="handleScheduleDateDragLeave(event, '${ymd}')"
        ondrop="handleScheduleDateDrop(event, '${ymd}')"
        class="schedule-drop-col schedule-month-cell min-h-[110px] sm:min-h-[130px] rounded-xl border-2 ${
        isToday
          ? 'border-[#0077d8] bg-sky-50/35 ring-2 ring-[#0077d8]/15 shadow-sm'
          : (isTomorrow
              ? 'border-emerald-400 bg-emerald-50/25'
              : (holiday
                  ? 'border-rose-300 bg-rose-50/30 hover:border-rose-400'
                  : (isSunday ? 'border-rose-200 bg-rose-50/15 hover:border-rose-300' : 'border-slate-200/90 bg-white hover:border-[#0077d8]')))
      } p-2 sm:p-2.5 flex flex-col justify-between transition-all duration-200 shadow-2xs hover:shadow-lg">
        <div>
          <div class="flex items-center justify-between gap-1 mb-1.5">
            <button type="button" onclick="selectCalendarDateAndOpenDaily('${ymd}')"
              class="inline-flex items-center gap-1 font-black text-xs px-2 py-0.5 rounded-lg cursor-pointer transition shadow-2xs hover:scale-105 active:scale-95 ${
                isToday
                  ? 'bg-gradient-to-r from-[#1d236e] to-[#0077d8] text-white'
                  : (isTomorrow
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white'
                      : (holiday || isSunday
                          ? 'bg-rose-100 text-rose-700 hover:bg-rose-200 border border-rose-300 font-black'
                          : 'text-slate-700 hover:bg-slate-100 font-black'))
              }"
              title="Lihat detail harian tanggal ${formatIndonesianDateDisplay(ymd)}${holiday ? ` • Hari Libur Nasional: ${holiday.keterangan}` : (isSunday ? ' • Hari Minggu' : '')}">
              <span>${day}</span>
              ${isToday ? `<span class="text-[8px] uppercase font-extrabold">Hari Ini</span>` : ''}
              ${isTomorrow ? `<span class="text-[8px] uppercase font-extrabold">H+1</span>` : ''}
            </button>
            ${items.length > 0 ? `
              <span class="text-[9px] font-black px-1.5 py-0.5 rounded-md ${hasOut ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-blue-50 text-[#0077d8] border border-blue-200'}">
                ${items.length} Item
              </span>
            ` : ''}
          </div>
          ${holiday ? `
            <div class="mb-1 px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 text-[8.5px] font-black leading-tight truncate flex items-center gap-1 shadow-2xs"
              title="Hari Libur Nasional: ${holiday.keterangan}">
              <i class="fa-solid fa-flag text-rose-600 text-[7.5px] shrink-0"></i>
              <span class="truncate">Hari Libur Nasional: ${holiday.keterangan}</span>
            </div>
          ` : ''}
          <div class="space-y-1">
            ${previewItems.map(item => {
              const bongkarStatus = getScheduleBongkarStatus(item);
              const stMeta = getScheduleStatusMeta(bongkarStatus);
              const effQty = getEffectiveScheduleQty(item);
              const safeId = schedEscapeJsAttr(item.id);
              const isOut = !!item.isOutOfSchedule;
              const canDrag = isScheduleDraggable(item);
              const pdfRec = getSchedulePdfSjRecord(item);

              if (isOut) {
                return `
                  <div onclick="if (window.isDraggingScheduleCard) return; openScheduleDetailModal('${safeId}')"
                    class="schedule-month-pill group/pill px-2 py-1 rounded-md border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 text-[10px] cursor-pointer transition flex items-center justify-between gap-1 shadow-2xs"
                    title="${escapeHtml(item.namaPtSupplier)} • ${escapeHtml(item.namaBrand)} • Status: ${stMeta.label} • Tidak Ada di Jadwal (Antrian #${item.noAntrian || '-'} • ${item.noPolisi || '-'})">
                    <span class="font-extrabold truncate flex items-center gap-1 min-w-0 group-hover/pill:text-amber-900 transition-colors">
                      <i class="fa-solid fa-triangle-exclamation text-amber-600 text-[8.5px] shrink-0"></i>
                      <span class="truncate">${escapeHtml(item.namaBrand)}</span>
                    </span>
                    <div class="flex items-center gap-1 shrink-0">
                      ${pdfRec ? `<button type="button" onclick="event.stopPropagation(); downloadRecordPdfSjDo('${schedEscapeJsAttr(pdfRec.id)}')" class="px-1 py-0.2 rounded bg-rose-600 hover:bg-rose-700 text-white text-[7.5px] font-black transition cursor-pointer flex items-center gap-0.5 shadow-2xs" title="Export PDF SJ/PO/DO"><i class="fa-solid fa-file-pdf"></i> PDF</button>` : ''}
                      <span class="inline-flex items-center gap-0.5 text-[7.5px] font-extrabold px-1 py-0.2 rounded border ${stMeta.badgeClass} group-hover/pill:scale-105 transition-transform" title="Status Bongkar: ${stMeta.label}">${stMeta.shortLabel || stMeta.label}</span>
                      <span class="font-black text-[7.5px] bg-amber-200/90 text-amber-950 px-1 py-0.2 rounded border border-amber-300">Tidak Ada</span>
                    </div>
                  </div>
                `;
              }

              return `
                <div ${canDrag ? `draggable="true" ondragstart="handleScheduleCardDragStart(event, '${safeId}')" ondragend="handleScheduleCardDragEnd(event)"` : ''}
                  onclick="if (window.isDraggingScheduleCard) return; openScheduleDetailModal('${safeId}')"
                  class="schedule-month-pill group/pill px-2 py-1 rounded-md border border-slate-200/90 bg-white hover:border-[#0077d8] hover:bg-sky-50/50 text-[10px] ${canDrag ? 'schedule-draggable-card' : 'cursor-pointer'} transition flex items-center justify-between gap-1 shadow-2xs"
                  title="${escapeHtml(item.namaPtSupplier)} • ${escapeHtml(item.namaBrand)} • Status: ${stMeta.label} • Ada di Jadwal (${effQty.label})${canDrag ? ' • Tarik & lepas untuk ubah tanggal' : ''}">
                  <span class="font-extrabold truncate flex items-center gap-1 min-w-0 group-hover/pill:text-[#0077d8] transition-colors">
                    ${canDrag ? '<i class="fa-solid fa-grip-vertical text-[8px] text-slate-300 group-hover/pill:text-blue-500 shrink-0" title="Tarik & lepas untuk ubah tanggal"></i>' : '<i class="fa-solid fa-calendar-check text-blue-600 text-[8.5px] shrink-0"></i>'}
                    <span class="truncate">${escapeHtml(item.namaBrand)}</span>
                  </span>
                  <div class="flex items-center gap-1 shrink-0">
                    ${pdfRec ? `<button type="button" onclick="event.stopPropagation(); downloadRecordPdfSjDo('${schedEscapeJsAttr(pdfRec.id)}')" class="px-1 py-0.2 rounded bg-rose-600 hover:bg-rose-700 text-white text-[7.5px] font-black transition cursor-pointer flex items-center gap-0.5 shadow-2xs" title="Export PDF SJ/PO/DO"><i class="fa-solid fa-file-pdf"></i> PDF</button>` : ''}
                    <span class="inline-flex items-center gap-0.5 text-[7.5px] font-extrabold px-1 py-0.2 rounded border ${stMeta.badgeClass} group-hover/pill:scale-105 transition-transform" title="Status Bongkar: ${stMeta.label}">${stMeta.shortLabel || stMeta.label}</span>
                    <span class="font-black text-[7.5px] bg-blue-100 text-blue-900 px-1 py-0.2 rounded border border-blue-200">Ada</span>
                  </div>
                </div>
              `;
            }).join('')}
            ${remainingCount > 0 ? `
              <button type="button" onclick="selectCalendarDateAndOpenDaily('${ymd}')"
                class="w-full text-center py-1 rounded-lg bg-slate-100/90 hover:bg-[#1d236e] hover:text-white text-[9px] font-black text-[#1d236e] transition-all duration-150 shadow-2xs flex items-center justify-center gap-1 cursor-pointer hover:shadow-xs">
                +${remainingCount} Jadwal Lainnya...
              </button>
            ` : ''}
          </div>
        </div>
        ${(cellQtySummary.totalPcs > 0 || cellQtySummary.totalKoli > 0) ? `
          <div class="mt-1.5 pt-1 border-t border-slate-100 flex items-center justify-between text-[9px] font-extrabold text-slate-600">
            <span>Total:</span>
            <span class="text-emerald-700 font-black">${cellQtySummary.combinedText}</span>
          </div>
        ` : ''}
      </div>
    `);
  }

  const nextTailCount = (7 - (mobileMonthCells.length % 7)) % 7;
  for (let i = 1; i <= nextTailCount; i++) {
    const nextDateObj = new Date(year, month + 1, i);
    const nYmd = formatDateYmd(nextDateObj);
    const nDayIdx = (nextDateObj.getDay() + 6) % 7;
    mobileMonthCells.push({
      ymd: nYmd,
      dayNum: i,
      inCurrentMonth: false,
      isSunday: nDayIdx === 6,
      holiday: getIndonesianHolidayInfo(nYmd),
      items: byDateMap.get(nYmd) || []
    });
  }

  const focusedMonthYmd = String(scheduleCalendarFocusDate || '').startsWith(monthPrefix)
    ? scheduleCalendarFocusDate
    : `${monthPrefix}-01`;
  const focusedMonthDateObj = new Date(`${focusedMonthYmd}T00:00:00`);
  const focusedDayIdx = (focusedMonthDateObj.getDay() + 6) % 7;
  const focusedMonthHoliday = getIndonesianHolidayInfo(focusedMonthYmd);
  const focusedMonthItems = byDateMap.get(focusedMonthYmd) || [];
  const focusedMonthDayLabel = `${daysFull[focusedDayIdx] || ''}, ${focusedMonthDateObj.getDate()} ${monthsIndo[focusedMonthDateObj.getMonth()].slice(0, 3)}`;

  const mobileMonthHtml = `
    <div class="sm:hidden space-y-2">
      <div class="grid grid-cols-7 gap-1 text-center">
        ${daysShort.map((d, idx) => `
          <div class="py-1 text-[10px] font-black uppercase ${idx === 6 ? 'text-rose-600' : 'text-slate-500'}">${d}</div>
        `).join('')}
      </div>
      <div class="grid grid-cols-7 gap-1">
        ${mobileMonthCells.map(c => {
          const isToday = c.ymd === todayStr;
          const isSelected = c.ymd === focusedMonthYmd;
          const isRedDay = c.isSunday || !!c.holiday;
          const circleClass = isToday
            ? `bg-[#0077d8] text-white font-black ${isSelected ? 'ring-2 ring-[#1d236e] ring-offset-1' : ''}`
            : (isSelected
                ? 'bg-[#1d236e] text-white font-black'
                : (isRedDay ? 'text-rose-600 font-black' : 'text-slate-800 font-bold'));
          const dots = c.items.slice(0, c.items.length > 3 ? 2 : 3).map(it =>
            `<span class="w-1 h-1 rounded-full ${getScheduleStatusMeta(getScheduleBongkarStatus(it)).dotClass}"></span>`
          ).join('');
          const moreCountHtml = c.items.length > 3
            ? `<span class="text-[8px] font-black text-[#1d236e] leading-none">+${c.items.length - 2}</span>`
            : '';
          return `
            <button type="button" onclick="selectMobileScheduleFocusDate('${c.ymd}')"
              class="h-[44px] rounded-xl flex flex-col items-center justify-between py-1 px-0.5 cursor-pointer transition active:scale-95 ${c.inCurrentMonth ? '' : 'opacity-40'} ${isSelected && !isToday ? 'bg-indigo-50/90 border border-[#1d236e]/35' : (isToday && isSelected ? 'bg-sky-50 border border-[#0077d8]/50' : 'border border-transparent hover:bg-slate-50')}">
              <span class="w-6 h-6 rounded-full flex items-center justify-center text-[11.5px] leading-none ${circleClass}">${c.dayNum}</span>
              <span class="h-2 flex items-center justify-center gap-0.5 leading-none">
                ${dots}${moreCountHtml}
              </span>
            </button>
          `;
        }).join('')}
      </div>
      <div class="pt-2 border-t border-slate-200 space-y-1.5">
        <div class="flex items-center justify-between gap-2 px-1">
          <span class="text-xs font-black ${focusedDayIdx === 6 || focusedMonthHoliday ? 'text-rose-600' : 'text-[#1d236e]'}">
            ${focusedMonthDayLabel}
            ${focusedMonthYmd === todayStr ? '<span class="ml-1 text-[9px] font-black uppercase px-1.5 py-0.2 rounded-full bg-sky-100 text-[#0077d8]">Hari Ini</span>' : ''}
          </span>
          <span class="text-[10px] font-bold text-slate-500">${focusedMonthItems.length} Jadwal</span>
        </div>
        <div class="max-h-[280px] overflow-y-auto space-y-1.5 pr-0.5">
          ${renderMobileScheduleAgendaHtml(focusedMonthItems, focusedMonthYmd, focusedMonthHoliday)}
        </div>
      </div>
    </div>
  `;

  container.innerHTML = `
    ${mobileMonthHtml}
    <div class="hidden sm:block space-y-2">
      <!-- Swipe / Scroll Hint di Mobile -->
      <div class="flex items-center justify-between text-[11px] text-slate-500 font-semibold mb-1 sm:hidden px-1">
        <span class="flex items-center gap-1.5 text-indigo-700 font-extrabold text-[10.5px]">
          <i class="fa-solid fa-arrows-left-right text-[10px]"></i> Geser horizontal untuk melihat kalender 7 hari
        </span>
        <span class="text-[9.5px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">Sen &mdash; Min</span>
      </div>

      <!-- Container Kalender Responsif dengan Min-Width Aman di Mobile -->
      <div class="overflow-x-auto pb-2 -mx-1 px-1 sm:mx-0 sm:px-0">
        <div class="min-w-[560px] sm:min-w-0 space-y-2">
          <div class="grid grid-cols-7 gap-1.5 sm:gap-2 text-center">
            ${daysShort.map((d, idx) => `
              <div class="py-1.5 rounded-lg text-[10px] sm:text-xs font-black uppercase tracking-wider ${
                idx === 6
                  ? 'bg-rose-100 text-rose-700 border border-rose-300 shadow-2xs'
                  : 'bg-slate-100 text-[#1d236e]'
              }">
                ${d}
              </div>
            `).join('')}
          </div>
          <div class="grid grid-cols-7 gap-1.5 sm:gap-2">
            ${cells.join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// TABEL REPORTING JADWAL INBOUND HARI BERIKUTNYA (H+1) DI MONITORING SCHEDULE
// ============================================================================
function setScheduleReportDateMode(mode, customDateVal = '') {
  scheduleReportDateMode = mode || 'TOMORROW';
  const today = getTodayDateStr();
  const tomorrow = getTomorrowDateStr(today);

  if (mode === 'TOMORROW') {
    scheduleReportCustomDate = tomorrow;
  } else if (mode === 'TODAY') {
    scheduleReportCustomDate = today;
  } else if (mode === 'CUSTOM' && customDateVal) {
    scheduleReportCustomDate = customDateVal;
  }

  const sel = getEl('scheduleReportDateModeSelect');
  if (sel && sel.value !== scheduleReportDateMode) {
    sel.value = scheduleReportDateMode;
  }

  const customWrap = getEl('scheduleReportCustomDateWrap');
  const rangeWrap = getEl('scheduleReportDateRangeWrap');
  if (customWrap) {
    customWrap.classList.toggle('hidden', scheduleReportDateMode !== 'CUSTOM');
  }
  if (rangeWrap) {
    rangeWrap.classList.toggle('hidden', scheduleReportDateMode !== 'DATE_RANGE');
  }

  const dateInput = getEl('scheduleReportCustomDateInput');
  if (dateInput && scheduleReportCustomDate) {
    dateInput.value = scheduleReportCustomDate;
  }

  renderNextDayScheduleReportTable();
}

function handleScheduleReportDateModeChange(mode) {
  const chosenMode = mode || 'TOMORROW';
  const today = getTodayDateStr();
  const tomorrow = getTomorrowDateStr(today);

  scheduleReportDateMode = chosenMode;

  const customWrap = getEl('scheduleReportCustomDateWrap');
  const rangeWrap = getEl('scheduleReportDateRangeWrap');

  if (chosenMode === 'TOMORROW') {
    scheduleReportCustomDate = tomorrow;
    if (customWrap) customWrap.classList.add('hidden');
    if (rangeWrap) rangeWrap.classList.add('hidden');
  } else if (chosenMode === 'TODAY') {
    scheduleReportCustomDate = today;
    if (customWrap) customWrap.classList.add('hidden');
    if (rangeWrap) rangeWrap.classList.add('hidden');
  } else if (chosenMode === 'CUSTOM') {
    if (!scheduleReportCustomDate) scheduleReportCustomDate = tomorrow;
    const dateInput = getEl('scheduleReportCustomDateInput');
    if (dateInput) dateInput.value = scheduleReportCustomDate;
    if (customWrap) customWrap.classList.remove('hidden');
    if (rangeWrap) rangeWrap.classList.add('hidden');
  } else if (chosenMode === 'DATE_RANGE') {
    const sInput = getEl('scheduleReportStartDate');
    const eInput = getEl('scheduleReportEndDate');
    if (sInput && !sInput.value) sInput.value = today;
    if (eInput && !eInput.value) eInput.value = tomorrow;
    if (customWrap) customWrap.classList.add('hidden');
    if (rangeWrap) rangeWrap.classList.remove('hidden');
  } else if (chosenMode === 'ALL') {
    if (customWrap) customWrap.classList.add('hidden');
    if (rangeWrap) rangeWrap.classList.add('hidden');
  }

  renderNextDayScheduleReportTable();
}

function handleScheduleReportDateRangeChange() {
  renderNextDayScheduleReportTable();
}

function resetScheduleReportFilters() {
  const searchInput = getEl('scheduleReportSearchInput');
  if (searchInput) searchInput.value = '';

  const modeSel = getEl('scheduleReportDateModeSelect');
  if (modeSel) modeSel.value = 'TOMORROW';

  scheduleTableActiveStatusFilter = 'ALL';
  const statusSel = getEl('scheduleReportStatusFilter');
  if (statusSel) statusSel.value = 'ALL';

  const customWrap = getEl('scheduleReportCustomDateWrap');
  if (customWrap) customWrap.classList.add('hidden');

  const rangeWrap = getEl('scheduleReportDateRangeWrap');
  if (rangeWrap) rangeWrap.classList.add('hidden');

  const today = getTodayDateStr();
  const tomorrow = getTomorrowDateStr(today);
  scheduleReportDateMode = 'TOMORROW';
  scheduleReportCustomDate = tomorrow;

  const dateInput = getEl('scheduleReportCustomDateInput');
  if (dateInput) dateInput.value = tomorrow;

  updateTableSummaryButtonsActiveState('ALL');
  renderNextDayScheduleReportTable();
}

function getFilteredNextDayReportRecords(ignoreStatusFilter = false) {
  const list = typeof getUnifiedCalendarRecords === 'function'
    ? getUnifiedCalendarRecords()
    : (Array.isArray(scheduleInboundRecords) ? scheduleInboundRecords : []);
  const today = getTodayDateStr();
  const tomorrow = getTomorrowDateStr(today);

  let targetDate = tomorrow;
  if (scheduleReportDateMode === 'TODAY') targetDate = today;
  else if (scheduleReportDateMode === 'CUSTOM') targetDate = scheduleReportCustomDate || tomorrow;

  const statusFilterEl = getEl('scheduleReportStatusFilter');
  const stFilter = (scheduleTableActiveStatusFilter !== 'ALL')
    ? scheduleTableActiveStatusFilter
    : (statusFilterEl ? statusFilterEl.value : 'ALL');

  const searchInput = getEl('scheduleReportSearchInput');
  const searchKeyword = searchInput ? searchInput.value.trim().toLowerCase() : '';

  const startDateEl = getEl('scheduleReportStartDate');
  const endDateEl = getEl('scheduleReportEndDate');
  const startDate = startDateEl ? startDateEl.value : '';
  const endDate = endDateEl ? endDateEl.value : '';

  return list.filter(item => {
    if (!item) return false;

    // 1. Filter Tanggal
    if (scheduleReportDateMode === 'DATE_RANGE') {
      const itemDate = item.tanggalKedatangan || '';
      if (startDate && itemDate < startDate) return false;
      if (endDate && itemDate > endDate) return false;
    } else if (scheduleReportDateMode !== 'ALL') {
      if (item.tanggalKedatangan !== targetDate) {
        return false;
      }
    }

    // 2. Filter Status (dapat diabaikan jika ignoreStatusFilter = true untuk menghitung status summary counts)
    if (!ignoreStatusFilter && stFilter !== 'ALL') {
      if (!matchesScheduleStatus(item, stFilter)) {
        return false;
      }
    }

    // 3. Filter Pencarian Text
    if (searchKeyword) {
      const matchSearch =
        String(item.namaPtSupplier || '').toLowerCase().includes(searchKeyword) ||
        String(item.namaBrand || '').toLowerCase().includes(searchKeyword) ||
        String(item.nomorPo || '').toLowerCase().includes(searchKeyword) ||
        (Array.isArray(item.listNomorPo) && item.listNomorPo.some(p => String(p).toLowerCase().includes(searchKeyword))) ||
        String(item.nomorIn || item.nomorAsn || '').toLowerCase().includes(searchKeyword) ||
        (Array.isArray(item.listNomorIn) && item.listNomorIn.some(n => String(n).toLowerCase().includes(searchKeyword))) ||
        String(item.keterangan || '').toLowerCase().includes(searchKeyword) ||
        String(item.noAntrian || '').toLowerCase().includes(searchKeyword) ||
        String(item.noPolisi || '').toLowerCase().includes(searchKeyword);
      if (!matchSearch) return false;
    }

    return true;
  });
}

function quickFilterScheduleStatus(status) {
  setScheduleTableStatusFilter(status);
}

function renderNextDayScheduleReportTable() {
  const tblSec = getEl('scheduleTableSection');
  if (typeof canCurrentUserViewScheduleTable === 'function' && !canCurrentUserViewScheduleTable()) {
    if (tblSec) tblSec.classList.add('hidden');
    return;
  }
  const tbody = getEl('scheduleReportTableBody');
  const mobileList = getEl('scheduleReportMobileList');
  if (!tbody) return;
  if (tblSec) tblSec.classList.remove('hidden');

  if (typeof reconcileScheduleAndInboundRecords === 'function') {
    reconcileScheduleAndInboundRecords({ syncToCloud: false });
  }

  const today = getTodayDateStr();
  const tomorrow = getTomorrowDateStr(today);
  const targetDate = scheduleReportDateMode === 'TODAY'
    ? today
    : (scheduleReportDateMode === 'CUSTOM' ? (scheduleReportCustomDate || tomorrow) : tomorrow);

  const isTodayFilter = (scheduleReportDateMode === 'TODAY') || (scheduleReportDateMode === 'CUSTOM' && targetDate === today);

  const thArrival = getEl('thScheduleArrivalDate');
  if (thArrival) {
    thArrival.textContent = (isTodayFilter || scheduleReportDateMode === 'DATE_RANGE') ? 'Tanggal Kedatangan' : 'Estimasi Kedatangan';
  }

  const labelDateEl = getEl('scheduleReportTargetDateLabel');
  if (labelDateEl) {
    if (scheduleReportDateMode === 'ALL') {
      labelDateEl.textContent = 'Semua Tanggal Jadwal Inbound';
    } else if (scheduleReportDateMode === 'DATE_RANGE') {
      const s = getEl('scheduleReportStartDate')?.value;
      const e = getEl('scheduleReportEndDate')?.value;
      labelDateEl.textContent = `Rentang: ${s ? formatIndonesianDateDisplay(s) : 'Awal'} s/d ${e ? formatIndonesianDateDisplay(e) : 'Akhir'}`;
    } else if (targetDate === tomorrow) {
      labelDateEl.textContent = `Besok (H+1) • ${formatIndonesianDateDisplay(targetDate)}`;
    } else if (targetDate === today) {
      labelDateEl.textContent = `Hari Ini • ${formatIndonesianDateDisplay(targetDate)}`;
    } else {
      labelDateEl.textContent = formatIndonesianDateDisplay(targetDate);
    }
  }

  const allScopeRows = getFilteredNextDayReportRecords(true); // Rekap status dihitung dari seluruh record dalam cakupan tanggal
  const rows = (scheduleTableActiveStatusFilter === 'ALL') ? allScopeRows : getFilteredNextDayReportRecords(false);
  const qtySummary = formatScheduleQtyBreakdown(rows);

  // Render Bar Filter Status Tabel Interaktif (Dropdown di samping bar filter tanggal)
  renderScheduleTableStatusFilterBar(allScopeRows);

  const statusCounts = {
    'Belum Datang': 0,
    'Sudah di Gudang': 0,
    'Sedang Bongkar': 0,
    'Selesai Bongkar': 0,
    Done: 0,
    Reschedule: 0,
    'Ada di Jadwal': 0,
    'Tidak Ada di Jadwal': 0,
    'Diluar Jadwal': 0
  };
  allScopeRows.forEach(r => {
    if (r.isOutOfSchedule || String(r.status || '').toLowerCase() === 'diluar jadwal' || String(r.status || '').toLowerCase() === 'tidak ada di jadwal') {
      statusCounts['Tidak Ada di Jadwal'] += 1;
      statusCounts['Diluar Jadwal'] += 1;
    } else {
      statusCounts['Ada di Jadwal'] += 1;
    }
    const bSt = getScheduleBongkarStatus(r);
    const st = getScheduleStatusMeta(bSt).label;
    if (statusCounts.hasOwnProperty(st)) {
      statusCounts[st] += 1;
    } else {
      statusCounts['Belum Datang'] += 1;
    }
  });
  statusCounts['Diluar Jadwal'] = statusCounts['Tidak Ada di Jadwal'];

  const totalAllStatuses = Object.values(statusCounts).reduce((a, b) => a + b, 0) - (statusCounts['Diluar Jadwal'] || 0) - (statusCounts['Ada di Jadwal'] || 0);

  const setElText = (id, val) => {
    const el = getEl(id);
    if (el) el.textContent = val;
  };
  setElText('scheduleReportGrandTotalPcs', qtySummary.combinedText);
  setElText('scheduleReportTotalRowsBadge', `${rows.length.toLocaleString('id-ID')} Jadwal`);
  setElText('schedSummaryCount_SemuaStatus', totalAllStatuses.toLocaleString('id-ID'));
  setElText('schedSummaryCount_BelumDatang', statusCounts['Belum Datang'].toLocaleString('id-ID'));
  setElText('schedSummaryCount_SudahDiGudang', statusCounts['Sudah di Gudang'].toLocaleString('id-ID'));
  setElText('schedSummaryCount_SedangBongkar', statusCounts['Sedang Bongkar'].toLocaleString('id-ID'));
  setElText('schedSummaryCount_SelesaiBongkar', statusCounts['Selesai Bongkar'].toLocaleString('id-ID'));
  setElText('schedSummaryCount_Done', statusCounts.Done.toLocaleString('id-ID'));
  setElText('schedSummaryCount_Reschedule', statusCounts.Reschedule.toLocaleString('id-ID'));
  setElText('schedSummaryCount_AdaDiJadwal', (statusCounts['Ada di Jadwal'] || 0).toLocaleString('id-ID'));
  setElText('schedSummaryCount_DiluarJadwal', (statusCounts['Tidak Ada di Jadwal'] || 0).toLocaleString('id-ID'));

  updateTableSummaryButtonsActiveState(scheduleTableActiveStatusFilter);

  if (rows.length === 0) {
    const emptyMsg = `Tidak ada jadwal inbound untuk cakupan tanggal ini (${scheduleReportDateMode === 'ALL' ? 'Semua Tanggal' : (scheduleReportDateMode === 'DATE_RANGE' ? 'Rentang Tanggal Terpilih' : formatIndonesianDateDisplay(targetDate))}).`;
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="py-9 px-4 text-center text-slate-400 text-xs font-semibold">
          ${emptyMsg}
        </td>
      </tr>
    `;
    if (mobileList) {
      mobileList.innerHTML = `
        <div class="py-4 px-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center text-xs text-slate-500 font-semibold">
          <i class="fa-regular fa-calendar text-slate-400 mr-1.5"></i>${emptyMsg}
        </div>
      `;
    }
    return;
  }

  if (mobileList) {
    const canInputAsnGlobal = typeof canCurrentUserInputAsn === 'function' ? canCurrentUserInputAsn() : canUserEditSchedule({ isOutOfSchedule: false });
    mobileList.innerHTML = rows.map((item, idx) => {
      const bongkarStatus = getScheduleBongkarStatus(item);
      const stMeta = getScheduleStatusMeta(bongkarStatus);
      const effQty = getEffectiveScheduleQty(item);
      const safeId = schedEscapeJsAttr(item.id);
      const isOut = !!item.isOutOfSchedule;
      const itemStatus = String(item.status || '').trim();
      const isOriginalRescheduled = isOriginalRescheduledHistory(item);
      const isDone = itemStatus === 'Done' || bongkarStatus === 'Done';
      const canEdit = canUserEditSchedule(item);
      const pdfRec = getSchedulePdfSjRecord(item);
      const asnInfo = getScheduleAsnSummary(item);

      const poLabel = item.nomorPo ? `PO: ${escapeHtml(String(item.nomorPo))}` : '';
      const inLabel = item.nomorIn ? `IN: ${escapeHtml(String(item.nomorIn))}` : '';
      const queueLabel = item.noAntrian ? `#${escapeHtml(item.noAntrian)} &bull; ${escapeHtml(item.noPolisi || '-')}` : '';
      const metaSummary = [poLabel, inLabel, queueLabel].filter(Boolean).join(' &bull; ');

      return `
        <div class="rounded-xl border ${isOut ? 'border-amber-300 border-l-4 border-l-amber-400 bg-amber-50/25' : 'border-slate-200 bg-white'} p-2.5 shadow-2xs space-y-1.5">
          <!-- Line 1: Supplier / Brand + Tanggal / Qty -->
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="text-[10px] font-mono font-extrabold text-slate-400 shrink-0">${idx + 1}.</span>
                <span class="font-extrabold text-[12px] text-[#1d236e] truncate" title="${escapeHtml(item.namaPtSupplier)}">${escapeHtml(item.namaPtSupplier)}</span>
              </div>
              <div class="text-[11px] font-bold text-[#0077d8] truncate mt-0.5">
                ${escapeHtml(item.namaBrand || '-')} <span class="text-slate-400 font-semibold">&bull; ${formatIndonesianDateDisplay(item.tanggalKedatangan)}</span>
              </div>
            </div>
            <div class="shrink-0 text-right">
              <div class="font-black text-[12px] ${effQty.isActual ? 'text-emerald-950 font-mono' : 'text-emerald-700'} whitespace-nowrap">${effQty.label}</div>
              ${effQty.isActual && effQty.estimatedQty && effQty.estimatedQty !== effQty.qty ? `
                <div class="text-[9px] text-slate-400 font-semibold">PO: ${effQty.estimatedQty.toLocaleString('id-ID')}</div>
              ` : ''}
            </div>
          </div>

          <!-- Line 2: Status Chips + Status ASN + Info PO/Antrian/Catatan -->
          <div class="flex flex-wrap items-center gap-1">
            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold border ${stMeta.badgeClass}">
              <i class="fa-solid ${stMeta.icon} text-[8.5px]"></i>
              <span>${stMeta.label}</span>
            </span>
            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold border ${isOut ? 'border-amber-300 bg-amber-100 text-amber-900' : 'border-blue-300 bg-blue-50 text-blue-800'}">
              <i class="fa-solid ${isOut ? 'fa-triangle-exclamation text-amber-600' : 'fa-calendar-check text-blue-600'} text-[8px]"></i>
              <span>${isOut ? 'Tidak Ada di Jadwal' : 'Ada di Jadwal'}</span>
            </span>
            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold border ${asnInfo.hasAsn ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-slate-300 bg-slate-100 text-slate-600'}" title="${asnInfo.hasAsn ? ('ASN ' + escapeHtml(asnInfo.nomorAsn || '') + (asnInfo.filledByName ? ' oleh ' + escapeHtml(asnInfo.filledByName) : '')) : 'Dokumen ASN belum dilampirkan'}">
              <i class="fa-solid ${asnInfo.hasAsn ? 'fa-file-circle-check text-emerald-600' : 'fa-file-circle-exclamation text-slate-500'} text-[8px]"></i>
              <span>${asnInfo.hasAsn ? ('ASN: ' + escapeHtml(asnInfo.nomorAsn || 'Sudah dilampirkan')) : 'ASN: Belum ada'}</span>
            </span>
            ${metaSummary ? `<span class="text-[10px] font-semibold text-slate-600 truncate max-w-full">${metaSummary}</span>` : ''}
          </div>
          ${(!isOut && item.keterangan && item.keterangan !== '-') ? `
            <div class="text-[10.5px] text-slate-500 truncate">${escapeHtml(item.keterangan)}</div>
          ` : ''}

          <!-- Aksi Compact -->
          <div class="pt-1.5 border-t border-slate-100 flex flex-wrap items-center justify-end gap-1.5">
            ${asnInfo.hasAsn ? `
              <button type="button" onclick="openScheduleAsnModal('${safeId}')"
                class="min-h-[30px] px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-600 text-teal-800 hover:text-white border border-teal-300 text-[10.5px] font-extrabold transition cursor-pointer flex items-center gap-1 shadow-2xs">
                <i class="fa-solid fa-file-shield text-[9.5px]"></i> ${canInputAsnGlobal ? 'Edit ASN' : 'Lihat ASN'}
              </button>
            ` : (canInputAsnGlobal ? `
              <button type="button" onclick="openScheduleAsnModal('${safeId}')"
                class="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#0077d8] hover:bg-[#1d236e] text-white text-[10.5px] font-extrabold transition cursor-pointer flex items-center gap-1 shadow-2xs">
                <i class="fa-solid fa-file-arrow-up text-[9.5px]"></i> Input ASN
              </button>
            ` : '')}
            ${pdfRec ? `
              <button type="button" onclick="downloadRecordPdfSjDo('${schedEscapeJsAttr(pdfRec.id)}')"
                class="min-h-[30px] px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10.5px] font-extrabold transition cursor-pointer flex items-center gap-1 shadow-2xs">
                <i class="fa-solid fa-file-pdf text-[9.5px]"></i> PDF
              </button>
            ` : ''}
            ${!isOut && (typeof canCurrentUserViewCreatePo !== 'function' || canCurrentUserViewCreatePo()) ? `
              <button type="button" onclick="openCreatePoFromSchedule('${safeId}')"
                class="min-h-[30px] px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 text-[10.5px] font-extrabold transition cursor-pointer flex items-center gap-1 shadow-2xs">
                <i class="fa-solid fa-file-invoice text-[9.5px]"></i> Buat PO
              </button>
            ` : ''}
            ${canEdit ? `
              <button type="button" onclick="openScheduleEditModal('${safeId}')"
                class="min-h-[30px] px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white border border-indigo-200 text-[10.5px] font-bold transition cursor-pointer flex items-center gap-1 shadow-2xs">
                <i class="fa-solid fa-pen-to-square text-[9.5px]"></i> Edit
              </button>
            ` : ''}
            <button type="button" onclick="openScheduleDetailModal('${safeId}')" title="${isOut || isOriginalRescheduled || isDone ? 'Lihat Detail' : 'Lihat Detail & Reschedule'}"
              class="min-h-[30px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-700 text-slate-700 hover:text-white border border-slate-300 text-[10.5px] font-bold transition cursor-pointer flex items-center gap-1 shadow-2xs">
              <i class="fa-solid fa-eye text-[9.5px]"></i> Detail
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  const canInputAsnGlobal = typeof canCurrentUserInputAsn === 'function' ? canCurrentUserInputAsn() : canUserEditSchedule({ isOutOfSchedule: false });
  tbody.innerHTML = rows.map((item, idx) => {
    const bongkarStatus = getScheduleBongkarStatus(item);
    const stMeta = getScheduleStatusMeta(bongkarStatus);
    const effQty = getEffectiveScheduleQty(item);
    const safeId = schedEscapeJsAttr(item.id);
    const isOut = !!item.isOutOfSchedule;
    const itemStatus = String(item.status || '').trim();
    const isOriginalRescheduled = isOriginalRescheduledHistory(item);
    const isFromReschedule = isScheduleItemFromReschedule(item);
    const isDone = itemStatus === 'Done' || bongkarStatus === 'Done';
    const isTodayOrPast = isArrivalDateReached(item);

    const canEdit = canUserEditSchedule(item);
    const pdfRec = getSchedulePdfSjRecord(item);
    const asnInfo = getScheduleAsnSummary(item);

    const arrivalDateDisplay = isOut
      ? `<span class="text-slate-700 font-extrabold whitespace-nowrap">${formatIndonesianDateDisplay(item.tanggalKedatangan)}</span><span class="text-[9px] text-amber-600 block font-bold leading-tight">(Armada Tiba)</span>`
      : `<span class="text-[#1d236e] font-extrabold whitespace-nowrap">${formatIndonesianDateDisplay(item.tanggalKedatangan)}</span>`;

    return `
      <tr class="hover:bg-sky-50/50 transition border-b border-slate-100 last:border-b-0 text-xs ${isOut ? 'bg-amber-50/25 border-l-4 border-l-amber-400' : ''}">
        <td class="py-2.5 px-2.5 text-center font-bold text-slate-500 w-10">${idx + 1}</td>
        <td class="py-2.5 px-3 text-center whitespace-nowrap">${arrivalDateDisplay}</td>
        <td class="py-2.5 px-3 min-w-[190px] max-w-[220px]">
          <div class="font-extrabold text-[#1d236e] leading-snug truncate" title="${escapeHtml(item.namaPtSupplier)}">${escapeHtml(item.namaPtSupplier)}</div>
          <div class="font-bold text-[#0077d8] text-[11px] leading-tight mt-0.5 truncate" title="${escapeHtml(item.namaBrand || '-')}">${escapeHtml(item.namaBrand || '-')}</div>
          ${(item.nomorPo || (item.listNomorPo && item.listNomorPo.length)) ? `
            <div class="mt-0.5">
              <span class="inline-flex items-center gap-1 text-[9.5px] font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded shadow-2xs truncate max-w-full" title="Nomor PO: ${escapeHtml(item.nomorPo)}">
                <i class="fa-solid fa-file-invoice text-[8.5px] text-indigo-600 shrink-0"></i> PO: ${escapeHtml(item.nomorPo)}
              </span>
            </div>
          ` : ''}
          ${(item.nomorIn || (item.listNomorIn && item.listNomorIn.length)) ? `
            <div class="mt-0.5">
              <span class="inline-flex items-center gap-1 text-[9.5px] font-bold text-violet-800 bg-violet-50 border border-violet-200 px-1.5 py-0.5 rounded shadow-2xs truncate max-w-full" title="Nomor ASN / No. IN: ${escapeHtml(item.nomorIn)}">
                <i class="fa-solid fa-receipt text-[8.5px] text-violet-600 shrink-0"></i> IN: ${escapeHtml(item.nomorIn)}
              </span>
            </div>
          ` : ''}
          ${asnInfo.hasAsn && asnInfo.nomorAsn ? `
            <div class="mt-0.5">
              <span class="inline-flex items-center gap-1 text-[9.5px] font-extrabold text-teal-800 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded shadow-2xs truncate max-w-full" title="Dokumen ASN: ${escapeHtml(asnInfo.nomorAsn)}${asnInfo.filledByName ? ' (' + escapeHtml(asnInfo.filledByName) + ')' : ''}">
                <i class="fa-solid fa-file-shield text-[8.5px] text-teal-600 shrink-0"></i> ASN: ${escapeHtml(asnInfo.nomorAsn)}
              </span>
            </div>
          ` : ''}
          <div class="mt-1">
            ${item.noAntrian ? `
              <span class="inline-flex items-center gap-1 text-[9.5px] font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md truncate max-w-full" title="Terkoneksi dengan armada antrian #${escapeHtml(item.noAntrian)} (${escapeHtml(item.noPolisi || '-')})">
                <i class="fa-solid fa-link text-[8.5px] text-emerald-600 shrink-0"></i> #${escapeHtml(item.noAntrian)} &bull; ${escapeHtml(item.noPolisi || '-')}
              </span>
            ` : `
              <span class="inline-flex items-center gap-1 text-[9.5px] font-semibold text-slate-400 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded-md" title="Belum terkoneksi dengan armada antrian">
                <i class="fa-solid fa-link-slash text-[8.5px]"></i> Belum Terkoneksi
              </span>
            `}
          </div>
        </td>
        <td class="py-2.5 px-3 text-right whitespace-nowrap">
          <div class="font-black ${effQty.isActual ? 'text-emerald-950 font-mono text-[12.5px]' : 'text-emerald-700'}">
            ${effQty.isActual ? '<i class="fa-solid fa-boxes-packing text-[10px] text-emerald-600 mr-1" title="Qty Aktual Admin Proses Bongkar"></i>' : ''}
            ${effQty.label}
          </div>
          ${effQty.isActual && effQty.estimatedQty && effQty.estimatedQty !== effQty.qty ? `
            <div class="text-[9.5px] text-slate-400 font-semibold" title="Estimasi PO Awal: ${effQty.estimatedQty.toLocaleString('id-ID')} Pcs">
              PO: ${effQty.estimatedQty.toLocaleString('id-ID')}
            </div>
          ` : ''}
        </td>
        <td class="py-2.5 px-3 text-center whitespace-nowrap min-w-[140px]">
          <div class="flex flex-col items-center justify-center gap-1 py-0.5">
            <!-- Atas: Status Bongkar -->
            <span class="inline-flex items-center justify-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${stMeta.badgeClass} shadow-2xs w-full max-w-[138px]" title="Status Operasional Bongkar: ${stMeta.label}">
              <i class="fa-solid ${stMeta.icon} text-[9px]"></i>
              <span>${stMeta.label}</span>
            </span>
            <!-- Tengah: Akurasi Jadwal -->
            <span class="inline-flex items-center justify-center gap-1 px-2.5 py-0.5 rounded-full text-[9.5px] font-extrabold border ${isOut ? 'border-amber-300 bg-amber-100 text-amber-900' : 'border-blue-300 bg-blue-50 text-blue-800'} shadow-2xs w-full max-w-[138px]" title="Akurasi Jadwal: ${isOut ? 'Tidak Ada di Jadwal' : 'Ada di Jadwal'}">
              <i class="fa-solid ${isOut ? 'fa-triangle-exclamation text-amber-600' : 'fa-calendar-check text-blue-600'} text-[8.5px]"></i>
              <span>${isOut ? 'Tidak Ada di Jadwal' : 'Ada di Jadwal'}</span>
            </span>
            <!-- Bawah: Status ASN -->
            <span class="inline-flex items-center justify-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-extrabold border ${asnInfo.hasAsn ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-slate-300 bg-slate-100 text-slate-600'} shadow-2xs w-full max-w-[138px]" title="${asnInfo.hasAsn ? ('Dokumen ASN sudah dilampirkan: ' + escapeHtml(asnInfo.nomorAsn || '-')) : 'Dokumen ASN belum ada'}">
              <i class="fa-solid ${asnInfo.hasAsn ? 'fa-file-circle-check text-emerald-600' : 'fa-file-circle-exclamation text-slate-400'} text-[8px]"></i>
              <span>${asnInfo.hasAsn ? 'ASN: Sudah dilampirkan' : 'ASN: Belum ada'}</span>
            </span>
          </div>
        </td>
        <td class="py-2.5 px-3.5 text-slate-600 min-w-[220px] leading-relaxed">
          ${isOut ? `
            <span class="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-amber-900 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 shadow-2xs">
              <i class="fa-solid fa-triangle-exclamation text-amber-600 text-[9.5px]"></i>
              <span>tidak ada di jadwal inbound</span>
            </span>
          ` : (item.keterangan && item.keterangan !== '-' ? `
            <div class="text-[11px] text-slate-700 font-medium leading-relaxed break-words" title="${escapeHtml(item.keterangan)}">
              ${escapeHtml(item.keterangan)}
            </div>
          ` : `<span class="text-slate-400 font-mono text-xs">-</span>`)}
        </td>
        <td class="py-2.5 px-3 text-center whitespace-nowrap w-28">
          <div class="flex flex-col gap-1 items-stretch justify-center w-[90px] mx-auto">
            ${asnInfo.hasAsn ? `
              <button type="button" onclick="openScheduleAsnModal('${safeId}')" title="${canInputAsnGlobal ? 'Lihat / Edit Dokumen ASN' : 'Lihat Dokumen ASN'}"
                class="w-full px-2 py-0.5 rounded-md bg-teal-50 hover:bg-teal-600 text-teal-800 hover:text-white border border-teal-300 text-[10px] font-extrabold transition cursor-pointer flex items-center justify-center gap-1 shadow-2xs">
                <i class="fa-solid fa-file-shield text-[9px]"></i> ${canInputAsnGlobal ? 'Edit ASN' : 'Lihat ASN'}
              </button>
            ` : (canInputAsnGlobal ? `
              <button type="button" onclick="openScheduleAsnModal('${safeId}')" title="Input Nomor &amp; Lampiran ASN"
                class="w-full px-2 py-0.5 rounded-md bg-[#0077d8] hover:bg-[#1d236e] text-white text-[10px] font-extrabold transition cursor-pointer flex items-center justify-center gap-1 shadow-2xs">
                <i class="fa-solid fa-file-arrow-up text-[9px]"></i> Input ASN
              </button>
            ` : '')}
            ${pdfRec ? `
              <button type="button" onclick="downloadRecordPdfSjDo('${schedEscapeJsAttr(pdfRec.id)}')" title="Pratinjau &amp; Unduh File PDF SJ / PO / DO"
                class="w-full px-2 py-0.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-extrabold transition cursor-pointer flex items-center justify-center gap-1 shadow-2xs">
                <i class="fa-solid fa-file-pdf text-[9px]"></i> Export PDF
              </button>
            ` : ''}
            ${!isOut && (typeof canCurrentUserViewCreatePo !== 'function' || canCurrentUserViewCreatePo()) ? `
              <button type="button" onclick="openCreatePoFromSchedule('${safeId}')" title="Buat / Upload Template PO &amp; Cetak PDF PO untuk Driver"
                class="w-full px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 text-[10px] font-extrabold transition cursor-pointer flex items-center justify-center gap-1 shadow-2xs">
                <i class="fa-solid fa-file-invoice text-[9px]"></i> Buat PO
              </button>
            ` : ''}
            ${canEdit ? `
              <button type="button" onclick="openScheduleEditModal('${safeId}')" title="Edit Jadwal Inbound"
                class="w-full px-2 py-0.5 rounded-md bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white border border-indigo-200 text-[10.5px] font-bold transition cursor-pointer flex items-center justify-center gap-1 shadow-2xs">
                <i class="fa-solid fa-pen-to-square text-[9.5px]"></i> Edit
              </button>
            ` : ''}
            <button type="button" onclick="openScheduleDetailModal('${safeId}')" title="${isOut || isOriginalRescheduled || isDone ? 'Lihat Detail' : 'Lihat Detail & Reschedule'}"
              class="w-full px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-700 text-slate-700 hover:text-white border border-slate-300 text-[10.5px] font-bold transition cursor-pointer flex items-center justify-center gap-1 shadow-2xs">
              <i class="fa-solid fa-eye text-[9.5px]"></i> Detail
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function renderScheduleInboundSection() {
  if (typeof reconcileScheduleAndInboundRecords === 'function') {
    reconcileScheduleAndInboundRecords({ syncToCloud: false });
  }
  if (typeof fetchScheduleAsnStatusMap === 'function') {
    fetchScheduleAsnStatusMap(false);
  }
  initScheduleInboundView();
  updateScheduleInboundBadges();
  renderInputScheduleRecentList();

  const allowCal = typeof canCurrentUserViewScheduleCalendar === 'function' ? canCurrentUserViewScheduleCalendar() : true;
  const allowTbl = typeof canCurrentUserViewScheduleTable === 'function' ? canCurrentUserViewScheduleTable() : true;
  const allowInputSched = typeof canCurrentUserInputScheduleInbound === 'function' ? canCurrentUserInputScheduleInbound() : true;
  const calSec = getEl('scheduleCalendarSection');
  const tblSec = getEl('scheduleTableSection');
  const noAccNotice = getEl('scheduleNoAccessNotice');
  const btnCalNewSched = getEl('btnCalNewSchedule');
  const btnCalNewSchedMob = getEl('btnCalNewScheduleMobile');
  if (calSec) calSec.classList.toggle('hidden', !allowCal);
  if (tblSec) tblSec.classList.toggle('hidden', !allowTbl);
  if (noAccNotice) noAccNotice.classList.toggle('hidden', allowCal || allowTbl);
  if (btnCalNewSched) btnCalNewSched.classList.toggle('hidden', !allowInputSched);
  if (btnCalNewSchedMob) btnCalNewSchedMob.classList.toggle('hidden', !allowInputSched);

  if (allowCal) {
    renderScheduleCalendarView();
  }
  if (allowTbl) {
    renderNextDayScheduleReportTable();
  }
}

// ============================================================================
// MODAL DETAIL & RESCHEDULE SCHEDULE INBOUND
// ============================================================================
let currentModalScheduleId = '';

function toggleScheduleReschedulePanel(forceOpen) {
  const panel = getEl('schedModalReschedulePanel');
  if (!panel) return;
  const isHidden = panel.classList.contains('hidden');
  const willOpen = typeof forceOpen === 'boolean' ? forceOpen : isHidden;
  panel.classList.toggle('hidden', !willOpen);
  if (willOpen) {
    const inputNewDate = getEl('inputScheduleRescheduleNewDate');
    if (inputNewDate) {
      const earliestAllowed = typeof getEarliestAllowedScheduleDate === 'function'
        ? getEarliestAllowedScheduleDate()
        : (typeof getNextValidScheduleDate === 'function' ? getNextValidScheduleDate(getTomorrowDateStr()) : getTomorrowDateStr());
      inputNewDate.min = earliestAllowed;
      if (!inputNewDate.value || inputNewDate.value < earliestAllowed) {
        inputNewDate.value = earliestAllowed;
      }
      if (typeof handleScheduleRescheduleDateChange === 'function') {
        handleScheduleRescheduleDateChange(inputNewDate.value);
      }
    }
  } else {
    if (typeof handleScheduleRescheduleDateChange === 'function') {
      handleScheduleRescheduleDateChange('');
    }
  }
}

async function handleExecuteScheduleReschedule() {
  if (typeof canCurrentUserRescheduleInbound === 'function' && !canCurrentUserRescheduleInbound()) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin untuk melakukan Reschedule Jadwal Inbound.');
    return;
  }
  const item = (scheduleInboundRecords || []).find(x => String(x.id) === String(currentModalScheduleId));
  if (!item) {
    alert('Data Jadwal Inbound tidak ditemukan.');
    return;
  }

  const targetSt = String(item.status || '').trim();
  const targetBongkarSt = (typeof getScheduleBongkarStatus === 'function') ? getScheduleBongkarStatus(item) : targetSt;
  if (isScheduleItemRescheduled(item) || targetSt === 'Reschedule' || targetBongkarSt === 'Reschedule') {
    alert('Jadwal ini sudah dilakukan reschedule dan tidak dapat di-reschedule kembali.');
    return;
  }
  if (targetSt === 'Done' || targetBongkarSt === 'Done') {
    alert('Jadwal ini sudah berstatus Done dan tidak dapat di-reschedule.');
    return;
  }

  const newDate = String(getEl('inputScheduleRescheduleNewDate')?.value || '').trim();
  if (!newDate) {
    alert('Silakan pilih Tanggal Kedatangan Baru untuk reschedule!');
    return;
  }
  if (newDate === item.tanggalKedatangan) {
    alert('Tanggal Kedatangan Baru tidak boleh sama dengan tanggal kedatangan saat ini.');
    return;
  }

  const valCheck = typeof validateScheduleTargetDate === 'function'
    ? validateScheduleTargetDate(newDate)
    : { isValid: true };
  if (!valCheck.isValid) {
    alert(`Reschedule Ditolak:\n${valCheck.message}`);
    if (typeof handleScheduleRescheduleDateChange === 'function') {
      handleScheduleRescheduleDateChange(newDate);
    }
    return;
  }

  // 1. Update status target saat ini menjadi 'Reschedule'
  const oldDate = item.tanggalKedatangan;
  const nowMs = Date.now();
  const timeFormatted = typeof formatDateTimeFull === 'function'
    ? formatDateTimeFull(new Date(nowMs))
    : new Date(nowMs).toISOString();
  const actorName = currentUser ? (currentUser.fullName || currentUser.username) : (item.createdBy || 'Superuser');
  const actorRole = currentUser ? (currentUser.role || 'Superuser') : (item.createdByRole || 'Superuser');

  item.status = 'Reschedule';
  item.rescheduledToDate = newDate;
  item.rescheduledAt = timeFormatted;
  item.rescheduledBy = actorName;
  item.updatedAtMs = nowMs;

  // 2. Buat jadwal baru (mirroring) pada tanggal baru dengan status 'Belum Datang'
  const newId = `SCH-${nowMs}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const mirroredRecord = {
    id: newId,
    tanggalKedatangan: newDate,
    tanggalPoRelease: item.tanggalPoRelease || getTodayDateStr(),
    namaPtSupplier: item.namaPtSupplier,
    namaBrand: item.namaBrand,
    qtyPcs: Number(item.qtyPcs) || 0,
    keterangan: (item.keterangan && item.keterangan !== '-' ? `${item.keterangan} ` : '') + `(Reschedule dari ${formatIndonesianDateDisplay(oldDate)})`.trim(),
    status: 'Belum Datang',
    warehouse: item.warehouse || 'WH BEKASI',
    createdBy: actorName,
    createdByRole: actorRole,
    createdAt: timeFormatted,
    createdAtFormatted: timeFormatted,
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
    rescheduledFromId: item.id,
    rescheduledFromDate: oldDate,
    nomorPo: item.nomorPo || '',
    listNomorPo: Array.isArray(item.listNomorPo) ? [...item.listNomorPo] : (item.nomorPo ? [item.nomorPo] : []),
    nomorIn: item.nomorIn || item.nomorAsn || '',
    nomorAsn: item.nomorIn || item.nomorAsn || '',
    listNomorIn: Array.isArray(item.listNomorIn) ? [...item.listNomorIn] : (item.nomorIn ? [item.nomorIn] : []),
    qtyKoli: Number(item.qtyKoli || item.totalKoli || 0)
  };

  // Simpan record asli (berstatus Reschedule) dan record baru (berstatus Belum Datang) ke DB 9 & Local Storage
  try {
    await upsertSingleScheduleToDB9(item);
    await upsertSingleScheduleToDB9(mirroredRecord);
  } catch (err) {
    console.warn('[DB9] Gagal sinkronisasi reschedule ke DB 9 via upsert, fallback local cache:', err);
    const list = scheduleInboundRecords.slice();
    const idx = list.findIndex(x => String(x.id) === String(item.id));
    if (idx >= 0) list[idx] = item;
    list.push(mirroredRecord);
    saveScheduleInboundToLocalCache(list);
  }

  // Log Notifikasi Sistem (DB 7)
  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'RESCHEDULE_INBOUND',
      title: 'Reschedule Jadwal Inbound',
      message: `Jadwal Inbound "${item.namaPtSupplier} (${item.namaBrand})" di-reschedule dari ${formatIndonesianDateDisplay(oldDate)} ke ${formatIndonesianDateDisplay(newDate)} (Mirroring otomatis dibuat).`,
      icon: 'fa-arrows-rotate',
      badgeClass: 'bg-purple-100 text-purple-800'
    });
  }

  closeScheduleDetailModal();
  renderScheduleInboundSection();

  if (typeof showCustomToast === 'function') {
    showCustomToast(`Jadwal berhasil di-reschedule ke ${formatIndonesianDateDisplay(newDate)}! (Mirroring aktif)`, true);
  } else {
    alert(`Jadwal berhasil di-reschedule ke ${formatIndonesianDateDisplay(newDate)}!`);
  }
}

function renderSchedModalConnectionCard(item) {
  const container = getEl('schedModalConnectionContainer');
  if (!container) return;
  const pdfRec = getSchedulePdfSjRecord(item);

  if (item.isOutOfSchedule) {
    container.className = 'p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl border bg-amber-50/70 border-amber-200 text-[11px] sm:text-xs space-y-2';
    container.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="font-extrabold text-xs text-amber-900 flex items-center gap-1.5">
          <i class="fa-solid fa-triangle-exclamation text-amber-600"></i> Tidak Ada di Jadwal Inbound
        </span>
        <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-amber-200 text-amber-950 border border-amber-300">
          ARMADA LANGSUNG (GATE-IN)
        </span>
      </div>
      <p class="text-[11px] text-amber-800">
        Armada ini tercatat masuk ke gudang tanpa reservasi Schedule Inbound resmi sebelumnya.
      </p>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] pt-1">
        <div class="bg-white/80 p-2 rounded-xl border border-amber-100">
          <span class="text-[9.5px] font-bold text-slate-500 uppercase block">No. Antrian</span>
          <strong class="font-extrabold text-[#1d236e] text-xs">#${item.noAntrian || '-'}</strong>
        </div>
        <div class="bg-white/80 p-2 rounded-xl border border-amber-100">
          <span class="text-[9.5px] font-bold text-slate-500 uppercase block">No. Polisi</span>
          <strong class="font-mono font-extrabold text-slate-900 text-xs">${item.noPolisi || '-'}</strong>
        </div>
        <div class="bg-white/80 p-2 rounded-xl border border-amber-100">
          <span class="text-[9.5px] font-bold text-slate-500 uppercase block">Driver</span>
          <strong class="font-semibold text-slate-800 break-words leading-tight block text-xs" title="${escapeHtml(item.driver || '-')}">${item.driver || '-'}</strong>
        </div>
        <div class="bg-white/80 p-2 rounded-xl border border-amber-100">
          <span class="text-[9.5px] font-bold text-slate-500 uppercase block">Waktu Masuk</span>
          <strong class="font-mono font-semibold text-slate-800 text-[10.5px] block leading-tight whitespace-normal">${item.waktuMasuk || '-'}</strong>
        </div>
      </div>
      ${pdfRec ? `
        <div class="pt-2 border-t border-amber-200/80 flex flex-wrap items-center justify-between gap-2">
          <span class="text-[11px] font-bold text-rose-800 flex items-center gap-1.5">
            <i class="fa-solid fa-file-pdf text-rose-600"></i> File PDF SJ/PO/DO Tersedia
          </span>
          <button type="button" onclick="downloadRecordPdfSjDo('${schedEscapeJsAttr(pdfRec.id)}')"
            class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-extrabold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-sm"
            title="Export / Download File PDF SJ / PO / DO">
            <i class="fa-solid fa-file-pdf"></i> Export PDF SJ/PO/DO
          </button>
        </div>
      ` : ''}
    `;
    return;
  }

  const isConnected = !!(item.inbRecordId || item.noAntrian);
  const records = (typeof window !== 'undefined' && Array.isArray(window.allRecords))
    ? window.allRecords
    : (typeof allRecords !== 'undefined' && Array.isArray(allRecords) ? allRecords : []);

  if (isConnected) {
    const liveRec = records.find(r => r && (String(r.id) === String(item.inbRecordId) || (item.noAntrian && String(r.noAntrian) === String(item.noAntrian))));
    const nopol = liveRec ? (liveRec.noPolisi || item.noPolisi) : (item.noPolisi || '-');
    const antrian = liveRec ? (liveRec.noAntrian || item.noAntrian) : (item.noAntrian || '-');
    const driver = liveRec ? (liveRec.namaDriver || liveRec.driver || item.driver) : (item.driver || '-');
    const waktuMasuk = liveRec ? (liveRec.waktuMasuk || item.waktuMasuk) : (item.waktuMasuk || '-');
    const unlStatus = liveRec ? (liveRec.unloadingStatus || liveRec.status || '-') : '-';

    container.className = 'p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl border bg-emerald-50/70 border-emerald-200 text-[11px] sm:text-xs space-y-2 sm:space-y-2.5';
    container.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="font-extrabold text-xs text-emerald-900 flex items-center gap-1.5">
          <i class="fa-solid fa-link text-emerald-600"></i> Terkoneksi dengan Antrian Inbound
        </span>
        <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-emerald-200 text-emerald-950 border border-emerald-300">
          TERHUBUNG AKTIF
        </span>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] pt-1">
        <div class="bg-white/80 p-2 rounded-xl border border-emerald-100">
          <span class="text-[9.5px] font-bold text-slate-500 uppercase block">No. Antrian</span>
          <strong class="font-extrabold text-[#1d236e] text-xs">#${antrian}</strong>
        </div>
        <div class="bg-white/80 p-2 rounded-xl border border-emerald-100">
          <span class="text-[9.5px] font-bold text-slate-500 uppercase block">No. Polisi</span>
          <strong class="font-mono font-extrabold text-slate-900 text-xs">${nopol}</strong>
        </div>
        <div class="bg-white/80 p-2 rounded-xl border border-emerald-100">
          <span class="text-[9.5px] font-bold text-slate-500 uppercase block">Driver</span>
          <strong class="font-semibold text-slate-800 break-words leading-tight block text-xs" title="${escapeHtml(driver)}">${driver}</strong>
        </div>
        <div class="bg-white/80 p-2 rounded-xl border border-emerald-100">
          <span class="text-[9.5px] font-bold text-slate-500 uppercase block">Waktu Masuk</span>
          <strong class="font-mono font-semibold text-slate-800 text-[10.5px] block leading-tight whitespace-normal">${waktuMasuk}</strong>
        </div>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-200/70">
        <div class="text-[11px] text-emerald-950">
          <span>Status Alur Inbound: <strong class="font-bold text-[#1d236e]">${unlStatus}</strong></span>
        </div>
        <div class="flex items-center gap-1.5">
          ${pdfRec ? `
            <button type="button" onclick="downloadRecordPdfSjDo('${schedEscapeJsAttr(pdfRec.id)}')"
              class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-extrabold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-sm"
              title="Export / Download File PDF SJ / PO / DO">
              <i class="fa-solid fa-file-pdf"></i> Export PDF SJ/PO/DO
            </button>
          ` : ''}
          <button type="button" onclick="handleDisconnectScheduleFromInbound('${item.id}')"
            class="px-2.5 py-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-700 hover:text-rose-800 border border-rose-200 font-bold text-xs transition cursor-pointer flex items-center gap-1 shadow-2xs">
            <i class="fa-solid fa-link-slash"></i> Putuskan Koneksi
          </button>
        </div>
      </div>
    `;
  } else {
    const targetDate = item.tanggalKedatangan || '';
    let candidateArmadas = records.filter(r => r && String(r.tanggal || (r.waktuMasuk ? r.waktuMasuk.split(' ')[0] : '')).trim() === targetDate);
    if (candidateArmadas.length === 0) {
      candidateArmadas = records.slice(0, 15);
    }

    const hasCandidates = candidateArmadas.length > 0;
    let optionsHtml = hasCandidates
      ? `<option value="">-- PILIH ARMADA DARI ANTRIAN GUDANG (${candidateArmadas.length}) --</option>`
      : '<option value="">-- Belum ada armada antrian di gudang --</option>';

    candidateArmadas.forEach(r => {
      const qNum = r.noAntrian || '-';
      const plate = r.noPolisi || '-';
      const supp = r.namaSupplier || '-';
      const st = r.unloadingStatus || r.status || 'Masuk';
      const tIn = r.waktuMasuk ? (r.waktuMasuk.split(' ')[1] || r.waktuMasuk) : '-';
      optionsHtml += `<option value="${r.id}">[#${qNum}] ${plate} • ${supp} (Masuk: ${tIn} • ${st})</option>`;
    });

    container.className = 'p-2.5 sm:p-3.5 rounded-xl border bg-slate-50 border-slate-200 text-[11px] sm:text-xs space-y-2';
    container.innerHTML = `
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="w-6 h-6 rounded-lg bg-slate-200 text-slate-600 flex items-center justify-center text-[11px] shrink-0">
            <i class="fa-solid fa-link-slash"></i>
          </span>
          <div>
            <span class="font-extrabold text-xs text-slate-800 block leading-tight">Koneksi Antrian Inbound</span>
            <span class="text-[10px] text-slate-500">Sinkronkan jadwal dengan armada fisik di gerbang</span>
          </div>
        </div>
        <span class="text-[9.5px] font-extrabold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 border border-slate-300 tracking-wide uppercase">
          Belum Terkoneksi
        </span>
      </div>

      <div class="bg-white p-2 sm:p-2.5 rounded-xl border border-slate-200 shadow-2xs space-y-1.5">
        <div class="flex items-center justify-between px-0.5 text-[10px]">
          <label for="schedModalConnectArmadaSelect" class="font-bold text-slate-600 flex items-center gap-1.5 uppercase">
            <i class="fa-solid fa-truck-ramp-box text-indigo-600"></i>
            <span>Pilih Armada Dari Antrian Gudang:</span>
          </label>
          <span class="font-bold ${hasCandidates ? 'text-indigo-600' : 'text-slate-400'}">
            ${hasCandidates ? `${candidateArmadas.length} Armada Tersedia` : 'Antrian Kosong'}
          </span>
        </div>
        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div class="relative flex-1 min-w-0">
            <select id="schedModalConnectArmadaSelect"
              class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50/60 hover:bg-white focus:bg-white font-semibold text-xs text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition shadow-2xs cursor-pointer truncate">
              ${optionsHtml}
            </select>
          </div>
          <button type="button" onclick="handleConnectScheduleToArmadaInModal()"
            class="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs shrink-0 whitespace-nowrap">
            <i class="fa-solid fa-link text-[11px]"></i>
            <span>Koneksikan Sekarang</span>
          </button>
        </div>
      </div>
    `;
  }
}

function handleConnectScheduleToArmadaInModal() {
  const select = getEl('schedModalConnectArmadaSelect');
  const selectedInbId = select ? select.value : '';
  if (!selectedInbId) {
    alert('Silakan pilih Armada Antrian Inbound dari dropdown terlebih dahulu!');
    return;
  }
  handleConnectScheduleToInbound(currentModalScheduleId, selectedInbId);
}

function openScheduleDetailModal(scheduleId) {
  const cleanId = String(scheduleId || '').trim();
  const allList = typeof getUnifiedCalendarRecords === 'function' ? getUnifiedCalendarRecords() : [];
  const item = allList.find(x => String(x.id) === cleanId) ||
               (scheduleInboundRecords || []).find(x => String(x.id) === cleanId);
  const modal = getEl('scheduleDetailModal');
  if (!item || !modal) return;

  currentModalScheduleId = item.id;
  toggleScheduleReschedulePanel(false);

  const isOut = !!item.isOutOfSchedule;

  const inputNewDate = getEl('inputScheduleRescheduleNewDate');
  if (inputNewDate) {
    const earliestAllowed = typeof getEarliestAllowedScheduleDate === 'function'
      ? getEarliestAllowedScheduleDate()
      : getTomorrowDateStr();
    inputNewDate.min = earliestAllowed;
    const baseDate = item.tanggalKedatangan || (typeof getTodayDateStr === 'function' ? getTodayDateStr() : '');
    const tomorrowOfItem = getTomorrowDateStr(baseDate);
    const candidate = typeof getNextValidScheduleDate === 'function'
      ? getNextValidScheduleDate(tomorrowOfItem)
      : tomorrowOfItem;
    inputNewDate.value = (candidate < earliestAllowed) ? earliestAllowed : candidate;
  }

  const bongkarStatus = getScheduleBongkarStatus(item);
  const stMeta = getScheduleStatusMeta(bongkarStatus);
  const setElText = (id, val) => {
    const el = getEl(id);
    if (el) el.textContent = val || '-';
  };

  setElText('schedModalPtSupplier', item.namaPtSupplier);
  setElText('schedModalNamaBrand', item.namaBrand);
  setElText('schedModalTanggalKedatangan', formatIndonesianDateDisplay(item.tanggalKedatangan));
  setElText('schedModalTanggalPoRelease', isOut ? `Armada Tiba: ${item.waktuMasuk || item.tanggalKedatangan}` : formatIndonesianDateDisplay(item.tanggalPoRelease));

  const elNomorIn = getEl('schedModalNomorIn');
  const elNomorInCount = getEl('schedModalNomorInCount');
  if (elNomorIn) {
    const listIn = (Array.isArray(item.listNomorIn) && item.listNomorIn.length > 0)
      ? item.listNomorIn
      : (item.nomorIn || item.nomorAsn ? [item.nomorIn || item.nomorAsn] : []);

    if (elNomorInCount) {
      if (listIn.length > 1) {
        elNomorInCount.textContent = `${listIn.length} No. IN`;
        elNomorInCount.classList.remove('hidden');
      } else {
        elNomorInCount.classList.add('hidden');
      }
    }

    if (listIn.length === 1) {
      const val = listIn[0];
      elNomorIn.innerHTML = `
        <div class="w-full flex items-center justify-between gap-1.5 sm:gap-2 px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-white border border-violet-200 shadow-2xs transition group select-all">
          <span class="font-mono text-[10.5px] sm:text-[12.5px] font-extrabold text-violet-950 tracking-tight flex items-center gap-1 sm:gap-1.5 min-w-0 truncate">
            <i class="fa-solid fa-receipt text-[10px] sm:text-[11px] text-violet-600 shrink-0"></i>
            <span class="truncate">${escapeHtml(val)}</span>
          </span>
          <button type="button" onclick="navigator.clipboard.writeText('${escapeHtml(val)}'); if (typeof showCustomToast === 'function') showCustomToast('No. IN disalin!', true);"
            class="opacity-60 group-hover:opacity-100 text-slate-400 hover:text-violet-700 transition p-1 rounded-md text-[10px] cursor-pointer shrink-0"
            title="Salin No. IN">
            <i class="fa-solid fa-copy"></i>
          </button>
        </div>
      `;
    } else if (listIn.length > 1) {
      elNomorIn.innerHTML = listIn.map(val => `
        <span class="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-lg bg-white border border-violet-200 text-violet-950 font-mono text-[10.5px] sm:text-xs font-bold shadow-2xs select-all">
          <i class="fa-solid fa-receipt text-[10px] text-violet-600 shrink-0"></i>
          <span>${escapeHtml(val)}</span>
        </span>
      `).join('');
    } else {
      elNomorIn.innerHTML = `<span class="text-slate-400 font-mono text-xs italic">-</span>`;
    }
  }

  const elNomorPo = getEl('schedModalNomorPo');
  const elNomorPoCount = getEl('schedModalNomorPoCount');
  if (elNomorPo) {
    const listPo = (Array.isArray(item.listNomorPo) && item.listNomorPo.length > 0)
      ? item.listNomorPo
      : (item.nomorPo ? [item.nomorPo] : []);

    if (elNomorPoCount) {
      if (listPo.length > 1) {
        elNomorPoCount.textContent = `${listPo.length} No. PO`;
        elNomorPoCount.classList.remove('hidden');
      } else {
        elNomorPoCount.classList.add('hidden');
      }
    }

    if (listPo.length === 1) {
      const val = listPo[0];
      elNomorPo.innerHTML = `
        <div class="w-full flex items-center justify-between gap-1.5 sm:gap-2 px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-white border border-indigo-200 shadow-2xs transition group select-all">
          <span class="font-mono text-[10.5px] sm:text-[12.5px] font-extrabold text-indigo-950 tracking-tight flex items-center gap-1 sm:gap-1.5 min-w-0 truncate">
            <i class="fa-solid fa-file-invoice text-[10px] sm:text-[11px] text-indigo-600 shrink-0"></i>
            <span class="truncate">${escapeHtml(val)}</span>
          </span>
          <button type="button" onclick="navigator.clipboard.writeText('${escapeHtml(val)}'); if (typeof showCustomToast === 'function') showCustomToast('No. PO disalin!', true);"
            class="opacity-60 group-hover:opacity-100 text-slate-400 hover:text-indigo-700 transition p-1 rounded-md text-[10px] cursor-pointer shrink-0"
            title="Salin No. PO">
            <i class="fa-solid fa-copy"></i>
          </button>
        </div>
      `;
    } else if (listPo.length > 1) {
      elNomorPo.innerHTML = listPo.map(val => `
        <span class="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-lg bg-white border border-indigo-200 text-indigo-950 font-mono text-[10.5px] sm:text-xs font-bold shadow-2xs select-all">
          <i class="fa-solid fa-file-invoice text-[10px] text-indigo-600 shrink-0"></i>
          <span>${escapeHtml(val)}</span>
        </span>
      `).join('');
    } else {
      elNomorPo.innerHTML = `<span class="text-slate-400 font-mono text-xs italic">-</span>`;
    }
  }

  const effModalQty = getEffectiveScheduleQty(item);
  setElText('schedModalQtyPcs', effModalQty.isActual
    ? `${effModalQty.label} (Aktual Admin Bongkar)`
    : (Number(item.qtyPcs || 0) > 0
        ? `${Number(item.qtyPcs).toLocaleString('id-ID')} Pcs (Estimasi PO)`
        : (Number(item.qtyKoli || item.totalKoli || 0) > 0
            ? `${Number(item.qtyKoli || item.totalKoli).toLocaleString('id-ID')} Koli (Estimasi PO)`
            : '0 Pcs'))
  );
  setElText('schedModalKeterangan', item.keterangan || (isOut ? 'tidak ada di jadwal inbound' : '-'));
  setElText('schedModalCreatedBy', `${item.createdBy} (${item.createdByRole})`);
  setElText('schedModalWarehouse', item.warehouse || 'WH BEKASI');

  const statusBadge = getEl('schedModalStatusBadge');
  if (statusBadge) {
    statusBadge.innerHTML = `
      <div class="flex flex-wrap items-center gap-1.5">
        <span class="inline-flex items-center gap-1.5 px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-[10.5px] sm:text-xs font-extrabold border ${stMeta.badgeClass}" title="Status Operasional / Bongkar">
          <i class="fa-solid ${stMeta.icon} text-[11px]"></i>
          <span id="schedModalStatusText">${stMeta.label}</span>
        </span>
        ${isOut ? `
          <span class="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10.5px] sm:text-xs font-extrabold border border-amber-300 bg-amber-50 text-amber-900 shadow-2xs" title="Status Akurasi Jadwal">
            <i class="fa-solid fa-triangle-exclamation text-amber-600 text-[11px]"></i>
            <span>Tidak Ada di Jadwal</span>
          </span>
        ` : `
          <span class="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10.5px] sm:text-xs font-extrabold border border-blue-300 bg-blue-50 text-blue-900 shadow-2xs" title="Status Akurasi Jadwal">
            <i class="fa-solid fa-calendar-check text-blue-600 text-[11px]"></i>
            <span>Ada di Jadwal</span>
          </span>
        `}
      </div>
    `;
  }

  const itemStatus = String(item.status || '').trim();
  const isOriginalRescheduled = isOriginalRescheduledHistory(item);
  const isFromReschedule = isScheduleItemFromReschedule(item);
  const isDone = itemStatus === 'Done' || bongkarStatus === 'Done';
  const isTodayOrPast = isArrivalDateReached(item);

  const canReschedRole = typeof canCurrentUserRescheduleInbound === 'function' ? canCurrentUserRescheduleInbound() : true;
  const canResched = !isOut && !isOriginalRescheduled && !isDone && canReschedRole;

  const canEdit = canUserEditSchedule(item);
  const canDel = canUserDeleteSchedule(item);
  const isSuperOverrideActive = !isOut && typeof canCurrentUserSuperuserEditDeleteSchedule === 'function' && canCurrentUserSuperuserEditDeleteSchedule() && (isDone || isTodayOrPast || isFromReschedule || isOriginalRescheduled);
  const isExtendedEditOverrideActive = !isOut && !isSuperOverrideActive && typeof canCurrentUserExtendedEditScheduleInbound === 'function' && canCurrentUserExtendedEditScheduleInbound() && (isDone || isTodayOrPast || isFromReschedule || isOriginalRescheduled);

  const btnEdit = getEl('btnSchedModalEdit');
  if (btnEdit) {
    btnEdit.style.display = canEdit ? '' : 'none';
    btnEdit.onclick = () => editScheduleInboundInForm(item.id);
  }
  const btnDel = getEl('btnSchedModalDelete');
  if (btnDel) {
    btnDel.style.display = canDel ? '' : 'none';
    btnDel.onclick = () => deleteScheduleInboundFromDB9(item.id);
  }
  const btnResched = getEl('btnSchedModalReschedule');
  if (btnResched) {
    btnResched.style.display = canResched ? '' : 'none';
  }
  const btnCreatePoModal = getEl('btnSchedModalCreatePo');
  if (btnCreatePoModal) {
    const canPo = !isOut && (typeof canCurrentUserViewCreatePo !== 'function' || canCurrentUserViewCreatePo());
    btnCreatePoModal.style.display = canPo ? '' : 'none';
    btnCreatePoModal.onclick = () => {
      closeScheduleDetailModal();
      openCreatePoFromSchedule(item.id);
    };
  }

  const lockNotice = getEl('schedModalRescheduleLockNotice');
  if (lockNotice) {
    if (isOut) {
      lockNotice.classList.add('hidden');
    } else {
      const superOverrideBadgeHtml = isSuperOverrideActive ? `
        <div class="mt-1.5 flex items-center gap-1.5">
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-100 text-purple-900 border border-purple-200 text-[10px] font-extrabold shadow-2xs">
            <i class="fa-solid fa-user-shield text-purple-700"></i> Edit &amp; Hapus Diizinkan (Superuser)
          </span>
        </div>
      ` : (isExtendedEditOverrideActive ? `
        <div class="mt-1.5 flex items-center gap-1.5">
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-900 border border-indigo-200 text-[10px] font-extrabold shadow-2xs">
            <i class="fa-solid fa-file-pen text-indigo-700"></i> Edit Data Diizinkan (Tanpa Ubah Tanggal &amp; Hapus)
          </span>
        </div>
      ` : '');

      if (isOriginalRescheduled) {
        const targetDateDisplay = item.rescheduledToDate ? formatIndonesianDateDisplay(item.rescheduledToDate) : '';
        lockNotice.className = 'p-2.5 rounded-xl bg-purple-50/90 border border-purple-200 text-purple-900 text-xs flex items-center gap-2.5 shadow-2xs';
        lockNotice.innerHTML = `
          <div class="w-6 h-6 rounded-lg bg-purple-100 border border-purple-200 text-purple-700 flex items-center justify-center shrink-0">
            <i class="fa-solid fa-lock text-[11px]"></i>
          </div>
          <div class="leading-tight">
            <strong class="font-extrabold text-purple-950 block">Jadwal Asal Telah Di-Reschedule</strong>
            <span class="text-[10.5px] text-purple-800">Jadwal asal ini telah di-reschedule ${targetDateDisplay ? `ke tanggal <strong>${targetDateDisplay}</strong>` : ''} dan terkunci sebagai riwayat audit historis.</span>
            ${superOverrideBadgeHtml}
          </div>
        `;
        lockNotice.classList.remove('hidden');
      } else if (isDone) {
        lockNotice.className = 'p-2.5 rounded-xl bg-emerald-50/90 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2.5 shadow-2xs';
        lockNotice.innerHTML = `
          <div class="w-6 h-6 rounded-lg bg-emerald-100 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
            <i class="fa-solid fa-circle-check text-[11px]"></i>
          </div>
          <div class="leading-tight">
            <strong class="font-extrabold text-emerald-950 block">Jadwal Selesai Inbound (Done)</strong>
            <span class="text-[10.5px] text-emerald-800">Armada telah menyelesaikan seluruh proses inbound dan jadwal ini telah terkunci permanen.</span>
            ${superOverrideBadgeHtml}
          </div>
        `;
        lockNotice.classList.remove('hidden');
      } else if (isFromReschedule && !isTodayOrPast) {
        lockNotice.className = 'p-2.5 rounded-xl bg-purple-50/90 border border-purple-200 text-purple-900 text-xs flex items-center gap-2.5 shadow-2xs';
        lockNotice.innerHTML = `
          <div class="w-6 h-6 rounded-lg bg-purple-100 border border-purple-200 text-purple-700 flex items-center justify-center shrink-0">
            <i class="fa-solid fa-arrows-rotate text-[11px]"></i>
          </div>
          <div class="leading-tight">
            <strong class="font-extrabold text-purple-950 block">Jadwal Hasil Reschedule: Edit Detail Dikunci</strong>
            <span class="text-[10.5px] text-purple-800">Jadwal ini merupakan hasil reschedule sehingga detailnya tidak dapat diedit secara normal.</span>
            ${superOverrideBadgeHtml}
          </div>
        `;
        lockNotice.classList.remove('hidden');
      } else if (isTodayOrPast) {
        lockNotice.className = 'p-2.5 rounded-xl bg-amber-50/90 border border-amber-200 text-amber-900 text-xs flex items-center gap-2.5 shadow-2xs';
        lockNotice.innerHTML = `
          <div class="w-6 h-6 rounded-lg bg-amber-100 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
            <i class="fa-solid fa-calendar-day text-[11px]"></i>
          </div>
          <div class="leading-tight">
            <strong class="font-extrabold text-amber-950 block">Hari Berjalan: Edit &amp; Hapus Dikunci</strong>
            <span class="text-[10.5px] text-amber-800">Pada hari kedatangan, jadwal dikunci untuk menjaga integritas antrian.</span>
            ${superOverrideBadgeHtml}
          </div>
        `;
        lockNotice.classList.remove('hidden');
      } else {
        lockNotice.classList.add('hidden');
      }
    }
  }

  renderSchedModalConnectionCard(item);

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeScheduleDetailModal() {
  const modal = getEl('scheduleDetailModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
  toggleScheduleReschedulePanel(false);
  if (typeof handleScheduleRescheduleDateChange === 'function') {
    handleScheduleRescheduleDateChange('');
  }
}

// ============================================================================
// EXPORT LAPORAN SCHEDULE INBOUND KE EXCEL / CSV
// ============================================================================
function buildScheduleInboundExportRows(sourceList) {
  const list = Array.isArray(sourceList) ? sourceList : getFilteredNextDayReportRecords();
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const targetDate = scheduleReportDateMode === 'ALL'
    ? 'ALL'
    : (scheduleReportDateMode === 'TODAY'
        ? today
        : (scheduleReportDateMode === 'CUSTOM' && scheduleReportCustomDate ? scheduleReportCustomDate : getTomorrowDateStr()));
  const isTodayFilter = (scheduleReportDateMode === 'TODAY') || (scheduleReportDateMode === 'CUSTOM' && targetDate === today);
  const arrivalColName = isTodayFilter ? 'Tanggal Kedatangan' : 'Estimasi Kedatangan';

  return list.map((item, idx) => {
    const eff = getEffectiveScheduleQty(item);
    const bongkarStatus = getScheduleBongkarStatus(item);
    const akurasiStatus = item.isOutOfSchedule
      ? 'Tidak Ada di Jadwal'
      : 'Ada di Jadwal';

    return {
      'No': idx + 1,
      [arrivalColName]: item.tanggalKedatangan || '',
      'Nama PT Supplier': item.namaPtSupplier || '',
      'Nama Brand': item.namaBrand || '',
      'Nomor PO': item.nomorPo || '-',
      'Nomor ASN / IN': item.nomorIn || item.nomorAsn || '-',
      'Qty (Pcs / Koli)': eff.label,
      'Akurasi Jadwal': akurasiStatus,
      'Keterangan': item.keterangan || (item.isOutOfSchedule ? 'tidak ada di jadwal inbound' : '-'),
      'Status': bongkarStatus
    };
  });
}

function exportScheduleInboundReport(format = 'xlsx') {
  const fmt = String(format || 'xlsx').toLowerCase();
  const rows = getFilteredNextDayReportRecords();
  if (!rows || rows.length === 0) {
    alert('Tidak ada data Jadwal Inbound pada tabel laporan saat ini untuk diekspor!');
    return;
  }

  const exportData = buildScheduleInboundExportRows(rows);
  const dateStr = scheduleReportDateMode === 'ALL' ? 'All_Dates' : (scheduleReportCustomDate || getTomorrowDateStr());

  if (fmt === 'csv' || typeof XLSX === 'undefined') {
    const headers = Object.keys(exportData[0]);
    const csvLines = [
      headers.join(','),
      ...exportData.map(row =>
        headers.map(h => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(',')
      )
    ];
    const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Jadwal_Inbound_WH_Bekasi_${dateStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  } else {
    const ws = XLSX.utils.json_to_sheet(exportData);
    ws['!cols'] = [
      { wch: 6 }, { wch: 20 }, { wch: 28 }, { wch: 24 },
      { wch: 18 }, { wch: 18 }, { wch: 16 }, { wch: 20 },
      { wch: 28 }, { wch: 16 }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'JADWAL INBOUND');
    XLSX.writeFile(wb, `Jadwal_Inbound_WH_Bekasi_${dateStr}.xlsx`);
  }

  if (typeof showCustomToast === 'function') {
    showCustomToast(`Berhasil mengekspor ${exportData.length} baris Jadwal Inbound!`, true);
  }
}

// ============================================================================
// MODUL SURAT JALAN / TEMPLATE PO & GENERATE PDF UNTUK DRIVER SUPPLIER (v1.5.7)
// ============================================================================
let createPoActiveInputMode = 'BULK'; // 'BULK' | 'MANUAL'
let createPoDraftItems = [];
let createPoEditingId = '';
let createPoPreviewPdfBlobUrl = '';
let createPoCurrentPreviewId = '';

function ensureMasterSkuLoadedForCreatePo() {
  if ((!Array.isArray(window.masterSkuRecords) || window.masterSkuRecords.length === 0) && typeof loadMasterSkuFromDB8 === 'function') {
    loadMasterSkuFromDB8(false).catch(() => {});
  }
}

function lookupMasterSkuForCreatePo(skuCode) {
  const code = String(skuCode || '').trim().toUpperCase();
  if (!code) return null;
  const list = Array.isArray(window.masterSkuRecords)
    ? window.masterSkuRecords
    : (typeof masterSkuRecords !== 'undefined' && Array.isArray(masterSkuRecords) ? masterSkuRecords : []);
  return list.find(item => item && String(item.kodeSku || '').trim().toUpperCase() === code) || null;
}

/**
 * Validasi Penolakan Ketat terhadap Master SKU:
 * Jika terdapat 1 atau lebih SKU Produk yang tidak ditemukan di Master SKU
 * ATAU memiliki skuDeskripsi kosong, tolak sepenuhnya dan kembalikan daftar baris yang gagal.
 */
function validateCreatePoItemsAgainstMasterSku(rawItems) {
  const items = Array.isArray(rawItems) ? rawItems : [];
  const missingList = [];
  const resolvedItems = [];

  items.forEach((row, idx) => {
    const rowNumber = Number(row.rowNumber || (idx + 2));
    const skuCode = String(row.skuProduk || row.kodeSku || '').trim().toUpperCase();
    const qty = Math.max(0, Number(row.qty || 0) || 0);
    const basePrice = row.basePrice !== undefined && row.basePrice !== null ? String(row.basePrice).trim() : '';
    const tanggalKadaluarsa = row.tanggalKadaluarsa !== undefined && row.tanggalKadaluarsa !== null ? String(row.tanggalKadaluarsa).trim() : '';

    if (!skuCode) {
      missingList.push({
        rowNumber,
        skuProduk: '(KOSONG)',
        reason: 'Kolom SKU Produk kosong pada baris ini'
      });
      return;
    }

    const matched = lookupMasterSkuForCreatePo(skuCode);
    const desc = matched ? String(matched.skuDeskripsi || '').trim() : '';
    const varian = matched ? String(matched.skuVarian || '').trim() : '';

    if (!matched || !desc) {
      missingList.push({
        rowNumber,
        skuProduk: skuCode,
        reason: !matched
          ? 'SKU Produk belum terdaftar di Master SKU'
          : 'SKU Deskripsi masih kosong di Master SKU'
      });
      return;
    }

    resolvedItems.push({
      id: row.id || `POI-${Date.now()}-${idx + 1}`,
      rowNumber,
      skuProduk: matched.kodeSku || skuCode,
      skuDeskripsi: desc,
      skuVarian: varian || '-',
      qty: qty > 0 ? qty : 1,
      basePrice,
      tanggalKadaluarsa
    });
  });

  return {
    valid: missingList.length === 0 && resolvedItems.length > 0,
    missingList,
    resolvedItems
  };
}

function openCreatePoSkuRejectModal(missingList, sourceTitle = 'Bulk Upload Template PO') {
  const modal = getEl('createPoSkuRejectModal');
  const titleEl = getEl('createPoSkuRejectSourceTitle');
  const countEl = getEl('createPoSkuRejectCountBadge');
  const tbody = getEl('createPoSkuRejectTbody');
  const mobileList = getEl('createPoSkuRejectMobileList');
  const btnGoMaster = getEl('btnCreatePoGoToMasterSku');
  const items = Array.isArray(missingList) ? missingList : [];

  if (titleEl) titleEl.textContent = sourceTitle;
  if (countEl) countEl.textContent = `${items.length} SKU Ditolak`;

  if (tbody) {
    tbody.innerHTML = items.map((m, idx) => `
      <tr class="border-b border-rose-100 last:border-b-0 hover:bg-rose-50/60 text-xs">
        <td class="py-2 px-3 text-center font-bold text-slate-500">${idx + 1}</td>
        <td class="py-2 px-3 text-center font-mono font-extrabold text-rose-700">Baris #${escapeHtml(m.rowNumber)}</td>
        <td class="py-2 px-3 font-mono font-black text-slate-900">${escapeHtml(m.skuProduk)}</td>
        <td class="py-2 px-3 text-rose-700 font-semibold">
          <i class="fa-solid fa-circle-xmark mr-1"></i>${escapeHtml(m.reason || 'Belum terdaftar di Master SKU')}
        </td>
      </tr>
    `).join('');
  }

  if (mobileList) {
    mobileList.innerHTML = items.map((m, idx) => `
      <div class="p-2.5 bg-white space-y-1">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-mono font-extrabold text-[10.5px] shrink-0 tabular-nums">Baris #${escapeHtml(m.rowNumber)}</span>
            <span class="font-mono font-black text-xs text-slate-900 truncate tabular-nums">${escapeHtml(m.skuProduk)}</span>
          </div>
          <span class="text-[10px] font-bold text-slate-500 shrink-0 tabular-nums">#${idx + 1}</span>
        </div>
        <div class="text-[11px] text-rose-700 font-semibold flex items-start gap-1.5 leading-snug">
          <i class="fa-solid fa-circle-xmark mt-0.5 shrink-0" aria-hidden="true"></i>
          <span>${escapeHtml(m.reason || 'Belum terdaftar di Master SKU')}</span>
        </div>
      </div>
    `).join('');
  }

  if (btnGoMaster) {
    const canManageSku = typeof canCurrentUserManageMasterSku === 'function'
      ? canCurrentUserManageMasterSku()
      : (typeof canCurrentUserViewMasterSku === 'function' ? canCurrentUserViewMasterSku() : true);
    btnGoMaster.classList.toggle('hidden', !canManageSku);
  }

  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }
}

function closeCreatePoSkuRejectModal() {
  const modal = getEl('createPoSkuRejectModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function openMasterSkuFromRejectModal() {
  closeCreatePoSkuRejectModal();
  closeCreatePoModal();
  if (typeof switchTab === 'function') {
    switchTab('mastersku');
  }
}

function downloadCreatePoTemplateExcel() {
  const sampleSkus = Array.isArray(window.masterSkuRecords) && window.masterSkuRecords.length >= 2
    ? [window.masterSkuRecords[0].kodeSku, window.masterSkuRecords[1].kodeSku]
    : ['8992761136017', '8992761136024'];

  const rows = [
    {
      'SKU Produk': sampleSkus[0],
      'Qty': 120,
      'Base Price': 15000,
      'Tanggal Kadaluarsa': '2027-12-31'
    },
    {
      'SKU Produk': sampleSkus[1],
      'Qty': 60,
      'Base Price': 22500,
      'Tanggal Kadaluarsa': '2027-10-15'
    }
  ];

  if (typeof XLSX !== 'undefined') {
    const ws = XLSX.utils.json_to_sheet(rows, {
      header: ['SKU Produk', 'Qty', 'Base Price', 'Tanggal Kadaluarsa']
    });
    ws['!cols'] = [
      { wch: 24 },
      { wch: 12 },
      { wch: 16 },
      { wch: 20 }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'IMPORT');
    XLSX.writeFile(wb, 'Template_Upload_PO.xlsx');
  } else {
    const csvContent = '\uFEFFSKU Produk,Qty,Base Price,Tanggal Kadaluarsa\r\n' +
      rows.map(r => `"${r['SKU Produk']}",${r['Qty']},${r['Base Price']},"${r['Tanggal Kadaluarsa']}"`).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Template_Upload_PO.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  if (typeof showCustomToast === 'function') {
    showCustomToast('Template_Upload_PO.xlsx (Sheet IMPORT) berhasil diunduh!', true);
  }
}

function formatExcelDateCellForPo(val) {
  if (val === undefined || val === null || val === '') return '';
  if (val instanceof Date && !isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof val === 'number' && val > 25000 && val < 80000) {
    // Excel serial date conversion
    const utcDays = Math.floor(val - 25569);
    const dt = new Date(utcDays * 86400 * 1000);
    if (!isNaN(dt.getTime())) {
      const y = dt.getUTCFullYear();
      const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
      const d = String(dt.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }
  return String(val).trim();
}

function parseCreatePoWorkbookRows(rawRows) {
  if (!Array.isArray(rawRows) || rawRows.length === 0) {
    return { error: 'File Excel/CSV kosong atau tidak memiliki baris data.' };
  }

  // Periksa keberadaan kolom wajib secara fleksibel (case-insensitive & trim spasi)
  const firstRowKeys = Object.keys(rawRows[0] || {});
  const findMatchingHeader = (candidates) => {
    for (const key of firstRowKeys) {
      const norm = String(key || '').trim().toLowerCase().replace(/\s+/g, ' ');
      if (candidates.includes(norm)) return key;
    }
    return null;
  };

  const skuHeaderKey = findMatchingHeader(['sku produk', 'sku', 'kode sku', 'sku / barcode', 'barcode', 'kode barang']);
  const qtyHeaderKey = findMatchingHeader(['qty', 'quantity', 'kuantitas', 'jumlah', 'qty pcs']);
  const priceHeaderKey = findMatchingHeader(['base price', 'baseprice', 'harga', 'price']);
  const expHeaderKey = findMatchingHeader(['tanggal kadaluarsa', 'tanggal kedaluwarsa', 'expired date', 'exp date', 'kadaluarsa']);

  if (!skuHeaderKey || !qtyHeaderKey) {
    return {
      error: 'Format header tidak sesuai Template_Upload_PO! Pastikan file memiliki kolom wajib "SKU Produk" dan "Qty".'
    };
  }

  const parsedItems = [];
  for (let i = 0; i < rawRows.length; i++) {
    const r = rawRows[i] || {};
    const rawSku = String(r[skuHeaderKey] !== undefined && r[skuHeaderKey] !== null ? r[skuHeaderKey] : '').trim();
    const rawQtyStr = String(r[qtyHeaderKey] !== undefined && r[qtyHeaderKey] !== null ? r[qtyHeaderKey] : '').replace(/,/g, '').trim();
    const rawPrice = priceHeaderKey && r[priceHeaderKey] !== undefined && r[priceHeaderKey] !== null ? String(r[priceHeaderKey]).trim() : '';
    const rawExp = expHeaderKey ? formatExcelDateCellForPo(r[expHeaderKey]) : '';

    // Abaikan baris yang benar-benar kosong di akhir sheet
    if (!rawSku && !rawQtyStr && !rawPrice && !rawExp) continue;

    const numQty = Number(rawQtyStr);
    if (!Number.isFinite(numQty) || numQty <= 0) {
      return {
        error: `Nilai Qty tidak valid pada baris Excel #${i + 2} (SKU: ${rawSku || 'Kosong'}). Kolom "Qty" wajib berupa angka lebih dari 0.`
      };
    }

    parsedItems.push({
      rowNumber: i + 2,
      skuProduk: rawSku.toUpperCase(),
      qty: Math.round(numQty),
      basePrice: rawPrice,
      tanggalKadaluarsa: rawExp
    });
  }

  if (parsedItems.length === 0) {
    return { error: 'Tidak ada baris item SKU yang dapat dibaca dari file tersebut.' };
  }

  return { items: parsedItems };
}

async function handleCreatePoExcelUpload(event) {
  if (typeof canCurrentUserBulkUploadPo === 'function' && !canCurrentUserBulkUploadPo()) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin Bulk Upload Template PO (.xlsx / .csv)!');
    if (event && event.target) event.target.value = '';
    return;
  }

  const file = event && event.target && event.target.files ? event.target.files[0] : null;
  if (!file) return;

  // Pastikan data Master SKU sudah dimuat
  if ((!Array.isArray(window.masterSkuRecords) || window.masterSkuRecords.length === 0) && typeof loadMasterSkuFromDB8 === 'function') {
    await loadMasterSkuFromDB8(false);
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    if (typeof XLSX === 'undefined') {
      alert('Pustaka SheetJS (XLSX) belum termuat di browser.');
      return;
    }
    const workbook = XLSX.read(arrayBuffer, { type: 'array', cellDates: true });
    // Prioritaskan sheet bernama IMPORT jika ada, sesuai Template_Upload_PO.xlsx
    const targetSheetName = workbook.SheetNames.find(n => String(n).trim().toUpperCase() === 'IMPORT') || workbook.SheetNames[0];
    const sheet = workbook.Sheets[targetSheetName];
    const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

    const parsed = parseCreatePoWorkbookRows(rawRows);
    if (parsed.error) {
      alert(parsed.error);
      if (event && event.target) event.target.value = '';
      return;
    }

    // Validasi Penolakan Ketat terhadap Master SKU
    const validation = validateCreatePoItemsAgainstMasterSku(parsed.items);
    if (!validation.valid) {
      openCreatePoSkuRejectModal(validation.missingList, `Bulk Upload File: ${file.name}`);
      if (event && event.target) event.target.value = '';
      return;
    }

    // Semua SKU valid & ter-auto-link ke Master SKU! Pertahankan seluruh baris termasuk multi-batch SKU yang sama
    createPoDraftItems = validation.resolvedItems.map((item, idx) => ({
      ...item,
      id: `POI-${Date.now()}-${idx + 1}`,
      rowNumber: idx + 1
    }));

    renderCreatePoDraftItemsTable();
    const statusEl = getEl('createPoUploadFileStatus');
    if (statusEl) {
      const totalQty = createPoDraftItems.reduce((sum, it) => sum + (Number(it.qty) || 0), 0);
      statusEl.className = 'mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-2.5 py-2 text-[11px] font-bold text-emerald-900';
      statusEl.innerHTML = `
        <div class="flex items-center gap-1.5 min-w-0 flex-1">
          <i class="fa-solid fa-circle-check text-emerald-700 shrink-0" aria-hidden="true"></i>
          <div class="min-w-0">
            <div class="truncate font-extrabold text-emerald-950">${escapeHtml(file.name)}</div>
            <div class="text-[10.5px] font-semibold text-emerald-800 tabular-nums">${createPoDraftItems.length} baris SKU &bull; Total Qty: ${totalQty.toLocaleString('id-ID')}</div>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" onclick="getEl('createPoExcelFileInput')?.click()" aria-label="Ganti file Excel"
            class="min-h-[36px] sm:min-h-0 px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[11px] transition cursor-pointer flex items-center gap-1">
            <i class="fa-solid fa-arrows-rotate text-[10px]" aria-hidden="true"></i> Ganti
          </button>
          <button type="button" onclick="clearCreatePoDraftItems()" aria-label="Hapus file Excel dan kosongkan daftar"
            class="min-h-[36px] sm:min-h-0 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px] transition cursor-pointer flex items-center gap-1">
            <i class="fa-solid fa-trash-can text-[10px]" aria-hidden="true"></i> Hapus
          </button>
        </div>
      `;
      statusEl.classList.remove('hidden');
    }
  } catch (err) {
    console.error('[IMS Create PO Upload Error]', err);
    alert('Gagal membaca file Excel/CSV: ' + (err.message || 'Format file tidak didukung.'));
  } finally {
    if (event && event.target) event.target.value = '';
  }
}

function switchCreatePoInputMode(mode) {
  const targetMode = String(mode || 'BULK').toUpperCase() === 'MANUAL' ? 'MANUAL' : 'BULK';
  if (targetMode === 'MANUAL' && typeof canCurrentUserCreatePoManual === 'function' && !canCurrentUserCreatePoManual()) {
    alert('Role Anda tidak memiliki izin Input Item PO Manual!');
    return;
  }
  if (targetMode === 'BULK' && typeof canCurrentUserBulkUploadPo === 'function' && !canCurrentUserBulkUploadPo()) {
    alert('Role Anda tidak memiliki izin Bulk Upload Template PO!');
    return;
  }

  createPoActiveInputMode = targetMode;
  const bulkPanel = getEl('createPoBulkModePanel');
  const manualPanel = getEl('createPoManualModePanel');
  const btnBulk = getEl('btnCreatePoModeBulk');
  const btnManual = getEl('btnCreatePoModeManual');

  if (bulkPanel) bulkPanel.classList.toggle('hidden', targetMode !== 'BULK');
  if (manualPanel) manualPanel.classList.toggle('hidden', targetMode !== 'MANUAL');

  if (btnBulk) {
    btnBulk.className = targetMode === 'BULK'
      ? 'flex-1 min-h-[38px] sm:min-h-0 py-2 px-2 sm:px-3 rounded-lg sm:rounded-xl font-extrabold text-xs bg-[#1d236e] text-white shadow-sm transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077d8]'
      : 'flex-1 min-h-[38px] sm:min-h-0 py-2 px-2 sm:px-3 rounded-lg sm:rounded-xl font-bold text-xs bg-white text-slate-600 hover:bg-slate-100 border border-slate-200 transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077d8]';
    if (typeof btnBulk.setAttribute === 'function') {
      btnBulk.setAttribute('aria-selected', targetMode === 'BULK' ? 'true' : 'false');
    }
  }
  if (btnManual) {
    btnManual.className = targetMode === 'MANUAL'
      ? 'flex-1 min-h-[38px] sm:min-h-0 py-2 px-2 sm:px-3 rounded-lg sm:rounded-xl font-extrabold text-xs bg-[#0077d8] text-white shadow-sm transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077d8]'
      : 'flex-1 min-h-[38px] sm:min-h-0 py-2 px-2 sm:px-3 rounded-lg sm:rounded-xl font-bold text-xs bg-white text-slate-600 hover:bg-slate-100 border border-slate-200 transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077d8]';
    if (typeof btnManual.setAttribute === 'function') {
      btnManual.setAttribute('aria-selected', targetMode === 'MANUAL' ? 'true' : 'false');
    }
  }
}

function handleCreatePoManualSkuInput(val, suppressDropdown = false) {
  const query = String(val || '').trim();
  const descEl = getEl('createPoManualSkuDescPreview');
  const varEl = getEl('createPoManualSkuVarianPreview');
  const statusBadge = getEl('createPoManualSkuMatchBadge');
  const dropdown = getEl('createPoManualSkuDropdown');

  const exactMatch = lookupMasterSkuForCreatePo(query);
  if (exactMatch && String(exactMatch.skuDeskripsi || '').trim()) {
    if (descEl) descEl.value = exactMatch.skuDeskripsi;
    if (varEl) varEl.value = exactMatch.skuVarian || '-';
    if (statusBadge) {
      statusBadge.className = 'shrink-0 max-w-[55%] sm:max-w-none truncate inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300';
      statusBadge.innerHTML = '<i class="fa-solid fa-circle-check shrink-0" aria-hidden="true"></i><span class="truncate sm:hidden">Terdaftar</span><span class="hidden sm:inline">Terdaftar di Master SKU</span>';
    }
  } else {
    if (descEl) descEl.value = '';
    if (varEl) varEl.value = '';
    if (statusBadge) {
      if (!query) {
        statusBadge.className = 'shrink-0 max-w-[55%] sm:max-w-none truncate inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200';
        statusBadge.innerHTML = '<i class="fa-solid fa-barcode shrink-0" aria-hidden="true"></i><span class="truncate sm:hidden">Ketik SKU / Nama</span><span class="hidden sm:inline">Ketik Kode SKU / Nama Produk</span>';
      } else {
        statusBadge.className = 'shrink-0 max-w-[55%] sm:max-w-none truncate inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-300';
        statusBadge.innerHTML = '<i class="fa-solid fa-triangle-exclamation shrink-0" aria-hidden="true"></i><span class="truncate sm:hidden">Belum Terdaftar</span><span class="hidden sm:inline">Belum Terdaftar di Master SKU</span>';
      }
    }
  }

  if (!dropdown) return;
  if (suppressDropdown || !query) {
    dropdown.classList.add('hidden');
    dropdown.innerHTML = '';
    return;
  }

  const list = Array.isArray(window.masterSkuRecords) ? window.masterSkuRecords : [];
  const qLower = query.toLowerCase();
  const suggestions = list.filter(it =>
    it && (
      String(it.kodeSku || '').toLowerCase().includes(qLower) ||
      String(it.skuDeskripsi || '').toLowerCase().includes(qLower) ||
      String(it.namaBrand || '').toLowerCase().includes(qLower)
    )
  ).slice(0, 12);

  if (suggestions.length === 0) {
    dropdown.classList.add('hidden');
    dropdown.innerHTML = '';
    return;
  }

  dropdown.innerHTML = suggestions.map(it => {
    const safeSku = String(it.kodeSku || '').replace(/'/g, "\\'");
    return `
      <button type="button" onclick="selectCreatePoManualSkuSuggestion('${safeSku}')"
        class="w-full min-h-[44px] sm:min-h-0 text-left px-3 py-2 hover:bg-sky-50 border-b border-slate-100 last:border-b-0 flex items-center justify-between gap-2 transition cursor-pointer">
        <div class="min-w-0 flex-1">
          <div class="font-mono font-extrabold text-xs text-[#1d236e] truncate tabular-nums">${escapeHtml(it.kodeSku)}</div>
          <div class="text-[11px] font-semibold text-slate-700 truncate">${escapeHtml(it.skuDeskripsi || '-')}</div>
        </div>
        <span class="shrink-0 px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[10px]">${escapeHtml(it.skuVarian || '-')}</span>
      </button>
    `;
  }).join('');
  dropdown.classList.remove('hidden');
}

function selectCreatePoManualSkuSuggestion(kodeSku) {
  const input = getEl('createPoManualSkuInput');
  const dropdown = getEl('createPoManualSkuDropdown');
  if (input) input.value = kodeSku;
  if (dropdown) {
    dropdown.classList.add('hidden');
    dropdown.innerHTML = '';
  }
  handleCreatePoManualSkuInput(kodeSku, true);
  const qtyInput = getEl('createPoManualQtyInput');
  if (qtyInput) qtyInput.focus();
}

function addCreatePoManualItemRow() {
  if (typeof canCurrentUserCreatePoManual === 'function' && !canCurrentUserCreatePoManual()) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin menambah item PO secara manual!');
    return;
  }

  const skuInput = getEl('createPoManualSkuInput');
  const qtyInput = getEl('createPoManualQtyInput');
  const priceInput = getEl('createPoManualBasePriceInput');
  const expInput = getEl('createPoManualExpDateInput');

  const rawSku = skuInput ? String(skuInput.value || '').trim().toUpperCase() : '';
  const rawQty = qtyInput ? Number(qtyInput.value) : 0;
  const rawPrice = priceInput ? String(priceInput.value || '').trim() : '';
  const rawExp = expInput ? String(expInput.value || '').trim() : '';

  if (!rawSku) {
    alert('Silakan isi atau pilih SKU Produk terlebih dahulu!');
    if (skuInput) skuInput.focus();
    return;
  }
  if (!Number.isFinite(rawQty) || rawQty <= 0) {
    alert('Kuantitas (Qty) wajib berupa angka lebih dari 0!');
    if (qtyInput) qtyInput.focus();
    return;
  }

  // Validasi penolakan ketat terhadap Master SKU
  const check = validateCreatePoItemsAgainstMasterSku([{
    rowNumber: createPoDraftItems.length + 1,
    skuProduk: rawSku,
    qty: Math.round(rawQty),
    basePrice: rawPrice,
    tanggalKadaluarsa: rawExp
  }]);

  if (!check.valid) {
    openCreatePoSkuRejectModal(check.missingList, 'Input Manual Item SKU');
    return;
  }

  createPoDraftItems.push({
    ...check.resolvedItems[0],
    id: `POI-${Date.now()}-${createPoDraftItems.length + 1}`,
    rowNumber: createPoDraftItems.length + 1
  });

  if (skuInput) skuInput.value = '';
  if (qtyInput) qtyInput.value = '1';
  if (priceInput) priceInput.value = '';
  if (expInput) expInput.value = '';
  handleCreatePoManualSkuInput('');
  renderCreatePoDraftItemsTable();
}

function updateCreatePoDraftItemQty(index, newVal) {
  const idx = Number(index);
  if (!createPoDraftItems[idx]) return;
  const parsed = Math.round(Number(newVal));
  if (!Number.isFinite(parsed) || parsed <= 0) {
    renderCreatePoDraftItemsTable();
    return;
  }
  createPoDraftItems[idx].qty = parsed;
  renderCreatePoDraftItemsTable();
}

function removeCreatePoDraftItemRow(index) {
  const idx = Number(index);
  if (idx < 0 || idx >= createPoDraftItems.length) return;
  createPoDraftItems.splice(idx, 1);
  createPoDraftItems.forEach((it, i) => { it.rowNumber = i + 1; });
  renderCreatePoDraftItemsTable();
}

function clearCreatePoDraftItems() {
  createPoDraftItems = [];
  const statusEl = getEl('createPoUploadFileStatus');
  if (statusEl) {
    statusEl.classList.add('hidden');
    statusEl.innerHTML = '';
  }
  const fileEl = getEl('createPoExcelFileInput');
  if (fileEl) {
    try { fileEl.value = ''; } catch (e) {}
  }
  renderCreatePoDraftItemsTable();
}

function renderCreatePoDraftItemsTable() {
  const tbody = getEl('createPoDraftItemsTbody');
  const mobileList = getEl('createPoDraftItemsMobileList');
  const totalSkuEl = getEl('createPoDraftTotalRowsBadge');
  const totalQtyEl = getEl('createPoDraftTotalQtyBadge');
  const footerTotalQtyEl = getEl('createPoDraftFooterTotalQty');
  const mobileRowsBadgeEl = getEl('createPoFooterMobileRowsBadge');
  const mobileQtyBadgeEl = getEl('createPoFooterMobileQtyBadge');

  const totalRows = createPoDraftItems.length;
  const totalQty = createPoDraftItems.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);

  if (totalSkuEl) totalSkuEl.textContent = `${totalRows.toLocaleString('id-ID')} Baris SKU`;
  if (totalQtyEl) totalQtyEl.textContent = `Total Qty: ${totalQty.toLocaleString('id-ID')}`;
  if (footerTotalQtyEl) footerTotalQtyEl.textContent = totalQty.toLocaleString('id-ID');
  if (mobileRowsBadgeEl) mobileRowsBadgeEl.textContent = `${totalRows.toLocaleString('id-ID')} SKU`;
  if (mobileQtyBadgeEl) mobileQtyBadgeEl.textContent = `${totalQty.toLocaleString('id-ID')} Pcs`;

  if (tbody) {
    if (totalRows === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="py-8 px-4 text-center text-slate-500 text-xs font-semibold">
            Belum ada daftar item SKU. Silakan unggah file Excel/CSV Template PO atau tambahkan SKU secara manual di atas.
          </td>
        </tr>
      `;
    } else {
      tbody.innerHTML = createPoDraftItems.map((it, idx) => `
        <tr class="hover:bg-sky-50/50 border-b border-slate-100 last:border-b-0 text-xs transition">
          <td class="py-2 px-2.5 text-center font-bold text-slate-400">${idx + 1}</td>
          <td class="py-2 px-2.5 font-mono font-extrabold text-[#1d236e] whitespace-nowrap">${escapeHtml(it.skuProduk)}</td>
          <td class="py-2 px-2.5 font-semibold text-slate-800">${escapeHtml(it.skuDeskripsi)}</td>
          <td class="py-2 px-2.5 text-slate-600 font-medium">${escapeHtml(it.skuVarian || '-')}</td>
          <td class="py-2 px-2.5 text-center w-28">
            <input type="number" min="1" value="${Number(it.qty) || 1}"
              onchange="updateCreatePoDraftItemQty(${idx}, this.value)"
              class="w-20 px-2 py-1 rounded-lg border border-slate-300 text-center font-extrabold text-emerald-700 bg-white focus:border-[#0077d8] outline-none text-xs">
          </td>
          <td class="py-2 px-2.5 text-center text-[11px] text-slate-500">
            ${it.basePrice ? `<div class="font-semibold text-slate-700">Rp ${Number(it.basePrice).toLocaleString('id-ID')}</div>` : ''}
            ${it.tanggalKadaluarsa ? `<div class="text-[10px] text-amber-700 font-mono">Exp: ${escapeHtml(it.tanggalKadaluarsa)}</div>` : (!it.basePrice ? '-' : '')}
          </td>
          <td class="py-2 px-2.5 text-center">
            <button type="button" onclick="removeCreatePoDraftItemRow(${idx})"
              class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 text-[11px] font-bold transition cursor-pointer"
              title="Hapus Baris SKU">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </td>
        </tr>
      `).join('');
    }
  }

  if (mobileList) {
    if (totalRows === 0) {
      mobileList.innerHTML = `
        <div class="py-6 px-3 text-center space-y-1">
          <div class="text-xs font-bold text-slate-600">Belum ada item SKU dalam draft PO</div>
          <div class="text-[11px] text-slate-500">Unggah file Excel/CSV Template PO atau tambahkan SKU secara manual di atas.</div>
        </div>
      `;
    } else {
      mobileList.innerHTML = createPoDraftItems.map((it, idx) => `
        <div class="p-2.5 bg-white space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0 flex-1 space-y-0.5">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-bold text-[10px] shrink-0 tabular-nums">#${idx + 1}</span>
                <span class="font-mono font-extrabold text-[12px] text-[#1d236e] truncate tabular-nums">${escapeHtml(it.skuProduk)}</span>
              </div>
              <div class="text-[11.5px] font-semibold text-slate-800 line-clamp-2 leading-snug">${escapeHtml(it.skuDeskripsi)}</div>
            </div>
            <button type="button" onclick="removeCreatePoDraftItemRow(${idx})"
              aria-label="Hapus SKU ${escapeHtml(it.skuProduk)} baris ${idx + 1}"
              class="w-9 h-9 rounded-lg bg-rose-50 hover:bg-rose-700 text-rose-700 hover:text-white border border-rose-200 flex items-center justify-center transition cursor-pointer shrink-0">
              <i class="fa-solid fa-trash-can text-xs" aria-hidden="true"></i>
            </button>
          </div>
          <div class="flex items-center justify-between gap-2 pt-0.5">
            <div class="flex flex-wrap items-center gap-1 min-w-0 flex-1 text-[10.5px]">
              <span class="px-1.5 py-0.5 rounded bg-[#f4f8fd] text-[#1d236e] border border-[#d0e2f5] font-semibold truncate max-w-[120px]">${escapeHtml(it.skuVarian || '-')}</span>
              ${it.basePrice ? `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono font-semibold tabular-nums">Rp ${Number(it.basePrice).toLocaleString('id-ID')}</span>` : ''}
              ${it.tanggalKadaluarsa ? `<span class="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-mono font-semibold tabular-nums">Exp: ${escapeHtml(it.tanggalKadaluarsa)}</span>` : ''}
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <label for="createPoMobQty_${idx}" class="text-[10.5px] font-bold text-slate-600 uppercase">Qty:</label>
              <input id="createPoMobQty_${idx}" type="number" min="1" value="${Number(it.qty) || 1}"
                onchange="updateCreatePoDraftItemQty(${idx}, this.value)"
                aria-label="Qty untuk SKU ${escapeHtml(it.skuProduk)}"
                class="w-20 min-h-[36px] px-2 py-1 rounded-lg border border-slate-300 text-center font-mono font-extrabold text-emerald-700 bg-white focus:border-[#0077d8] outline-none text-[13px] tabular-nums">
            </div>
          </div>
        </div>
      `).join('');
    }
  }
}

function populateCreatePoScheduleDropdown(selectedScheduleId = '') {
  const selectEl = getEl('createPoScheduleSelect');
  if (!selectEl) return;
  const schedules = Array.isArray(scheduleInboundRecords) ? scheduleInboundRecords.filter(s => s && !s.isOutOfSchedule) : [];
  const sorted = [...schedules].sort((a, b) => String(b.tanggalKedatangan || '').localeCompare(String(a.tanggalKedatangan || '')));

  selectEl.innerHTML = `<option value="">-- Buat PO Mandiri / Pilih Jadwal Inbound (Opsional) --</option>` +
    sorted.map(s => {
      const poText = (Array.isArray(s.listNomorPo) && s.listNomorPo.length ? s.listNomorPo.join(', ') : s.nomorPo) || '-';
      const asnText = (Array.isArray(s.listNomorIn) && s.listNomorIn.length ? s.listNomorIn.join(', ') : s.nomorIn) || '-';
      const isSel = String(s.id) === String(selectedScheduleId) ? 'selected' : '';
      return `<option value="${escapeHtml(s.id)}" ${isSel}>[${escapeHtml(s.tanggalKedatangan)}] ${escapeHtml(s.namaPtSupplier)} (${escapeHtml(s.namaBrand)}) • PO: ${escapeHtml(poText)} / ASN: ${escapeHtml(asnText)}</option>`;
    }).join('');
}

function updateCreatePoInfoSummaryMobile() {
  const nomor = getEl('createPoInputNomorPoAsn')?.value?.trim() || '';
  const tanggal = getEl('createPoInputTanggal')?.value?.trim() || '';
  const supplier = getEl('createPoInputNamaPtSupplier')?.value?.trim() || '';
  const brand = getEl('createPoInputNamaBrand')?.value?.trim() || '';
  const allFourFilled = Boolean(nomor && tanggal && supplier && brand);

  const chip = getEl('createPoInfoStatusChip');
  if (chip) {
    chip.className = allFourFilled
      ? 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300'
      : 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300';
    chip.textContent = allFourFilled ? 'Lengkap' : 'Wajib';
  }

  const summaryEl = getEl('createPoInfoSummaryText');
  if (summaryEl) {
    const parts = [nomor, supplier, brand, tanggal].filter(Boolean);
    summaryEl.textContent = parts.length > 0
      ? parts.join(' • ')
      : 'Lengkapi No. PO, Tanggal, Supplier & Brand';
  }

  return allFourFilled;
}

function setCreatePoInfoSectionExpanded(expanded) {
  const wrap = getEl('createPoInfoFieldsWrap');
  const toggleBtn = getEl('btnToggleCreatePoInfo');
  const chevron = getEl('createPoInfoToggleChevron');
  const shouldExpand = Boolean(expanded);

  if (wrap) {
    wrap.classList.toggle('hidden', !shouldExpand);
    wrap.classList.add('sm:block');
  }
  if (toggleBtn && typeof toggleBtn.setAttribute === 'function') {
    toggleBtn.setAttribute('aria-expanded', shouldExpand ? 'true' : 'false');
  }
  if (chevron) {
    chevron.className = shouldExpand
      ? 'fa-solid fa-chevron-up text-[11px]'
      : 'fa-solid fa-chevron-down text-[11px]';
  }
}

function expandCreatePoInfoSection() {
  updateCreatePoInfoSummaryMobile();
  setCreatePoInfoSectionExpanded(true);
}

function toggleCreatePoInfoSectionMobile() {
  const wrap = getEl('createPoInfoFieldsWrap');
  const isHidden = wrap ? wrap.classList.contains('hidden') : false;
  if (isHidden) {
    expandCreatePoInfoSection();
  } else {
    updateCreatePoInfoSummaryMobile();
    setCreatePoInfoSectionExpanded(false);
  }
}

function syncCreatePoInfoCollapseState(autoCollapse = true) {
  const allFourFilled = updateCreatePoInfoSummaryMobile();
  const isMobileViewport = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? (window.matchMedia('(max-width: 639.98px)').matches || (window.innerWidth > 0 && window.innerWidth <= 639.98 && window.matchMedia('(max-width: 640px)').matches))
    : (typeof window !== 'undefined' && typeof window.innerWidth === 'number' ? window.innerWidth <= 639.98 : false);

  if (isMobileViewport && autoCollapse && allFourFilled) {
    setCreatePoInfoSectionExpanded(false);
  } else {
    setCreatePoInfoSectionExpanded(true);
  }
  return allFourFilled;
}

function renderCreatePoQuickNomorTags(scheduleObj) {
  const wrap = getEl('createPoQuickNomorCandidatesWrap');
  if (!wrap) return;
  if (!scheduleObj) {
    wrap.classList.add('hidden');
    wrap.innerHTML = '';
    return;
  }

  const candidates = [];
  if (Array.isArray(scheduleObj.listNomorIn)) {
    scheduleObj.listNomorIn.forEach(v => { if (v && !candidates.includes(v)) candidates.push(v); });
  } else if (scheduleObj.nomorIn) {
    String(scheduleObj.nomorIn).split(',').map(x => x.trim()).filter(Boolean).forEach(v => { if (!candidates.includes(v)) candidates.push(v); });
  }
  if (Array.isArray(scheduleObj.listNomorPo)) {
    scheduleObj.listNomorPo.forEach(v => { if (v && !candidates.includes(v)) candidates.push(v); });
  } else if (scheduleObj.nomorPo) {
    String(scheduleObj.nomorPo).split(',').map(x => x.trim()).filter(Boolean).forEach(v => { if (!candidates.includes(v)) candidates.push(v); });
  }

  if (candidates.length === 0) {
    wrap.classList.add('hidden');
    wrap.innerHTML = '';
    return;
  }

  wrap.innerHTML = `
    <span class="text-[10.5px] font-bold text-slate-600 w-full sm:w-auto">Pilih Cepat No. PO / ASN dari Jadwal:</span>
    ${candidates.map(c => {
      const safeC = String(c).replace(/'/g, "\\'");
      return `<button type="button" onclick="selectCreatePoQuickNomor('${safeC}')" class="min-h-[36px] sm:min-h-0 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-600 text-indigo-800 hover:text-white border border-indigo-200 font-mono font-bold text-[11px] sm:text-[10.5px] transition cursor-pointer max-w-full truncate tabular-nums">${escapeHtml(c)}</button>`;
    }).join('')}
  `;
  wrap.classList.remove('hidden');
}

function selectCreatePoQuickNomor(val) {
  const input = getEl('createPoInputNomorPoAsn');
  if (input) input.value = val;
  updateCreatePoInfoSummaryMobile();
}

function handleCreatePoScheduleSelect(scheduleId) {
  const id = String(scheduleId || '').trim();
  const sched = (Array.isArray(scheduleInboundRecords) ? scheduleInboundRecords : []).find(s => s && String(s.id) === id);
  if (!sched) {
    renderCreatePoQuickNomorTags(null);
    updateCreatePoInfoSummaryMobile();
    return;
  }

  const ptInput = getEl('createPoInputNamaPtSupplier');
  const brandInput = getEl('createPoInputNamaBrand');
  const dateInput = getEl('createPoInputTanggal');
  const nomorInput = getEl('createPoInputNomorPoAsn');

  if (ptInput && sched.namaPtSupplier) ptInput.value = sched.namaPtSupplier;
  if (brandInput && sched.namaBrand) brandInput.value = sched.namaBrand;
  if (dateInput && (sched.tanggalKedatangan || sched.tanggalPoRelease)) {
    dateInput.value = sched.tanggalKedatangan || sched.tanggalPoRelease;
  }

  const firstAsn = Array.isArray(sched.listNomorIn) && sched.listNomorIn.length
    ? sched.listNomorIn[0]
    : (sched.nomorIn ? String(sched.nomorIn).split(',')[0].trim() : '');
  const firstPo = Array.isArray(sched.listNomorPo) && sched.listNomorPo.length
    ? sched.listNomorPo[0]
    : (sched.nomorPo ? String(sched.nomorPo).split(',')[0].trim() : '');

  if (nomorInput && (firstAsn || firstPo)) {
    nomorInput.value = firstAsn || firstPo;
  }

  renderCreatePoQuickNomorTags(sched);
  syncCreatePoInfoCollapseState(true);
}

function openCreatePoModal(prefill = null, editPoId = '') {
  if (typeof canCurrentUserViewCreatePo === 'function' && !canCurrentUserViewCreatePo()) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin membuka fitur Surat Jalan!');
    return;
  }

  ensureMasterSkuLoadedForCreatePo();

  const modal = getEl('createPoFormModal');
  const modalTitle = getEl('createPoFormModalTitle');
  const ptInput = getEl('createPoInputNamaPtSupplier');
  const brandInput = getEl('createPoInputNamaBrand');
  const dateInput = getEl('createPoInputTanggal');
  const nomorInput = getEl('createPoInputNomorPoAsn');
  const notesInput = getEl('createPoInputCatatan');
  const statusEl = getEl('createPoUploadFileStatus');

  if (statusEl) statusEl.classList.add('hidden');
  createPoEditingId = '';
  createPoDraftItems = [];

  const today = typeof getTodayDateStr === 'function' ? getTodayDateStr() : new Date().toISOString().slice(0, 10);

  if (editPoId) {
    if (typeof canCurrentUserEditDeletePo === 'function' && !canCurrentUserEditDeletePo()) {
      alert('Akses Ditolak: Role Anda tidak memiliki izin mengedit dokumen PO!');
      return;
    }
    const existing = (Array.isArray(createPoRecords) ? createPoRecords : []).find(r => r && String(r.id) === String(editPoId));
    if (existing) {
      createPoEditingId = existing.id;
      if (modalTitle) modalTitle.textContent = `Edit Surat Jalan (${existing.nomorPoAsn})`;
      populateCreatePoScheduleDropdown(existing.scheduleId || '');
      if (ptInput) ptInput.value = existing.namaPtSupplier || '';
      if (brandInput) brandInput.value = existing.namaBrand || '';
      if (dateInput) dateInput.value = existing.tanggalPo || existing.tanggalKedatangan || today;
      if (nomorInput) nomorInput.value = existing.nomorPoAsn || '';
      if (notesInput) notesInput.value = existing.catatan || '';
      createPoDraftItems = Array.isArray(existing.items) ? existing.items.map((it, idx) => ({ ...it, rowNumber: idx + 1 })) : [];
      const linkedSched = existing.scheduleId
        ? (Array.isArray(scheduleInboundRecords) ? scheduleInboundRecords : []).find(s => s && String(s.id) === String(existing.scheduleId))
        : null;
      renderCreatePoQuickNomorTags(linkedSched);
    }
  } else {
    if (modalTitle) modalTitle.textContent = 'Buat Surat Jalan Baru';
    const schedId = prefill && prefill.scheduleId ? prefill.scheduleId : '';
    populateCreatePoScheduleDropdown(schedId);

    if (ptInput) ptInput.value = (prefill && prefill.namaPtSupplier) || '';
    if (brandInput) brandInput.value = (prefill && prefill.namaBrand) || '';
    if (dateInput) dateInput.value = (prefill && (prefill.tanggalKedatangan || prefill.tanggalPo)) || today;
    if (nomorInput) nomorInput.value = (prefill && prefill.nomorPoAsn) || '';
    if (notesInput) notesInput.value = (prefill && prefill.catatan) || '';

    if (schedId) {
      handleCreatePoScheduleSelect(schedId);
    } else if (prefill && (Array.isArray(prefill.listNomorIn) || Array.isArray(prefill.listNomorPo))) {
      renderCreatePoQuickNomorTags(prefill);
    } else {
      renderCreatePoQuickNomorTags(null);
    }
  }

  // Pilih mode default sesuai izin user
  const canBulk = typeof canCurrentUserBulkUploadPo === 'function' ? canCurrentUserBulkUploadPo() : true;
  const canManual = typeof canCurrentUserCreatePoManual === 'function' ? canCurrentUserCreatePoManual() : true;
  switchCreatePoInputMode(canBulk ? 'BULK' : (canManual ? 'MANUAL' : 'BULK'));

  syncCreatePoInfoCollapseState(true);
  renderCreatePoDraftItemsTable();

  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }
}

function closeCreatePoModal() {
  const modal = getEl('createPoFormModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
  const dropdown = getEl('createPoManualSkuDropdown');
  if (dropdown) dropdown.classList.add('hidden');
}

function openCreatePoFromSchedule(scheduleId) {
  const sched = (Array.isArray(scheduleInboundRecords) ? scheduleInboundRecords : []).find(s => s && String(s.id) === String(scheduleId));
  if (!sched) {
    openCreatePoModal();
    return;
  }
  const firstAsn = Array.isArray(sched.listNomorIn) && sched.listNomorIn.length
    ? sched.listNomorIn[0]
    : (sched.nomorIn ? String(sched.nomorIn).split(',')[0].trim() : '');
  const firstPo = Array.isArray(sched.listNomorPo) && sched.listNomorPo.length
    ? sched.listNomorPo[0]
    : (sched.nomorPo ? String(sched.nomorPo).split(',')[0].trim() : '');

  openCreatePoModal({
    scheduleId: sched.id,
    namaPtSupplier: sched.namaPtSupplier || '',
    namaBrand: sched.namaBrand || '',
    tanggalKedatangan: sched.tanggalKedatangan || sched.tanggalPoRelease || '',
    nomorPoAsn: firstAsn || firstPo || '',
    listNomorIn: sched.listNomorIn || [],
    listNomorPo: sched.listNomorPo || []
  });
}

function openCreatePoFromScheduleFormModal(formMode = 'input') {
  const isEdit = String(formMode || '').toLowerCase() === 'edit';
  const ptVal = getEl(isEdit ? 'inputEditModalPtSupplier' : 'inputSchedulePtSupplier')?.value?.trim() || '';
  const brandVal = getEl(isEdit ? 'inputEditModalNamaBrand' : 'inputScheduleNamaBrand')?.value?.trim() || '';
  const dateVal = getEl(isEdit ? 'inputEditModalTanggalKedatangan' : 'inputScheduleTanggalKedatangan')?.value?.trim() || '';

  const asnList = isEdit
    ? (typeof editModalAsnInList !== 'undefined' && Array.isArray(editModalAsnInList) ? [...editModalAsnInList] : [])
    : (Array.isArray(scheduleAsnInList) ? [...scheduleAsnInList] : []);
  const poList = isEdit
    ? (typeof editModalNomorPoList !== 'undefined' && Array.isArray(editModalNomorPoList) ? [...editModalNomorPoList] : [])
    : (Array.isArray(scheduleNomorPoList) ? [...scheduleNomorPoList] : []);

  // Tangkap teks yang sedang diketik jika belum di-Enter
  const pendingAsn = getEl(isEdit ? 'inputEditModalAsnInText' : 'inputScheduleAsnInText')?.value?.trim().toUpperCase() || '';
  const pendingPo = getEl(isEdit ? 'inputEditModalNomorPoText' : 'inputScheduleNomorPoText')?.value?.trim().toUpperCase() || '';
  if (pendingAsn && !asnList.includes(pendingAsn)) asnList.push(pendingAsn);
  if (pendingPo && !poList.includes(pendingPo)) poList.push(pendingPo);

  const schedId = isEdit ? (getEl('editModalScheduleId')?.value?.trim() || scheduleEditTargetId || '') : '';

  openCreatePoModal({
    scheduleId: schedId,
    namaPtSupplier: ptVal,
    namaBrand: brandVal,
    tanggalKedatangan: dateVal,
    nomorPoAsn: asnList[0] || poList[0] || '',
    listNomorIn: asnList,
    listNomorPo: poList
  });
}

async function handleSaveCreatePoSubmit(event) {
  if (event && typeof event.preventDefault === 'function') event.preventDefault();

  const schedId = getEl('createPoScheduleSelect')?.value?.trim() || '';
  const ptSupplier = getEl('createPoInputNamaPtSupplier')?.value?.trim().toUpperCase() || '';
  const brand = getEl('createPoInputNamaBrand')?.value?.trim().toUpperCase() || '';
  const tanggalPo = getEl('createPoInputTanggal')?.value?.trim() || '';
  const nomorPoAsn = getEl('createPoInputNomorPoAsn')?.value?.trim().toUpperCase() || '';
  const catatan = getEl('createPoInputCatatan')?.value?.trim() || '';

  if (!nomorPoAsn) {
    alert('Nomor PO / ASN wajib diisi!');
    expandCreatePoInfoSection();
    getEl('createPoInputNomorPoAsn')?.focus();
    return;
  }
  if (!ptSupplier) {
    alert('Nama PT Supplier wajib diisi!');
    expandCreatePoInfoSection();
    getEl('createPoInputNamaPtSupplier')?.focus();
    return;
  }
  if (!brand) {
    alert('Nama Brand wajib diisi!');
    expandCreatePoInfoSection();
    getEl('createPoInputNamaBrand')?.focus();
    return;
  }
  if (!tanggalPo) {
    alert('Tanggal PO / Kedatangan wajib diisi!');
    expandCreatePoInfoSection();
    getEl('createPoInputTanggal')?.focus();
    return;
  }
  if (!Array.isArray(createPoDraftItems) || createPoDraftItems.length === 0) {
    alert('Daftar item SKU PO masih kosong! Silakan unggah file Template PO (.xlsx/.csv) atau tambahkan minimal 1 baris SKU secara manual.');
    return;
  }

  // Validasi Penolakan Ketat terhadap Master SKU sebelum simpan ke server
  const validation = validateCreatePoItemsAgainstMasterSku(createPoDraftItems);
  if (!validation.valid) {
    openCreatePoSkuRejectModal(validation.missingList, 'Validasi Penyimpanan Dokumen PO');
    return;
  }

  const finalItems = validation.resolvedItems.map((it, idx) => ({
    ...it,
    rowNumber: idx + 1
  }));
  const totalQty = finalItems.reduce((sum, it) => sum + (Number(it.qty) || 0), 0);

  const existingRec = createPoEditingId
    ? (Array.isArray(createPoRecords) ? createPoRecords : []).find(r => r && String(r.id) === String(createPoEditingId))
    : null;

  const payload = {
    id: existingRec ? existingRec.id : `PO-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
    scheduleId: schedId,
    nomorPoAsn,
    nomorPo: nomorPoAsn,
    nomorIn: nomorPoAsn,
    tanggalPo,
    tanggalKedatangan: tanggalPo,
    namaPtSupplier: ptSupplier,
    namaBrand: brand,
    warehouse: 'WH BEKASI',
    inputMode: createPoActiveInputMode,
    items: finalItems,
    totalSkuLines: finalItems.length,
    totalQty,
    catatan,
    createdBy: existingRec ? existingRec.createdBy : (currentUser ? (currentUser.fullName || currentUser.username) : 'System'),
    createdByRole: existingRec ? existingRec.createdByRole : (currentUser ? currentUser.role : 'Superuser'),
    createdAt: existingRec ? existingRec.createdAt : new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  if (typeof saveSingleCreatePoToDB12 === 'function') {
    try {
      await saveSingleCreatePoToDB12(payload);
    } catch (err) {
      if (err && Array.isArray(err.missingSkus) && err.missingSkus.length > 0) {
        openCreatePoSkuRejectModal(
          err.missingSkus.map(s => ({
            rowNumber: s.rowNumber || '-',
            skuProduk: s.skuProduk || s.kodeSku || '-',
            skuDeskripsi: s.skuDeskripsi || '-',
            qty: s.qty || 0,
            reason: s.reason || 'Belum terdaftar di Master SKU'
          })),
          'Validasi Server Surat Jalan'
        );
      } else {
        alert('Gagal menyimpan Surat Jalan ke server: ' + (err && err.message ? err.message : 'kesalahan jaringan'));
      }
      return;
    }
  }

  // Sinkronkan estimasi Qty (Pcs) pada Schedule Inbound jika terhubung ke jadwal & qty jadwal masih 0
  if (schedId && Array.isArray(scheduleInboundRecords)) {
    const linkedSched = scheduleInboundRecords.find(s => s && String(s.id) === String(schedId));
    if (linkedSched && (!Number(linkedSched.qtyPcs) || Number(linkedSched.qtyPcs) === 0)) {
      const totalLinkedQty = (Array.isArray(createPoRecords) ? createPoRecords : [])
        .filter(p => p && String(p.scheduleId) === String(schedId))
        .reduce((acc, p) => acc + (Number(p.totalQty) || 0), 0);
      if (totalLinkedQty > 0 && typeof upsertSingleScheduleToDB9 === 'function') {
        linkedSched.qtyPcs = totalLinkedQty;
        await upsertSingleScheduleToDB9(linkedSched, false);
      }
    }
  }

  closeCreatePoModal();
  renderCreatePoSection();
  if (typeof renderScheduleInboundSection === 'function') {
    renderScheduleInboundSection();
  }

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: existingRec ? 'UPDATE_CREATE_PO' : 'NEW_CREATE_PO',
      title: existingRec ? `Update Dokumen PO (${payload.nomorPoAsn})` : `Dokumen PO Baru (${payload.nomorPoAsn})`,
      message: `${payload.namaPtSupplier} (${payload.namaBrand}) • ${payload.totalSkuLines} baris SKU • Total Qty: ${payload.totalQty.toLocaleString('id-ID')} Pcs.`,
      icon: 'fa-file-invoice',
      badgeClass: 'bg-emerald-100 text-emerald-800'
    });
  }

  if (typeof showCustomToast === 'function') {
    showCustomToast(`Surat Jalan "${payload.nomorPoAsn}" (${payload.totalSkuLines} SKU • ${payload.totalQty.toLocaleString('id-ID')} Pcs) berhasil disimpan!`, true);
  }
}

async function handleDeleteCreatePoRecord(poId) {
  if (typeof canCurrentUserEditDeletePo === 'function' && !canCurrentUserEditDeletePo()) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin menghapus dokumen Surat Jalan!');
    return;
  }
  const target = (Array.isArray(createPoRecords) ? createPoRecords : []).find(r => r && String(r.id) === String(poId));
  if (!target) return;

  const confirmed = typeof showCustomConfirm === 'function'
    ? await showCustomConfirm({
        title: 'Hapus Dokumen Surat Jalan',
        message: `Yakin ingin menghapus dokumen Surat Jalan "${target.nomorPoAsn}" milik ${target.namaPtSupplier} (${target.totalSkuLines} baris SKU)?`,
        confirmText: 'Ya, Hapus',
        cancelText: 'Batal',
        isDanger: true
      })
    : confirm(`Hapus dokumen Surat Jalan "${target.nomorPoAsn}"?`);
  if (!confirmed) return;

  if (typeof deleteCreatePoFromDB12 === 'function') {
    try {
      await deleteCreatePoFromDB12(poId);
    } catch (err) {
      alert('Gagal menghapus dokumen Surat Jalan: ' + (err && err.message ? err.message : 'kesalahan jaringan'));
      return;
    }
  }
  renderCreatePoSection();
  if (typeof showCustomToast === 'function') {
    showCustomToast(`Dokumen Surat Jalan "${target.nomorPoAsn}" berhasil dihapus.`, true);
  }
}

function getFilteredCreatePoRecords() {
  const list = Array.isArray(createPoRecords) ? createPoRecords : [];
  const searchEl = getEl('createPoFilterSearch');
  const dateEl = getEl('createPoFilterDate');
  const modeEl = getEl('createPoFilterMode');

  const q = searchEl ? String(searchEl.value || '').trim().toLowerCase() : '';
  const dateVal = dateEl ? String(dateEl.value || '').trim() : '';
  const modeVal = modeEl ? String(modeEl.value || 'ALL').trim().toUpperCase() : 'ALL';

  return list.filter(item => {
    if (!item) return false;
    if (dateVal && item.tanggalPo !== dateVal && item.tanggalKedatangan !== dateVal) return false;
    if (modeVal !== 'ALL' && String(item.inputMode || '').toUpperCase() !== modeVal) return false;
    if (q) {
      const skuJoined = Array.isArray(item.items)
        ? item.items.map(it => `${it.skuProduk} ${it.skuDeskripsi} ${it.skuVarian}`).join(' ')
        : '';
      const hay = `${item.nomorPoAsn} ${item.namaPtSupplier} ${item.namaBrand} ${item.tanggalPo} ${item.createdBy} ${skuJoined}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function resetCreatePoFilters() {
  const searchEl = getEl('createPoFilterSearch');
  const dateEl = getEl('createPoFilterDate');
  const modeEl = getEl('createPoFilterMode');
  if (searchEl) searchEl.value = '';
  if (dateEl) dateEl.value = '';
  if (modeEl) modeEl.value = 'ALL';
  renderCreatePoSection();
}

const expandedCreatePoRows = {};

function toggleCreatePoDocDetail(poId) {
  if (!poId) return;
  expandedCreatePoRows[poId] = !expandedCreatePoRows[poId];
  renderCreatePoSection();
}

function renderCreatePoSection() {
  if (typeof updateCreatePoBadgeUI === 'function') {
    updateCreatePoBadgeUI();
  }

  const allList = Array.isArray(createPoRecords) ? createPoRecords : [];
  const filtered = getFilteredCreatePoRecords();

  const totalDocsEl = getEl('createPoStatTotalDocs');
  const totalSkuEl = getEl('createPoStatTotalSkuLines');
  const totalQtyEl = getEl('createPoStatTotalQty');
  const linkedSchedEl = getEl('createPoStatLinkedSchedule');

  const sumSku = allList.reduce((acc, r) => acc + (Number(r.totalSkuLines) || (Array.isArray(r.items) ? r.items.length : 0)), 0);
  const sumQty = allList.reduce((acc, r) => acc + (Number(r.totalQty) || 0), 0);
  const sumLinked = allList.filter(r => r && r.scheduleId).length;

  if (totalDocsEl) totalDocsEl.textContent = allList.length.toLocaleString('id-ID');
  if (totalSkuEl) totalSkuEl.textContent = sumSku.toLocaleString('id-ID');
  if (totalQtyEl) totalQtyEl.textContent = `${sumQty.toLocaleString('id-ID')} Pcs`;
  if (linkedSchedEl) linkedSchedEl.textContent = sumLinked.toLocaleString('id-ID');

  const tbody = getEl('createPoTableTbody');
  if (!tbody) return;

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" class="py-10 px-4 text-center text-slate-400 text-xs font-semibold">
          <div class="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2">
            <i class="fa-solid fa-file-lines text-xl"></i>
          </div>
          Belum ada dokumen Surat Jalan yang tersimpan atau sesuai filter pencarian.
        </td>
      </tr>
    `;
    return;
  }

  const canEditDel = typeof canCurrentUserEditDeletePo === 'function' ? canCurrentUserEditDeletePo() : true;
  const canDownloadPdf = typeof canCurrentUserDownloadPdfPo === 'function' ? canCurrentUserDownloadPdfPo() : true;

  tbody.innerHTML = filtered.map((item, idx) => {
    const safeId = schedEscapeJsAttr(item.id);
    const itemsArr = Array.isArray(item.items) ? item.items : [];
    const isExpanded = !!expandedCreatePoRows[item.id];
    const totalQtyNum = Number(item.totalQty || itemsArr.reduce((s, it) => s + (Number(it.qty) || 0), 0));
    const modeLabel = String(item.inputMode || 'BULK').toUpperCase() === 'MANUAL' ? 'Manual 1-per-1' : 'Bulk Upload Excel';
    const modeBadgeClass = String(item.inputMode || 'BULK').toUpperCase() === 'MANUAL'
      ? 'bg-sky-50 text-sky-800 border-sky-200'
      : 'bg-indigo-50 text-indigo-800 border-indigo-200';

    const detailSubRow = isExpanded ? `
      <tr class="bg-slate-50/70 border-b border-slate-200">
        <td colspan="9" class="p-3 sm:p-4">
          <div class="bg-white rounded-xl border border-[#d0e2f5] shadow-2xs overflow-hidden">
            <div class="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <span class="w-2.5 h-2.5 rounded-full bg-[#0077d8] inline-block"></span>
                <span class="text-xs font-extrabold text-[#141952] uppercase">
                  Rincian SKU Surat Jalan ${escapeHtml(item.nomorPoAsn)}
                </span>
                <span class="text-[11px] font-bold text-[#1d236e] bg-[#e0f2fe] border border-[#bae6fd] px-2 py-0.5 rounded-full">
                  ${itemsArr.length.toLocaleString('id-ID')} SKU &bull; Total ${totalQtyNum.toLocaleString('id-ID')} Pcs
                </span>
              </div>
              <button type="button" onclick="toggleCreatePoDocDetail('${safeId}')" class="text-slate-500 hover:text-[#1d236e] text-xs font-bold flex items-center gap-1 cursor-pointer transition">
                <i class="fa-solid fa-chevron-up text-[10px]"></i> Tutup
              </button>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left border-collapse text-xs">
                <thead>
                  <tr class="bg-slate-100/90 text-slate-700 text-[10px] uppercase font-extrabold tracking-wider border-b border-slate-200">
                    <th class="py-2 px-3 border-r border-slate-200 w-12 text-center">No</th>
                    <th class="py-2 px-3 border-r border-slate-200 min-w-[140px]">SKU / Barcode</th>
                    <th class="py-2 px-3 border-r border-slate-200 min-w-[220px]">SKU Deskripsi</th>
                    <th class="py-2 px-3 border-r border-slate-200 min-w-[120px]">Varian</th>
                    <th class="py-2 px-3 text-right w-28">Qty (Pcs)</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${itemsArr.length > 0 ? itemsArr.map((it, sIdx) => `
                    <tr class="hover:bg-slate-50/70 transition-colors">
                      <td class="py-2 px-3 text-center font-bold text-slate-400 border-r border-slate-100">${sIdx + 1}</td>
                      <td class="py-2 px-3 font-mono font-bold text-[#1d236e] border-r border-slate-100 whitespace-nowrap">${escapeHtml(it.skuProduk || '-')}</td>
                      <td class="py-2 px-3 font-semibold text-slate-800 border-r border-slate-100">${escapeHtml(it.skuDeskripsi || '-')}</td>
                      <td class="py-2 px-3 text-slate-600 border-r border-slate-100">${escapeHtml(it.skuVarian || '-')}</td>
                      <td class="py-2 px-3 text-right font-mono font-extrabold text-emerald-700 whitespace-nowrap">${(Number(it.qty) || 0).toLocaleString('id-ID')}</td>
                    </tr>
                  `).join('') : `
                    <tr>
                      <td colspan="5" class="py-6 px-3 text-center text-slate-400 text-xs italic">Belum ada rincian item SKU pada dokumen Surat Jalan ini.</td>
                    </tr>
                  `}
                </tbody>
                <tfoot>
                  <tr class="bg-slate-50/90 border-t border-slate-200 text-xs">
                    <td colspan="4" class="py-2 px-3 text-right font-extrabold text-[#141952] uppercase border-r border-slate-200">Total Qty</td>
                    <td class="py-2 px-3 text-right font-mono font-black text-[#1d236e] whitespace-nowrap">${totalQtyNum.toLocaleString('id-ID')} Pcs</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </td>
      </tr>
    ` : '';

    return `
      <tr class="${isExpanded ? 'bg-sky-50/70' : 'hover:bg-sky-50/50'} border-b border-slate-100 last:border-b-0 text-xs transition">
        <td class="py-3 px-2.5 text-center font-bold text-slate-500 whitespace-nowrap">
          <div class="inline-flex items-center justify-center gap-1.5">
            <button type="button" onclick="toggleCreatePoDocDetail('${safeId}')"
              class="w-6 h-6 rounded-lg ${isExpanded ? 'bg-[#1d236e] text-white' : 'bg-slate-100 hover:bg-[#e0f2fe] text-slate-600 hover:text-[#1d236e]'} inline-flex items-center justify-center transition cursor-pointer"
              aria-expanded="${isExpanded ? 'true' : 'false'}"
              title="${isExpanded ? 'Tutup rincian SKU' : 'Lihat rincian SKU'}">
              <i class="fa-solid ${isExpanded ? 'fa-chevron-down' : 'fa-chevron-right'} text-[10px]"></i>
            </button>
            <span>${idx + 1}</span>
          </div>
        </td>
        <td class="py-3 px-3">
          <div class="font-mono font-black text-[#1d236e] text-xs">${escapeHtml(item.nomorPoAsn)}</div>
          ${item.scheduleId ? `<span class="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9.5px] font-bold"><i class="fa-solid fa-calendar-check text-[8.5px]"></i> Terhubung Jadwal</span>` : `<span class="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9.5px] font-semibold">PO Mandiri</span>`}
        </td>
        <td class="py-3 px-3 font-bold text-slate-700 whitespace-nowrap">${escapeHtml(formatIndonesianDateDisplay(item.tanggalPo || item.tanggalKedatangan))}</td>
        <td class="py-3 px-3 font-extrabold text-slate-800">${escapeHtml(item.namaPtSupplier)}</td>
        <td class="py-3 px-3 font-bold text-[#0077d8]">${escapeHtml(item.namaBrand)}</td>
        <td class="py-3 px-3 text-center">
          <button type="button" onclick="toggleCreatePoDocDetail('${safeId}')"
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ${isExpanded ? 'bg-[#1d236e] text-white border-[#1d236e] ring-2 ring-[#0077d8]/25' : 'bg-[#f0f7ff] hover:bg-[#e0f2fe] text-[#1d236e] border-[#bae6fd]'} border font-extrabold text-[11px] transition cursor-pointer shadow-2xs"
            aria-expanded="${isExpanded ? 'true' : 'false'}"
            title="Klik untuk ${isExpanded ? 'menutup' : 'melihat'} rincian SKU">
            <span>${Number(item.totalSkuLines || itemsArr.length).toLocaleString('id-ID')} SKU</span>
            <i class="fa-solid ${isExpanded ? 'fa-chevron-up' : 'fa-chevron-down'} text-[9px] opacity-80"></i>
          </button>
        </td>
        <td class="py-3 px-3 text-right font-mono font-black text-emerald-700 whitespace-nowrap">
          ${totalQtyNum.toLocaleString('id-ID')} Pcs
        </td>
        <td class="py-3 px-3 text-center">
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold ${modeBadgeClass}">
            ${modeLabel}
          </span>
          <div class="text-[10px] text-slate-400 mt-0.5">${escapeHtml(item.createdBy || '-')}</div>
        </td>
        <td class="py-3 px-3 text-center whitespace-nowrap">
          <div class="inline-flex items-center gap-1">
            ${canDownloadPdf ? `
              <button type="button" onclick="previewCreatePoPdf('${safeId}')"
                class="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-600 text-[#1d236e] hover:text-white border border-indigo-200 font-extrabold text-[11px] transition cursor-pointer flex items-center gap-1 shadow-2xs"
                title="Preview PDF Purchase Order &amp; Receiving (ASN)">
                <i class="fa-solid fa-eye"></i> Preview
              </button>
              <button type="button" onclick="downloadCreatePoPdf('${safeId}')"
                class="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-[11px] transition cursor-pointer flex items-center gap-1 shadow-2xs"
                title="Download PDF Purchase Order &amp; Receiving (ASN) untuk Driver Supplier">
                <i class="fa-solid fa-file-pdf"></i> PDF PO
              </button>
            ` : ''}
            ${canEditDel ? `
              <button type="button" onclick="openCreatePoModal(null, '${safeId}')"
                class="px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-600 text-[#0077d8] hover:text-white border border-sky-200 font-bold text-[11px] transition cursor-pointer"
                title="Edit Dokumen PO">
                <i class="fa-solid fa-pen-to-square"></i>
              </button>
              <button type="button" onclick="handleDeleteCreatePoRecord('${safeId}')"
                class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 font-bold text-[11px] transition cursor-pointer"
                title="Hapus Dokumen PO">
                <i class="fa-solid fa-trash-can"></i>
              </button>
            ` : ''}
          </div>
        </td>
      </tr>
      ${detailSubRow}
    `;
  }).join('');
}

// ============================================================================
// GENERATOR PDF TEMPLATE_PO (PURCHASE ORDER & RECEIVING ASN) - COMPACT & SMART HEADER
// ============================================================================
function formatPoPdfBannerDate(dateStr) {
  const monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (!dateStr) return '-';
  const parts = String(dateStr).trim().split('-');
  if (parts.length === 3) {
    const y = parts[0].slice(-2);
    const mIdx = parseInt(parts[1], 10) - 1;
    const d = String(parts[2]).padStart(2, '0');
    if (mIdx >= 0 && mIdx < 12) {
      return `${d}-${monthsShort[mIdx]}-${y}`;
    }
  }
  return String(dateStr);
}

/**
 * Membangun dokumen jsPDF "PURCHASE ORDER & RECEIVING (ASN)" (Template_PO.pdf)
 * dengan layout padat (compact), margin proporsional (10mm kiri/kanan/atas, 13mm bawah),
 * serta aturan anti-orphan table header (header tabel di halaman lanjutan HANYA dicetak
 * jika masih ada baris item SKU di halaman tersebut, TIDAK PERNAH tercetak kosong di halaman
 * yang hanya berisi blok Warehouse SOP & Tanda Tangan).
 */
function buildCreatePoPdfDoc(poRecord) {
  if (typeof window.jspdf === 'undefined' || !window.jspdf.jsPDF) {
    alert('Pustaka jsPDF belum tersedia di browser.');
    return null;
  }
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF('p', 'mm', 'a4');
  const pageW = 210;
  const pageH = 297;
  const marginL = 10;
  const marginR = 10;
  const marginT = 10;
  const marginB = 13;
  const contentW = pageW - marginL - marginR; // 190mm

  const nomorPoAsn = String(poRecord.nomorPoAsn || poRecord.nomorPo || '-').trim().toUpperCase();
  pdf.setProperties({ title: 'RECEIVING (ASN) - ' + nomorPoAsn });
  const formattedDate = formatPoPdfBannerDate(poRecord.tanggalPo || poRecord.tanggalKedatangan || '');
  const ptSupplier = String(poRecord.namaPtSupplier || '-').trim().toUpperCase();
  const brandName = String(poRecord.namaBrand || '-').trim();
  const items = Array.isArray(poRecord.items) ? poRecord.items : [];
  const totalQty = items.reduce((sum, it) => sum + (Number(it.qty) || 0), 0);

  // ---------- 1. HEADER HALAMAN 1 (ATAS) ----------
  // Kiri: PT TIRTA MAKMUR GEMILANG + Logo Oxygen Commerce + Alamat Lengkap
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10.5);
  pdf.setTextColor(29, 35, 110); // #1d236e
  pdf.text('PT TIRTA MAKMUR GEMILANG', marginL, marginT + 4);

  if (typeof drawBaOxygenLogo === 'function') {
    drawBaOxygenLogo(pdf, marginL, marginT + 6, 40, 11.5);
  } else if (typeof getOxygenHeaderLeftLogoDataUrl === 'function') {
    const logoUrl = getOxygenHeaderLeftLogoDataUrl();
    if (logoUrl) {
      try { pdf.addImage(logoUrl, 'PNG', marginL, marginT + 6, 38, 11.5); } catch (e) {}
    }
  }

  let addrY = marginT + 21;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(30, 41, 59);
  pdf.text('Oxygen Commerce', marginL, addrY);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(71, 85, 105);
  const addrLines = [
    'Jl. Wahab Affan No.35, RT.002/RW.002',
    'Medan Satria',
    'Bekasi, Jawa Barat (ID) 17132',
    'Indonesia'
  ];
  addrLines.forEach(line => {
    addrY += 3.5;
    pdf.text(line, marginL, addrY);
  });

  // Kanan: Judul RECEIVING (ASN) + Kotak Berbingkai SUPPLIER
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.setTextColor(0, 119, 216); // #0077d8
  pdf.text('RECEIVING (ASN)', pageW - marginR, marginT + 4.5, { align: 'right' });

  const supBoxX = 112;
  const supBoxY = marginT + 7.5;
  const supBoxW = pageW - marginR - supBoxX; // 88mm
  const supBoxH = 26.5;

  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(180, 194, 212);
  pdf.setLineWidth(0.35);
  pdf.roundedRect(supBoxX, supBoxY, supBoxW, supBoxH, 1.5, 1.5, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text('SUPPLIER:', supBoxX + 3.5, supBoxY + 5);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.2);
  pdf.setTextColor(15, 23, 42);
  const wrappedSupplier = pdf.splitTextToSize(ptSupplier, supBoxW - 7).slice(0, 2);
  pdf.text(wrappedSupplier, supBoxX + 3.5, supBoxY + 10.5);

  const brandOffsetY = wrappedSupplier.length > 1 ? supBoxY + 21.5 : supBoxY + 17.5;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(0, 119, 216);
  const wrappedBrand = pdf.splitTextToSize(`Brand : ${brandName}`, supBoxW - 7).slice(0, 1);
  pdf.text(wrappedBrand, supBoxX + 3.5, brandOffsetY);

  // ---------- 2. BANNER INFORMASI PO / ASN (BAWAH HEADER ATAS) ----------
  const bannerY = marginT + 37.5;
  const bannerH = 7.5;
  pdf.setFillColor(29, 35, 110); // #1d236e
  pdf.rect(marginL, bannerY, contentW, bannerH, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(255, 255, 255);
  pdf.text('NO. PO / ASN', marginL + 3.5, bannerY + 5.1);
  pdf.text(`:  ${nomorPoAsn}`, marginL + 29, bannerY + 5.1);

  pdf.text('TANGGAL', pageW - marginR - 46, bannerY + 5.1);
  pdf.text(`:  ${formattedDate}`, pageW - marginR - 27, bannerY + 5.1);

  // Helper untuk menggambar strip info singkat NO. PO / ASN + TANGGAL pada halaman lanjutan (Halaman 2+)
  // HANYA dipanggil dari dalam autoTable.didDrawPage sehingga dijamin halaman tersebut memiliki baris tabel!
  const drawContinuationPoBanner = () => {
    const contY = marginT;
    const contH = 6.5;
    pdf.setFillColor(29, 35, 110);
    pdf.rect(marginL, contY, contentW, contH, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.8);
    pdf.setTextColor(255, 255, 255);
    pdf.text(`NO. PO / ASN : ${nomorPoAsn}`, marginL + 3, contY + 4.5);
    pdf.text(`TANGGAL : ${formattedDate}`, pageW - marginR - 3, contY + 4.5, { align: 'right' });
  };

  // ---------- 3. TABEL ITEM PO (5 KOLOM COMPACT + BARIS PENUTUP TOTAL QTY) ----------
  const tableBody = items.map(it => [
    String(it.skuProduk || '').trim(),
    String(it.skuDeskripsi || '').trim(),
    String(it.skuVarian || '-').trim(),
    Number(it.qty || 0).toLocaleString('id-ID'),
    '' // CHECK FISIK (kotak kosong berbingkai untuk ceklis manual checker gudang)
  ]);

  // Baris Penutup Tabel: TOTAL KESELURUHAN (QTY)
  tableBody.push([
    {
      content: 'TOTAL KESELURUHAN (QTY)',
      colSpan: 3,
      styles: {
        halign: 'right',
        fontStyle: 'bold',
        fillColor: [241, 245, 249],
        textColor: [29, 35, 110],
        fontSize: 8.5,
        cellPadding: { top: 2, bottom: 2, left: 3, right: 4 }
      }
    },
    {
      content: totalQty.toLocaleString('id-ID'),
      styles: {
        halign: 'center',
        fontStyle: 'bold',
        fillColor: [241, 245, 249],
        textColor: [29, 35, 110],
        fontSize: 8.8,
        cellPadding: { top: 2, bottom: 2, left: 2, right: 2 }
      }
    },
    {
      content: '',
      styles: {
        fillColor: [241, 245, 249]
      }
    }
  ]);

  let currentY = bannerY + bannerH + 2;

  if (typeof pdf.autoTable === 'function') {
    pdf.autoTable({
      startY: currentY,
      // margin.top = 18mm digunakan untuk halaman 2+ agar ruang di atas tabel cukup bagi strip lanjutan NO. PO / ASN
      margin: { top: marginT + 8, left: marginL, right: marginR, bottom: marginB + 4 },
      showHead: 'everyPage',
      head: [['SKU / BARCODE', 'SKU DESKRIPSI', 'VARIAN', 'QTY', 'CHECK FISIK']],
      body: tableBody,
      theme: 'grid',
      tableLineColor: [203, 213, 225],
      tableLineWidth: 0.25,
      styles: {
        font: 'helvetica',
        fontSize: 7.8,
        cellPadding: { top: 1.35, bottom: 1.35, left: 2, right: 2 },
        overflow: 'linebreak',
        valign: 'middle',
        lineColor: [203, 213, 225],
        lineWidth: 0.25,
        textColor: [30, 41, 59]
      },
      headStyles: {
        font: 'helvetica',
        fontStyle: 'bold',
        fillColor: [241, 245, 249],
        textColor: [29, 35, 110],
        fontSize: 7.8,
        halign: 'center',
        valign: 'middle',
        lineColor: [29, 35, 110],
        lineWidth: 0.35,
        cellPadding: { top: 1.8, bottom: 1.8, left: 2, right: 2 }
      },
      columnStyles: {
        0: { cellWidth: 34, halign: 'center', fontStyle: 'bold' }, // SKU / BARCODE
        1: { cellWidth: 88, halign: 'left' },                      // SKU DESKRIPSI
        2: { cellWidth: 28, halign: 'left' },                      // VARIAN
        3: { cellWidth: 18, halign: 'center', fontStyle: 'bold' }, // QTY
        4: { cellWidth: 22, halign: 'center' }                     // CHECK FISIK
      },
      didDrawCell: (data) => {
        // Aksen garis atas & bawah biru tua pada baris TOTAL KESELURUHAN (QTY)
        if (data.section === 'body' && data.row.index === items.length) {
          pdf.setDrawColor(29, 35, 110);
          pdf.setLineWidth(0.45);
          pdf.line(data.cell.x, data.cell.y, data.cell.x + data.cell.width, data.cell.y);
          pdf.line(data.cell.x, data.cell.y + data.cell.height, data.cell.x + data.cell.width, data.cell.y + data.cell.height);
        }
      },
      didDrawPage: (data) => {
        // ATURAN KRITIS: Strip NO. PO / ASN pada halaman 2+ HANYA digambar oleh hook autoTable
        // yang berarti di halaman tersebut PASTI terdapat baris tabel SKU yang dicetak!
        if (data.pageNumber > 1) {
          drawContinuationPoBanner();
        }
      }
    });
    currentY = pdf.lastAutoTable.finalY + 4.5;
  }

  // ---------- 4. BLOK CATATAN SOP GUDANG & TANDA TANGAN (ANTI-TERPOTONG & ANTI-ORPHAN HEADER) ----------
  // Tinggi total blok SOP (~24mm) + Kotak Tanda Tangan 2 Kolom (~34mm) = ~58mm
  const requiredBottomBlockHeight = 58;
  const maxAllowedY = pageH - marginB;

  if (currentY + requiredBottomBlockHeight > maxAllowedY) {
    // Pindah ke halaman baru SETELAH autoTable selesai, sehingga halaman baru ini TIDAK AKAN PERNAH
    // memicu pencetakan header tabel kosong (orphan table header)!
    pdf.addPage();
    currentY = marginT + 2;
  }

  // Kotak Catatan & Ketentuan Penerimaan Gudang (Warehouse SOP)
  const sopBoxY = currentY;
  const sopBoxH = 23.5;
  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(203, 213, 225);
  pdf.setLineWidth(0.3);
  pdf.roundedRect(marginL, sopBoxY, contentW, sopBoxH, 1.2, 1.2, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.4);
  pdf.setTextColor(29, 35, 110);
  pdf.text('CATATAN & KETENTUAN PENERIMAAN GUDANG (WAREHOUSE SOP):', marginL + 3, sopBoxY + 4.2);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6.7);
  pdf.setTextColor(51, 65, 85);
  const sopItems = [
    '1. Dokumen ini adalah bukti resmi jadwal pengiriman (ASN) dan wajib dibawa serta diserahkan oleh Pengemudi (Driver) kepada Tim Inbound Gudang Oxygen Commerce saat kedatangan barang.',
    '2. Pemeriksaan barang (Quality & Quantity Control) akan dilakukan secara fisik oleh Checker Gudang mengacu penuh pada daftar SKU, Deskripsi, Varian, dan Kuantitas yang tertera di dokumen ini.',
    '3. Apabila ditemukan selisih kuantitas (kurang/lebih), kerusakan fisik kemasan/produk (Reject/Damage), atau ketidaksesuaian SKU/Batch Kedaluwarsa, maka jumlah yang diakui secara sah adalah jumlah hasil perhitungan aktual gudang yang dituangkan ke dalam Berita Acara (BA) Inbound.'
  ];
  let sopTextY = sopBoxY + 8;
  sopItems.forEach(pText => {
    const lines = pdf.splitTextToSize(pText, contentW - 6);
    pdf.text(lines, marginL + 3, sopTextY);
    sopTextY += lines.length * 2.75 + 0.6;
  });

  // Kotak Tanda Tangan 2 Kolom Berbingkai
  const sigY = sopBoxY + sopBoxH + 3.5;
  const sigGap = 6;
  const sigColW = (contentW - sigGap) / 2; // 92mm per kolom
  const sigBoxH = 31;
  const leftBoxX = marginL;
  const rightBoxX = marginL + sigColW + sigGap;

  // Bingkai Luar Kiri & Kanan
  pdf.setDrawColor(148, 163, 184);
  pdf.setLineWidth(0.35);
  pdf.rect(leftBoxX, sigY, sigColW, sigBoxH, 'S');
  pdf.rect(rightBoxX, sigY, sigColW, sigBoxH, 'S');

  // Header Blok Abu-abu Kiri & Kanan
  const sigHeadH = 6;
  pdf.setFillColor(226, 232, 240);
  pdf.rect(leftBoxX, sigY, sigColW, sigHeadH, 'FD');
  pdf.rect(rightBoxX, sigY, sigColW, sigHeadH, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.6);
  pdf.setTextColor(15, 23, 42);
  pdf.text('DISERAHKAN OLEH: PENGEMUDI / DRIVER', leftBoxX + sigColW / 2, sigY + 4.1, { align: 'center' });
  pdf.text('DITERIMA OLEH: CHECKER GUDANG', rightBoxX + sigColW / 2, sigY + 4.1, { align: 'center' });

  // Isian Kolom Kiri (Driver)
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.4);
  pdf.setTextColor(51, 65, 85);
  pdf.text('Nama Pengemudi : ____________________________________', leftBoxX + 3.5, sigY + 11);
  pdf.text('No. Polisi            : ____________________________________', leftBoxX + 3.5, sigY + 15.5);
  pdf.setFont('helvetica', 'italic');
  pdf.setFontSize(7.2);
  pdf.setTextColor(100, 116, 139);
  pdf.text('( Tanda Tangan Driver )', leftBoxX + sigColW / 2, sigY + sigBoxH - 2.5, { align: 'center' });

  // Isian Kolom Kanan (Checker Gudang)
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.4);
  pdf.setTextColor(51, 65, 85);
  pdf.text('Nama Checker : ______________________________________', rightBoxX + 3.5, sigY + 11);
  pdf.text('Jabatan            : ______________________________________', rightBoxX + 3.5, sigY + 15.5);
  pdf.setFont('helvetica', 'italic');
  pdf.setFontSize(7.2);
  pdf.setTextColor(100, 116, 139);
  pdf.text('( Tanda Tangan Checker & Cap Oxygen )', rightBoxX + sigColW / 2, sigY + sigBoxH - 2.5, { align: 'center' });

  // ---------- 5. FOOTER HALAMAN (POJOK KANAN BAWAH SETIAP HALAMAN) ----------
  const totalPages = pdf.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`Halaman ${p} dari ${totalPages}`, pageW - marginR, pageH - 5.5, { align: 'right' });
  }

  return pdf;
}

function previewCreatePoPdf(poId) {
  if (typeof canCurrentUserDownloadPdfPo === 'function' && !canCurrentUserDownloadPdfPo()) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin melihat / mengunduh PDF PO!');
    return;
  }
  const rec = (Array.isArray(createPoRecords) ? createPoRecords : []).find(r => r && String(r.id) === String(poId));
  if (!rec) {
    alert('Dokumen PO tidak ditemukan.');
    return;
  }

  const pdf = buildCreatePoPdfDoc(rec);
  if (!pdf) return;

  if (createPoPreviewPdfBlobUrl) {
    try { URL.revokeObjectURL(createPoPreviewPdfBlobUrl); } catch (e) {}
  }

  const blob = pdf.output('blob');
  createPoPreviewPdfBlobUrl = URL.createObjectURL(blob);
  createPoCurrentPreviewId = rec.id;

  const modal = getEl('createPoPdfPreviewModal');
  const titleEl = getEl('createPoPdfPreviewTitle');
  const frameEl = getEl('createPoPdfPreviewIframe');

  if (titleEl) {
    titleEl.textContent = `Preview PDF Receiving (ASN): ${rec.nomorPoAsn} • ${rec.namaPtSupplier} (${rec.totalSkuLines} SKU)`;
  }
  if (frameEl) {
    frameEl.src = createPoPreviewPdfBlobUrl;
  }
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }
}

function closeCreatePoPdfPreviewModal() {
  const modal = getEl('createPoPdfPreviewModal');
  const frameEl = getEl('createPoPdfPreviewIframe');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
  if (frameEl) frameEl.src = 'about:blank';
  if (createPoPreviewPdfBlobUrl) {
    try { URL.revokeObjectURL(createPoPreviewPdfBlobUrl); } catch (e) {}
    createPoPreviewPdfBlobUrl = '';
  }
}

function downloadCreatePoPdf(poId) {
  if (typeof canCurrentUserDownloadPdfPo === 'function' && !canCurrentUserDownloadPdfPo()) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin mengunduh PDF PO!');
    return;
  }
  const targetId = poId || createPoCurrentPreviewId;
  const rec = (Array.isArray(createPoRecords) ? createPoRecords : []).find(r => r && String(r.id) === String(targetId));
  if (!rec) {
    alert('Dokumen PO tidak ditemukan.');
    return;
  }

  const pdf = buildCreatePoPdfDoc(rec);
  if (!pdf) return;

  const safePo = String(rec.nomorPoAsn || 'PO').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeSup = String(rec.namaPtSupplier || 'SUPPLIER').replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 30);
  pdf.save(`Template_PO_${safePo}_${safeSup}.pdf`);

  if (typeof showCustomToast === 'function') {
    showCustomToast(`PDF PO "${rec.nomorPoAsn}" berhasil diunduh!`, true);
  }
}

// ============================================================================
// REVISI 1: INPUT, DETAIL & EDIT ASN PADA SCHEDULE INBOUND (ADA & DILUAR JADWAL)
// ============================================================================
let scheduleAsnStatusCache = {};
let scheduleAsnLastFetchedAt = 0;
let scheduleAsnFetchInFlight = null;
let activeScheduleAsnModalState = {
  scheduleId: '',
  item: null,
  asn: null,
  selectedFileDataUrl: '',
  selectedFileName: '',
  selectedMimeType: '',
  selectedFileSize: 0,
  isSubmitting: false
};

function getScheduleAsnSummary(item) {
  if (!item || !item.id) {
    return { hasAsn: false, status: 'belum_ada', nomorAsn: '', tanggalAsn: '', fileName: '', filledByName: '', filledAt: '' };
  }
  const cached = scheduleAsnStatusCache[String(item.id)];
  if (cached) {
    const hasAsn = cached.asnStatus === 'sudah_dilampirkan' || Boolean(cached.asnId || cached.nomorAsn);
    return {
      hasAsn,
      status: hasAsn ? 'sudah_dilampirkan' : 'belum_ada',
      nomorAsn: cached.nomorAsn || '',
      tanggalAsn: cached.tanggalAsn || '',
      fileName: cached.fileName || '',
      filledByName: cached.filledByName || '',
      filledAt: cached.filledAt || ''
    };
  }
  const itemAsn = item.asn && typeof item.asn === 'object' ? item.asn : null;
  const hasAsn = item.asnStatus === 'sudah_dilampirkan' || Boolean(itemAsn && (itemAsn.id || itemAsn.nomorAsn));
  return {
    hasAsn,
    status: hasAsn ? 'sudah_dilampirkan' : 'belum_ada',
    nomorAsn: (itemAsn && itemAsn.nomorAsn) || '',
    tanggalAsn: (itemAsn && itemAsn.tanggalAsn) || '',
    fileName: (itemAsn && itemAsn.fileName) || '',
    filledByName: (itemAsn && itemAsn.filledByName) || '',
    filledAt: (itemAsn && itemAsn.filledAt) || ''
  };
}

async function fetchScheduleAsnStatusMap(force = false) {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return scheduleAsnStatusCache;
  const now = Date.now();
  if (!force && scheduleAsnLastFetchedAt && (now - scheduleAsnLastFetchedAt) < 4000) {
    return scheduleAsnStatusCache;
  }
  if (scheduleAsnFetchInFlight) return scheduleAsnFetchInFlight;

  scheduleAsnFetchInFlight = (async () => {
    try {
      const fetcher = typeof fetchNoCache === 'function' ? fetchNoCache : fetch;
      const res = await fetcher('/api/schedules/asn-status');
      if (!res || !res.ok) return scheduleAsnStatusCache;
      const payload = await res.json();
      if (payload && payload.success && payload.byScheduleId && typeof payload.byScheduleId === 'object') {
        const prevSerialized = JSON.stringify(scheduleAsnStatusCache);
        scheduleAsnStatusCache = { ...payload.byScheduleId };
        scheduleAsnLastFetchedAt = Date.now();
        if (prevSerialized !== JSON.stringify(scheduleAsnStatusCache)) {
          if (typeof renderScheduleInboundTable === 'function') {
            renderScheduleInboundTable();
          }
        }
      }
    } catch (err) {
      console.warn('[Schedule ASN] Gagal memuat status ASN:', err);
    } finally {
      scheduleAsnFetchInFlight = null;
    }
    return scheduleAsnStatusCache;
  })();

  return scheduleAsnFetchInFlight;
}

function ensureScheduleAsnModalElement() {
  if (typeof document === 'undefined') return null;
  let modal = document.getElementById('scheduleAsnModal');
  if (modal) return modal;

  modal = document.createElement('div');
  modal.id = 'scheduleAsnModal';
  modal.className = 'fixed inset-0 bg-slate-900/70 backdrop-blur-sm hidden items-center justify-center z-[92] p-3 sm:p-5';
  modal.setAttribute('onclick', 'if(event.target===this) closeScheduleAsnModal()');
  modal.innerHTML = `
    <div class="bg-white rounded-2xl shadow-2xl border border-[#d0e2f5] w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden animate-fadeIn" onclick="event.stopPropagation()">
      <div class="bg-gradient-to-r from-[#141952] via-[#1d236e] to-[#0077d8] text-white px-5 py-3.5 flex items-center justify-between gap-3 shrink-0">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <i class="fa-solid fa-file-shield text-sky-200 text-base"></i>
          </div>
          <div class="min-w-0">
            <h3 id="scheduleAsnModalTitle" class="font-extrabold text-sm sm:text-base text-white truncate">Input Dokumen ASN</h3>
            <p id="scheduleAsnModalSub" class="text-[11px] text-sky-100 truncate">Advance Shipping Notice &bull; Schedule Inbound</p>
          </div>
        </div>
        <button type="button" onclick="closeScheduleAsnModal()" class="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center text-lg font-bold cursor-pointer">&times;</button>
      </div>
      <div id="scheduleAsnModalBody" class="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4 custom-scrollbar text-xs"></div>
    </div>
  `;
  document.body.appendChild(modal);
  return modal;
}

function findScheduleItemByIdForAsn(scheduleId) {
  const unified = typeof getUnifiedCalendarRecords === 'function' ? getUnifiedCalendarRecords() : [];
  const foundUnified = unified.find(r => String(r && r.id) === String(scheduleId));
  if (foundUnified) return foundUnified;
  const scheds = Array.isArray(scheduleInboundRecords) ? scheduleInboundRecords : [];
  return scheds.find(r => String(r && r.id) === String(scheduleId)) || null;
}

function renderScheduleAsnModalContent() {
  const body = document.getElementById('scheduleAsnModalBody');
  const titleEl = document.getElementById('scheduleAsnModalTitle');
  const subEl = document.getElementById('scheduleAsnModalSub');
  if (!body) return;

  const { scheduleId, item, asn, selectedFileName, selectedFileSize, isSubmitting } = activeScheduleAsnModalState;
  const isOut = Boolean(item && item.isOutOfSchedule);
  const hasAsn = Boolean(asn && asn.id);
  const canInput = typeof canCurrentUserInputAsn === 'function' ? canCurrentUserInputAsn() : true;
  const defaultDate = (asn && asn.tanggalAsn ? String(asn.tanggalAsn).slice(0, 10) : '') ||
    (item && item.tanggalKedatangan ? String(item.tanggalKedatangan).slice(0, 10) : '') ||
    (typeof getTodayDateStr === 'function' ? getTodayDateStr() : new Date().toISOString().slice(0, 10));

  if (titleEl) {
    titleEl.textContent = hasAsn ? (canInput ? 'Detail & Edit Dokumen ASN' : 'Detail Dokumen ASN') : 'Input Dokumen ASN';
  }
  if (subEl) {
    subEl.textContent = item
      ? `${item.namaPtSupplier || '-'} • ${item.namaBrand || '-'} (${formatIndonesianDateDisplay(item.tanggalKedatangan)})`
      : `ID Jadwal: ${scheduleId}`;
  }

  const existingSummaryHtml = hasAsn ? `
    <div class="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-2">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <span class="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-800">
          <i class="fa-solid fa-file-circle-check text-emerald-600"></i>
          ASN Sudah Dilampirkan
        </span>
        ${asn.revisionCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-emerald-700 font-bold text-[10px]">Revisi #${Number(asn.revisionCount)}</span>` : ''}
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
        <div><span class="text-slate-500 block text-[10px]">Nomor ASN</span><strong class="font-mono text-slate-900">${escapeHtml(asn.nomorAsn || '-')}</strong></div>
        <div><span class="text-slate-500 block text-[10px]">Tanggal ASN</span><strong class="font-mono text-slate-900">${escapeHtml(String(asn.tanggalAsn || '-').slice(0, 10))}</strong></div>
        <div><span class="text-slate-500 block text-[10px]">Berkas Lampiran</span><strong class="text-slate-800 break-all">${escapeHtml(asn.fileName || '-')}</strong></div>
        <div><span class="text-slate-500 block text-[10px]">Diinput / Diperbarui Oleh</span><strong class="text-slate-800">${escapeHtml(asn.updatedByName || asn.filledByName || '-')}</strong></div>
      </div>
      ${asn.catatan ? `<div class="text-[11px] text-slate-700 bg-white/80 rounded-lg px-2.5 py-1.5 border border-emerald-100"><strong>Catatan:</strong> ${escapeHtml(asn.catatan)}</div>` : ''}
      <div class="pt-1 flex items-center justify-end gap-2">
        <button type="button" onclick="previewCurrentScheduleAsn()" class="px-3 py-1.5 rounded-lg bg-[#1d236e] hover:bg-[#0077d8] text-white font-extrabold text-[11px] transition flex items-center gap-1.5 cursor-pointer shadow-2xs">
          <i class="fa-solid fa-eye"></i> Pratinjau Lampiran ASN
        </button>
      </div>
    </div>
  ` : `
    <div class="rounded-xl border border-amber-200 bg-amber-50/70 p-3 flex items-start gap-2.5">
      <i class="fa-solid fa-circle-info text-amber-600 mt-0.5 shrink-0"></i>
      <div class="text-[11px] text-amber-900 leading-relaxed">
        Dokumen ASN belum dilampirkan untuk jadwal ini. Input ASN berlaku untuk baris <strong>Ada di Jadwal</strong> maupun <strong>Tidak Ada di Jadwal</strong>.
      </div>
    </div>
  `;

  const formHtml = canInput ? `
    <form id="scheduleAsnForm" onsubmit="handleSubmitScheduleAsn(event)" class="space-y-3">
      <div id="scheduleAsnFormError" class="hidden rounded-xl border border-rose-200 bg-rose-50 text-rose-700 px-3 py-2 text-[11px] font-bold"></div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block text-[11px] font-extrabold text-slate-700 mb-1" for="scheduleAsnNomorInput">Nomor ASN <span class="text-rose-600">*</span></label>
          <input id="scheduleAsnNomorInput" type="text" required value="${escapeHtml((asn && asn.nomorAsn) || (item && item.nomorIn) || '')}"
            placeholder="Contoh: ASN-2026-001"
            class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-[#0077d8] focus:ring-2 focus:ring-[#0077d8]/20 outline-none text-xs font-mono font-bold text-slate-900" />
        </div>
        <div>
          <label class="block text-[11px] font-extrabold text-slate-700 mb-1" for="scheduleAsnTanggalInput">Tanggal ASN <span class="text-rose-600">*</span></label>
          <input id="scheduleAsnTanggalInput" type="date" required value="${escapeHtml(defaultDate)}"
            class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-[#0077d8] focus:ring-2 focus:ring-[#0077d8]/20 outline-none text-xs font-mono font-bold text-slate-900" />
        </div>
      </div>

      <div>
        <label class="block text-[11px] font-extrabold text-slate-700 mb-1" for="scheduleAsnFileInput">
          Lampiran Berkas ASN (PDF / JPG / PNG / WEBP, maks. 5 MB) ${hasAsn ? '<span class="text-slate-400 font-semibold">(kosongkan jika tidak ganti berkas)</span>' : '<span class="text-rose-600">*</span>'}
        </label>
        <input id="scheduleAsnFileInput" type="file" accept=".pdf,image/jpeg,image/png,image/webp,application/pdf" onchange="handleScheduleAsnFileChange(event)"
          class="w-full px-3 py-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-700 cursor-pointer file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#1d236e] file:text-white hover:file:bg-[#0077d8]" />
        ${selectedFileName ? `
          <div class="mt-1.5 text-[11px] font-bold text-emerald-700 flex items-center gap-1.5">
            <i class="fa-solid fa-paperclip"></i>
            <span>${escapeHtml(selectedFileName)} (${(selectedFileSize / 1024).toFixed(1)} KB)</span>
          </div>
        ` : ''}
      </div>

      <div>
        <label class="block text-[11px] font-extrabold text-slate-700 mb-1" for="scheduleAsnCatatanInput">Catatan (opsional)</label>
        <textarea id="scheduleAsnCatatanInput" rows="2" placeholder="Tambahkan catatan ASN atau referensi pengiriman..."
          class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-[#0077d8] focus:ring-2 focus:ring-[#0077d8]/20 outline-none text-xs text-slate-800 resize-none">${escapeHtml((asn && asn.catatan) || '')}</textarea>
      </div>

      <div class="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
        <button type="button" onclick="closeScheduleAsnModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer transition">Batal</button>
        <button type="submit" ${isSubmitting ? 'disabled' : ''} class="px-4 py-2 rounded-xl bg-[#0077d8] hover:bg-[#1d236e] disabled:opacity-50 text-white font-extrabold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-xs">
          <i class="fa-solid ${isSubmitting ? 'fa-spinner fa-spin' : 'fa-floppy-disk'}"></i>
          <span>${isSubmitting ? 'Menyimpan...' : (hasAsn ? 'Simpan Perubahan ASN' : 'Simpan Dokumen ASN')}</span>
        </button>
      </div>
    </form>
  ` : `
    <div class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[11px] text-slate-600 font-semibold">
      Role Anda hanya memiliki akses lihat untuk dokumen ASN.
    </div>
    <div class="pt-1 flex justify-end">
      <button type="button" onclick="closeScheduleAsnModal()" class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs cursor-pointer">Tutup</button>
    </div>
  `;

  body.innerHTML = `
    <div class="flex flex-wrap items-center gap-1.5">
      <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${isOut ? 'border-amber-300 bg-amber-100 text-amber-900' : 'border-blue-300 bg-blue-50 text-blue-800'}">
        <i class="fa-solid ${isOut ? 'fa-triangle-exclamation text-amber-600' : 'fa-calendar-check text-blue-600'}"></i>
        <span>${isOut ? 'Tidak Ada di Jadwal' : 'Ada di Jadwal'}</span>
      </span>
      ${item && item.noPolisi ? `<span class="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-mono font-bold text-[10px]">#${escapeHtml(item.noAntrian || '-')} &bull; ${escapeHtml(item.noPolisi)}</span>` : ''}
      ${item && item.nomorPo ? `<span class="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 font-mono font-bold text-[10px]">PO: ${escapeHtml(item.nomorPo)}</span>` : ''}
    </div>
    ${existingSummaryHtml}
    ${formHtml}
  `;
}

async function openScheduleAsnModal(scheduleId) {
  const modal = ensureScheduleAsnModalElement();
  if (!modal) return;
  const item = findScheduleItemByIdForAsn(scheduleId);

  activeScheduleAsnModalState = {
    scheduleId: String(scheduleId || ''),
    item,
    asn: null,
    selectedFileDataUrl: '',
    selectedFileName: '',
    selectedMimeType: '',
    selectedFileSize: 0,
    isSubmitting: false
  };

  modal.classList.remove('hidden');
  modal.classList.add('flex');

  const body = document.getElementById('scheduleAsnModalBody');
  if (body) {
    body.innerHTML = `
      <div class="py-10 text-center text-slate-500 text-xs font-semibold flex flex-col items-center gap-2">
        <i class="fa-solid fa-spinner fa-spin text-2xl text-[#0077d8]"></i>
        <span>Memuat data ASN...</span>
      </div>
    `;
  }

  try {
    const fetcher = typeof fetchNoCache === 'function' ? fetchNoCache : fetch;
    const res = await fetcher(`/api/schedules/${encodeURIComponent(scheduleId)}/asn`);
    if (res && res.ok) {
      const payload = await res.json();
      if (payload && payload.success && payload.data) {
        activeScheduleAsnModalState.asn = payload.data;
      }
    }
  } catch (err) {
    console.warn('[Schedule ASN] Gagal mengambil detail ASN:', err);
  }

  renderScheduleAsnModalContent();
}

function closeScheduleAsnModal() {
  const modal = document.getElementById('scheduleAsnModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
  activeScheduleAsnModalState.selectedFileDataUrl = '';
  activeScheduleAsnModalState.isSubmitting = false;
}

function handleScheduleAsnFileChange(event) {
  const file = event && event.target && event.target.files ? event.target.files[0] : null;
  const errEl = document.getElementById('scheduleAsnFormError');
  if (errEl) {
    errEl.classList.add('hidden');
    errEl.textContent = '';
  }
  if (!file) {
    activeScheduleAsnModalState.selectedFileDataUrl = '';
    activeScheduleAsnModalState.selectedFileName = '';
    activeScheduleAsnModalState.selectedMimeType = '';
    activeScheduleAsnModalState.selectedFileSize = 0;
    return;
  }

  const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
  const extOk = /\.(pdf|jpe?g|png|webp)$/i.test(file.name || '');
  if (!allowedTypes.includes(file.type) && !extOk) {
    if (errEl) {
      errEl.textContent = 'Format file tidak didukung. Gunakan PDF, JPG, PNG, atau WEBP.';
      errEl.classList.remove('hidden');
    }
    event.target.value = '';
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    if (errEl) {
      errEl.textContent = 'Ukuran file melebihi batas maksimal 5 MB.';
      errEl.classList.remove('hidden');
    }
    event.target.value = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    activeScheduleAsnModalState.selectedFileDataUrl = String(reader.result || '');
    activeScheduleAsnModalState.selectedFileName = file.name || 'dokumen-asn.pdf';
    activeScheduleAsnModalState.selectedMimeType = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
    activeScheduleAsnModalState.selectedFileSize = Number(file.size) || 0;
    const labelWrap = document.getElementById('scheduleAsnFileInput');
    if (labelWrap && labelWrap.parentElement) {
      let badge = labelWrap.parentElement.querySelector('[data-asn-selected-file]');
      if (!badge) {
        badge = document.createElement('div');
        badge.setAttribute('data-asn-selected-file', '1');
        badge.className = 'mt-1.5 text-[11px] font-bold text-emerald-700 flex items-center gap-1.5';
        labelWrap.parentElement.appendChild(badge);
      }
      badge.innerHTML = `<i class="fa-solid fa-paperclip"></i><span>${escapeHtml(activeScheduleAsnModalState.selectedFileName)} (${(activeScheduleAsnModalState.selectedFileSize / 1024).toFixed(1)} KB)</span>`;
    }
  };
  reader.readAsDataURL(file);
}

async function handleSubmitScheduleAsn(event) {
  if (event) event.preventDefault();
  if (activeScheduleAsnModalState.isSubmitting) return;

  const { scheduleId, item, asn, selectedFileDataUrl, selectedFileName, selectedMimeType, selectedFileSize } = activeScheduleAsnModalState;
  const errEl = document.getElementById('scheduleAsnFormError');
  const showErr = (msg) => {
    if (errEl) {
      errEl.textContent = msg;
      errEl.classList.remove('hidden');
    } else {
      alert(msg);
    }
  };

  const nomorAsn = String((document.getElementById('scheduleAsnNomorInput') || {}).value || '').trim();
  const tanggalAsn = String((document.getElementById('scheduleAsnTanggalInput') || {}).value || '').trim();
  const catatan = String((document.getElementById('scheduleAsnCatatanInput') || {}).value || '').trim();

  if (!nomorAsn) {
    showErr('Nomor ASN wajib diisi.');
    return;
  }
  if (!tanggalAsn) {
    showErr('Tanggal ASN wajib diisi.');
    return;
  }
  const isUpdate = Boolean(asn && asn.id);
  if (!isUpdate && !selectedFileDataUrl) {
    showErr('Silakan lampirkan berkas ASN (PDF/JPG/PNG/WEBP, maks. 5 MB).');
    return;
  }

  activeScheduleAsnModalState.isSubmitting = true;
  renderScheduleAsnModalContent();

  try {
    const bodyPayload = {
      nomorAsn,
      tanggalAsn,
      catatan: catatan || null,
      filledBy: currentUser ? currentUser.username : 'staff',
      filledByName: currentUser ? (currentUser.fullName || currentUser.username) : 'Petugas Inbound',
      filledByRole: currentUser ? currentUser.role : 'Staff',
      statusJadwal: item && item.isOutOfSchedule ? 'tidak_ada_di_schedule' : 'ada_di_schedule',
      tanggalKedatangan: item && item.tanggalKedatangan ? item.tanggalKedatangan : tanggalAsn,
      namaSupplier: item && item.namaPtSupplier ? item.namaPtSupplier : '',
      namaBrand: item && item.namaBrand ? item.namaBrand : '',
      inbRecordId: item && (item.inbRecordId || item.recordId) ? (item.inbRecordId || item.recordId) : '',
      noAntrian: item && item.noAntrian ? item.noAntrian : '',
      noPolisi: item && item.noPolisi ? item.noPolisi : '',
      driver: item && item.driver ? item.driver : ''
    };
    if (selectedFileDataUrl) {
      bodyPayload.fileDataUrl = selectedFileDataUrl;
      bodyPayload.fileName = selectedFileName || 'dokumen-asn.pdf';
      bodyPayload.mimeType = selectedMimeType || 'application/pdf';
      bodyPayload.sizeBytes = selectedFileSize || 0;
    }

    const fetcher = typeof fetchNoCache === 'function' ? fetchNoCache : fetch;
    const res = await fetcher(`/api/schedules/${encodeURIComponent(scheduleId)}/asn`, {
      method: isUpdate ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyPayload)
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok || !payload.success) {
      activeScheduleAsnModalState.isSubmitting = false;
      renderScheduleAsnModalContent();
      const errBox = document.getElementById('scheduleAsnFormError');
      if (errBox) {
        errBox.textContent = payload.message || `Gagal menyimpan ASN (HTTP ${res.status})`;
        errBox.classList.remove('hidden');
      }
      return;
    }

    const saved = payload.data || {};
    scheduleAsnStatusCache[String(scheduleId)] = {
      scheduleId: String(scheduleId),
      statusJadwal: bodyPayload.statusJadwal,
      asnStatus: 'sudah_dilampirkan',
      asnId: saved.id || null,
      nomorAsn: saved.nomorAsn || nomorAsn,
      tanggalAsn: saved.tanggalAsn || tanggalAsn,
      fileName: saved.fileName || selectedFileName || (asn && asn.fileName) || '',
      filledByName: saved.updatedByName || saved.filledByName || bodyPayload.filledByName,
      filledAt: saved.filledAt || new Date().toISOString(),
      updatedAt: saved.updatedAt || new Date().toISOString()
    };
    scheduleAsnLastFetchedAt = Date.now();

    activeScheduleAsnModalState.asn = saved;
    activeScheduleAsnModalState.selectedFileDataUrl = '';
    activeScheduleAsnModalState.selectedFileName = '';
    activeScheduleAsnModalState.isSubmitting = false;

    if (typeof renderScheduleInboundTable === 'function') {
      renderScheduleInboundTable();
    }
    if (typeof showCustomToast === 'function') {
      showCustomToast(isUpdate ? `ASN ${nomorAsn} berhasil diperbarui.` : `ASN ${nomorAsn} berhasil disimpan.`, true);
    }
    closeScheduleAsnModal();
  } catch (err) {
    activeScheduleAsnModalState.isSubmitting = false;
    renderScheduleAsnModalContent();
    const errBox = document.getElementById('scheduleAsnFormError');
    if (errBox) {
      errBox.textContent = err && err.message ? err.message : 'Terjadi kesalahan jaringan saat menyimpan ASN.';
      errBox.classList.remove('hidden');
    }
  }
}

async function previewCurrentScheduleAsn() {
  const { scheduleId, asn } = activeScheduleAsnModalState;
  if (!scheduleId) return;
  try {
    const fetcher = typeof fetchNoCache === 'function' ? fetchNoCache : fetch;
    const res = await fetcher(`/api/schedules/${encodeURIComponent(scheduleId)}/asn/preview`);
    const payload = await res.json().catch(() => ({}));
    if (!res.ok || !payload.success || !payload.data || !payload.data.previewUrl) {
      alert((payload && payload.message) || 'Tautan pratinjau ASN belum tersedia.');
      return;
    }
    const { previewUrl, fileName, mimeType } = payload.data;
    const isImage = String(mimeType || (asn && asn.mimeType) || '').startsWith('image/');
    if (isImage && typeof openFullscreenImageFromDataUrl === 'function') {
      openFullscreenImageFromDataUrl(previewUrl);
      return;
    }
    if (typeof openPdfDocumentPreviewModal === 'function') {
      openPdfDocumentPreviewModal({
        title: `Lampiran ASN ${(asn && asn.nomorAsn) || ''}`.trim(),
        fileName: fileName || (asn && asn.fileName) || 'dokumen-asn.pdf',
        previewUrl,
        downloadUrl: previewUrl,
        subtitle: asn && asn.filledByName ? `Diinput oleh ${asn.filledByName}` : 'Lampiran ASN'
      });
      return;
    }
    window.open(previewUrl, '_blank', 'noopener,noreferrer');
  } catch (err) {
    alert('Gagal membuka pratinjau lampiran ASN.');
  }
}

if (typeof window !== 'undefined') {
  window.getScheduleAsnSummary = getScheduleAsnSummary;
  window.fetchScheduleAsnStatusMap = fetchScheduleAsnStatusMap;
  window.openScheduleAsnModal = openScheduleAsnModal;
  window.closeScheduleAsnModal = closeScheduleAsnModal;
  window.handleScheduleAsnFileChange = handleScheduleAsnFileChange;
  window.handleSubmitScheduleAsn = handleSubmitScheduleAsn;
  window.previewCurrentScheduleAsn = previewCurrentScheduleAsn;
  window.getScheduleInboundRecords = () => (Array.isArray(scheduleInboundRecords) ? scheduleInboundRecords : []);
  window.ensureMasterSkuLoadedForCreatePo = ensureMasterSkuLoadedForCreatePo;
  window.lookupMasterSkuForCreatePo = lookupMasterSkuForCreatePo;
  window.validateCreatePoItemsAgainstMasterSku = validateCreatePoItemsAgainstMasterSku;
  window.openCreatePoSkuRejectModal = openCreatePoSkuRejectModal;
  window.closeCreatePoSkuRejectModal = closeCreatePoSkuRejectModal;
  window.openMasterSkuFromRejectModal = openMasterSkuFromRejectModal;
  window.downloadCreatePoTemplateExcel = downloadCreatePoTemplateExcel;
  window.parseCreatePoWorkbookRows = parseCreatePoWorkbookRows;
  window.handleCreatePoExcelUpload = handleCreatePoExcelUpload;
  window.switchCreatePoInputMode = switchCreatePoInputMode;
  window.handleCreatePoManualSkuInput = handleCreatePoManualSkuInput;
  window.selectCreatePoManualSkuSuggestion = selectCreatePoManualSkuSuggestion;
  window.addCreatePoManualItemRow = addCreatePoManualItemRow;
  window.updateCreatePoDraftItemQty = updateCreatePoDraftItemQty;
  window.removeCreatePoDraftItemRow = removeCreatePoDraftItemRow;
  window.clearCreatePoDraftItems = clearCreatePoDraftItems;
  window.renderCreatePoDraftItemsTable = renderCreatePoDraftItemsTable;
  window.handleCreatePoScheduleSelect = handleCreatePoScheduleSelect;
  window.renderCreatePoQuickNomorTags = renderCreatePoQuickNomorTags;
  window.selectCreatePoQuickNomor = selectCreatePoQuickNomor;
  window.openCreatePoModal = openCreatePoModal;
  window.closeCreatePoModal = closeCreatePoModal;
  window.openCreatePoFromSchedule = openCreatePoFromSchedule;
  window.openCreatePoFromScheduleFormModal = openCreatePoFromScheduleFormModal;
  window.handleSaveCreatePoSubmit = handleSaveCreatePoSubmit;
  window.handleDeleteCreatePoRecord = handleDeleteCreatePoRecord;
  window.getFilteredCreatePoRecords = getFilteredCreatePoRecords;
  window.resetCreatePoFilters = resetCreatePoFilters;
  window.toggleCreatePoDocDetail = toggleCreatePoDocDetail;
  window.renderCreatePoSection = renderCreatePoSection;
  window.buildCreatePoPdfDoc = buildCreatePoPdfDoc;
  window.previewCreatePoPdf = previewCreatePoPdf;
  window.closeCreatePoPdfPreviewModal = closeCreatePoPdfPreviewModal;
  window.downloadCreatePoPdf = downloadCreatePoPdf;
  window.getUnifiedCalendarRecords = getUnifiedCalendarRecords;
  window.handleInputScheduleDateModeChange = handleInputScheduleDateModeChange;
  window.getTomorrowDateStr = getTomorrowDateStr;
  window.getScheduleStatusMeta = getScheduleStatusMeta;
  window.normalizeSingleScheduleRecord = normalizeSingleScheduleRecord;
  window.normalizeScheduleArray = normalizeScheduleArray;
  window.loadScheduleInboundFromDB9 = loadScheduleInboundFromDB9;
  window.upsertSingleScheduleToDB9 = upsertSingleScheduleToDB9;
  window.deleteScheduleInboundFromDB9 = deleteScheduleInboundFromDB9;
  window.updateScheduleInboundStatus = updateScheduleInboundStatus;
  window.initScheduleInboundView = initScheduleInboundView;
  window.resetScheduleInboundForm = resetScheduleInboundForm;
  window.cancelEditScheduleInbound = resetScheduleInboundForm;
  window.openScheduleInputModal = openScheduleInputModal;
  window.closeScheduleInputModal = closeScheduleInputModal;
  window.editScheduleInboundInForm = editScheduleInboundInForm;
  window.openScheduleEditModal = openScheduleEditModal;
  window.closeScheduleEditModal = closeScheduleEditModal;
  window.handleEditModalDateChange = handleEditModalDateChange;
  window.handleScheduleEditModalSubmit = handleScheduleEditModalSubmit;
  window.addEditModalAsnInTag = addEditModalAsnInTag;
  window.removeEditModalAsnInTag = removeEditModalAsnInTag;
  window.renderEditModalAsnInTags = renderEditModalAsnInTags;
  window.handleEditModalAsnInInputKeydown = handleEditModalAsnInInputKeydown;
  window.addEditModalNomorPoTag = addEditModalNomorPoTag;
  window.removeEditModalNomorPoTag = removeEditModalNomorPoTag;
  window.renderEditModalNomorPoTags = renderEditModalNomorPoTags;
  window.handleEditModalNomorPoInputKeydown = handleEditModalNomorPoInputKeydown;
  window.quickFilterScheduleStatus = quickFilterScheduleStatus;
  window.handleScheduleInboundSubmit = handleScheduleInboundSubmit;
  window.renderInputScheduleRecentList = renderInputScheduleRecentList;
  window.renderInputScheduleRecentTable = renderInputScheduleRecentList;
  window.setScheduleCalendarMode = setScheduleCalendarMode;
  window.navigateScheduleCalendar = navigateScheduleCalendar;
  window.syncScheduleCalendarJumpInput = syncScheduleCalendarJumpInput;
  window.getWeekStringFromDate = getWeekStringFromDate;
  window.getDateFromWeekString = getDateFromWeekString;
  window.handleScheduleCalendarJumpDate = handleScheduleCalendarJumpDate;
  window.handleScheduleCalendarDatePickerChange = (val) => handleScheduleCalendarJumpDate(val);
  window.handleScheduleMonitorFilterChange = renderScheduleCalendarView;
  window.selectCalendarDateAndOpenDaily = selectCalendarDateAndOpenDaily;
  window.selectMobileScheduleFocusDate = selectMobileScheduleFocusDate;
  window.renderScheduleCalendarView = renderScheduleCalendarView;
  window.setScheduleReportDateMode = setScheduleReportDateMode;
  window.handleScheduleReportDateModeChange = handleScheduleReportDateModeChange;
  window.handleScheduleReportDateRangeChange = handleScheduleReportDateRangeChange;
  window.resetScheduleReportFilters = resetScheduleReportFilters;
  window.handleScheduleReportCustomDateChange = (val) => setScheduleReportDateMode('CUSTOM', val);
  window.getFilteredNextDayReportRecords = getFilteredNextDayReportRecords;
  window.renderNextDayScheduleReportTable = renderNextDayScheduleReportTable;
  window.renderScheduleInboundSection = renderScheduleInboundSection;
  window.openScheduleDetailModal = openScheduleDetailModal;
  window.closeScheduleDetailModal = closeScheduleDetailModal;
  window.toggleScheduleReschedulePanel = toggleScheduleReschedulePanel;
  window.handleExecuteScheduleReschedule = handleExecuteScheduleReschedule;
  window.loadIndonesianHolidays = loadIndonesianHolidays;
  window.getIndonesianHolidayInfo = getIndonesianHolidayInfo;
  window.isSundayDate = isSundayDate;
  window.checkScheduleDateBlock = checkScheduleDateBlock;
  window.getNextValidScheduleDate = getNextValidScheduleDate;
  window.SCHEDULE_CUTOFF_HOUR = SCHEDULE_CUTOFF_HOUR;
  window.SCHEDULE_CUTOFF_MINUTE = SCHEDULE_CUTOFF_MINUTE;
  window.parseScheduleTimeContext = parseScheduleTimeContext;
  window.getEarliestAllowedScheduleDate = getEarliestAllowedScheduleDate;
  window.validateScheduleTargetDate = validateScheduleTargetDate;
  window.handleScheduleInputDateChange = handleScheduleInputDateChange;
  window.handleScheduleRescheduleDateChange = handleScheduleRescheduleDateChange;
  window.buildScheduleInboundExportRows = buildScheduleInboundExportRows;
  window.exportScheduleInboundReport = exportScheduleInboundReport;
  window.reconcileScheduleAndInboundRecords = reconcileScheduleAndInboundRecords;
  window.handleConnectScheduleToInbound = handleConnectScheduleToInbound;
  window.handleDisconnectScheduleFromInbound = handleDisconnectScheduleFromInbound;
  window.handleManualSyncScheduleWithInbound = handleManualSyncScheduleWithInbound;
  window.handleConnectScheduleToArmadaInModal = handleConnectScheduleToArmadaInModal;
  window.normalizeCompareName = normalizeCompareName;
  window.getScheduleConnectedInboundRecord = getScheduleConnectedInboundRecord;
  window.getSchedulePdfSjRecord = getSchedulePdfSjRecord;
  window.deriveScheduleStatusFromInbound = deriveScheduleStatusFromInbound;
  window.getEffectiveScheduleQty = getEffectiveScheduleQty;
  window.formatScheduleQtyBreakdown = formatScheduleQtyBreakdown;
  window.handleScheduleCardDragStart = handleScheduleCardDragStart;
  window.handleScheduleCardDragEnd = handleScheduleCardDragEnd;
  window.handleScheduleDateDragOver = handleScheduleDateDragOver;
  window.handleScheduleDateDragLeave = handleScheduleDateDragLeave;
  window.handleScheduleDateDrop = handleScheduleDateDrop;
  window.isScheduleDraggable = isScheduleDraggable;
  window.isScheduleItemRescheduled = isScheduleItemRescheduled;
  window.isOriginalRescheduledHistory = isOriginalRescheduledHistory;
  window.isScheduleItemFromReschedule = isScheduleItemFromReschedule;
  window.isDraggingScheduleCard = false;
  window.addScheduleAsnInTag = addScheduleAsnInTag;
  window.removeScheduleAsnInTag = removeScheduleAsnInTag;
  window.renderScheduleAsnInTags = renderScheduleAsnInTags;
  window.handleScheduleAsnInInputKeydown = handleScheduleAsnInInputKeydown;
  window.addScheduleNomorPoTag = addScheduleNomorPoTag;
  window.removeScheduleNomorPoTag = removeScheduleNomorPoTag;
  window.renderScheduleNomorPoTags = renderScheduleNomorPoTags;
  window.handleScheduleNomorPoInputKeydown = handleScheduleNomorPoInputKeydown;
  window.matchesScheduleStatus = matchesScheduleStatus;
  window.setScheduleStatusFilter = setScheduleStatusFilter;
  window.setScheduleCalendarStatusFilter = setScheduleCalendarStatusFilter;
  window.toggleScheduleCalendarStatusDropdown = toggleScheduleCalendarStatusDropdown;
  window.closeScheduleCalendarStatusDropdown = closeScheduleCalendarStatusDropdown;
  window.handleScheduleReportStatusFilterChange = handleScheduleReportStatusFilterChange;
  window.updateScheduleCalendarNavContext = updateScheduleCalendarNavContext;
  window.renderScheduleCalendarStatusFilterBar = renderScheduleCalendarStatusFilterBar;
  window.renderScheduleTableStatusFilterBar = renderScheduleTableStatusFilterBar;
  window.toggleScheduleTableStatusDropdown = toggleScheduleTableStatusDropdown;
  window.closeScheduleTableStatusDropdown = closeScheduleTableStatusDropdown;
  window.setScheduleTableStatusFilter = setScheduleTableStatusFilter;
  window.updateTableSummaryButtonsActiveState = updateTableSummaryButtonsActiveState;
  window.canUserEditSchedule = canUserEditSchedule;
  window.canUserDeleteSchedule = canUserDeleteSchedule;
  window.isScheduleItemRejected = isScheduleItemRejected;
  window.switchScheduleInputNumberTab = switchScheduleInputNumberTab;
  window.autoGrowScheduleKeterangan = autoGrowScheduleKeterangan;
  window.updateCreatePoInfoSummaryMobile = updateCreatePoInfoSummaryMobile;
  window.expandCreatePoInfoSection = expandCreatePoInfoSection;
  window.toggleCreatePoInfoSectionMobile = toggleCreatePoInfoSectionMobile;
  window.syncCreatePoInfoCollapseState = syncCreatePoInfoCollapseState;
}
