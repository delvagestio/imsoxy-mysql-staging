/**
 * MODUL 5: DASHBOARD MONITORING INBOUND, MULTI-SLA ENGINE, INTERACTIVE CHARTS & ENHANCED TABLE (v1.5.7)
 * Aplikasi : Inbound Management System - Oxygen Commerce Warehouse
 * Created by Delva Gestio • Powered by AI
 */

// ============================================================================
// 1. ENGINE PERHITUNGAN MULTI-SLA REAL-TIME (ANTRIAN, BONGKAR, TURNAROUND & FU)
// ============================================================================

// Fallback helpers jika core.js belum dievaluasi terlebih dahulu
const getNextWorkingDay0600Safe = (dt) => {
  if (typeof getNextWorkingDay0600 === 'function') return getNextWorkingDay0600(dt);
  if (typeof window !== 'undefined' && typeof window.getNextWorkingDay0600 === 'function') return window.getNextWorkingDay0600(dt);
  if (typeof globalThis !== 'undefined' && typeof globalThis.getNextWorkingDay0600 === 'function') return globalThis.getNextWorkingDay0600(dt);
  return null;
};

const isUnscheduledInboundSafe = (rec) => {
  if (typeof isUnscheduledInbound === 'function') return isUnscheduledInbound(rec);
  if (typeof window !== 'undefined' && typeof window.isUnscheduledInbound === 'function') return window.isUnscheduledInbound(rec);
  if (typeof globalThis !== 'undefined' && typeof globalThis.isUnscheduledInbound === 'function') return globalThis.isUnscheduledInbound(rec);
  if (typeof isRecordInSchedule === 'function') return !isRecordInSchedule(rec);
  return false;
};

// A. SLA TURNAROUND / ARMADA INBOUND (Gate-In s/d Gate-Out — Max 16 Jam)
function calculateSlaStatus(record) {
  if (!record || record.status === 'Tolak') {
    return {
      seconds: 0,
      durationText: '-',
      code: 'REJECTED',
      label: 'DITOLAK',
      badgeClass: 'bg-slate-200 text-slate-700',
      cardBorder: 'border-slate-300',
      isRunning: false
    };
  }

  const startDt = parseTimestamp(record.waktuMasuk);
  if (!startDt) {
    return {
      seconds: 0,
      durationText: '00:00:00',
      code: 'ONTIME',
      label: 'ON TIME (≤16J)',
      badgeClass: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
      cardBorder: 'border-emerald-300',
      isRunning: false
    };
  }

  const isRunning = record.status === 'Masuk' || !record.waktuKeluar;
  const endDt = (!isRunning && record.waktuKeluar) ? (parseTimestamp(record.waktuKeluar) || new Date()) : new Date();
  let diffSec = Math.max(0, Math.floor((endDt.getTime() - startDt.getTime()) / 1000));
  let isOver = diffSec > SLA_ARMADA_LIMIT_SECONDS;

  // [ENHANCEMENT v1.5.5]: Jika armada inbound tidak ada di jadwal dan terindikasi OVER SLA (>16 Jam),
  // perhitungan SLA baru dihitung pada hari kerja berikutnya jam 06:00 WIB (skip Minggu & Libur Nasional)
  if (isOver && isUnscheduledInboundSafe(record)) {
    const baseDt = startDt || parseTimestamp(record.tanggal) || new Date();
    const deferredStartDt = getNextWorkingDay0600Safe(baseDt);
    if (deferredStartDt) {
      if (endDt.getTime() <= deferredStartDt.getTime()) {
        diffSec = 0;
        isOver = false;
      } else {
        diffSec = Math.max(0, Math.floor((endDt.getTime() - deferredStartDt.getTime()) / 1000));
        isOver = diffSec > SLA_ARMADA_LIMIT_SECONDS;
      }
    }
  }

  const durationText = formatDurationHMS(diffSec);

  if (isOver) {
    return {
      seconds: diffSec,
      durationText,
      code: 'OVER',
      label: 'OVER SLA (>16J)',
      badgeClass: 'bg-rose-100 text-rose-800 border border-rose-300',
      cardBorder: 'border-rose-400',
      isRunning
    };
  }

  if (diffSec >= SLA_ARMADA_WARN_SECONDS) {
    return {
      seconds: diffSec,
      durationText,
      code: 'WARNING',
      label: 'WARNING (14-16J)',
      badgeClass: 'bg-amber-100 text-amber-800 border border-amber-300',
      cardBorder: 'border-amber-400',
      isRunning
    };
  }

  return {
    seconds: diffSec,
    durationText,
    code: 'ONTIME',
    label: 'ON TIME (≤16J)',
    badgeClass: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
    cardBorder: 'border-emerald-300',
    isRunning
  };
}

// B. SLA ANTRIAN (Gate-In s/d Start Unloading QC — Max 2 Jam)
function calculateSlaAntrianStatus(record) {
  if (!record || record.status === 'Tolak') {
    return {
      seconds: 0,
      durationText: '-',
      code: 'REJECTED',
      label: 'DITOLAK',
      badgeClass: 'bg-slate-100 text-slate-500',
      isLate: false,
      isRunning: false
    };
  }

  const gateInDt = parseTimestamp(record.waktuMasuk);
  if (!gateInDt) {
    return {
      seconds: 0,
      durationText: '00:00:00',
      code: 'ONTIME',
      label: 'ONTIME (≤2J)',
      badgeClass: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
      isLate: false,
      isRunning: false
    };
  }

  const startUnlDt = parseTimestamp(record.waktuStartUnloading);
  const finishUnlDt = parseTimestamp(record.waktuFinishUnloading);
  const gateOutDt = parseTimestamp(record.waktuKeluar);

  let endDt = startUnlDt;
  let isRunning = false;

  if (!endDt) {
    if (finishUnlDt) {
      endDt = finishUnlDt;
    } else if (record.status === 'Keluar' && gateOutDt) {
      endDt = gateOutDt;
    } else {
      endDt = new Date();
      isRunning = true;
    }
  }

  let diffSec = Math.max(0, Math.floor((endDt.getTime() - gateInDt.getTime()) / 1000));
  let isLate = diffSec > SLA_ANTRIAN_LIMIT_SECONDS;

  // [ENHANCEMENT v1.5.5]: Jika armada inbound tidak ada di jadwal dan terindikasi LATE ANTRIAN (>2 Jam),
  // perhitungan SLA baru dihitung pada hari kerja berikutnya jam 06:00 WIB (skip Minggu & Libur Nasional)
  if (isLate && isUnscheduledInboundSafe(record)) {
    const baseDt = gateInDt || parseTimestamp(record.tanggal) || new Date();
    const deferredStartDt = getNextWorkingDay0600Safe(baseDt);
    if (deferredStartDt) {
      if (endDt.getTime() <= deferredStartDt.getTime()) {
        diffSec = 0;
        isLate = false;
      } else {
        diffSec = Math.max(0, Math.floor((endDt.getTime() - deferredStartDt.getTime()) / 1000));
        isLate = diffSec > SLA_ANTRIAN_LIMIT_SECONDS;
      }
    }
  }

  const durationText = formatDurationHMS(diffSec);

  if (isLate) {
    return {
      seconds: diffSec,
      durationText,
      code: 'LATE',
      label: 'LATE ANTRIAN (>2J)',
      badgeClass: 'bg-rose-100 text-rose-800 border border-rose-300',
      isLate: true,
      isRunning
    };
  }

  if (diffSec >= SLA_ANTRIAN_WARN_SECONDS) {
    return {
      seconds: diffSec,
      durationText,
      code: 'ONTIME',
      label: 'WARNING (1.5-2J)',
      badgeClass: 'bg-amber-100 text-amber-800 border border-amber-300',
      isLate: false,
      isRunning
    };
  }

  return {
    seconds: diffSec,
    durationText,
    code: 'ONTIME',
    label: 'ONTIME (≤2J)',
    badgeClass: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
    isLate: false,
    isRunning
  };
}

// C. SLA BONGKAR (Start Unloading s/d Finish Unloading QC — Max 4 Jam)
function calculateSlaBongkarStatus(record) {
  if (!record || record.status === 'Tolak') {
    return {
      seconds: 0,
      durationText: '-',
      code: 'REJECTED',
      label: 'DITOLAK',
      badgeClass: 'bg-slate-100 text-slate-500',
      isDelay: false,
      isRunning: false
    };
  }

  const startUnlDt = parseTimestamp(record.waktuStartUnloading);
  if (!startUnlDt) {
    return {
      seconds: 0,
      durationText: '00:00:00',
      code: 'WAITING_START',
      label: 'BELUM MULAI',
      badgeClass: 'bg-slate-100 text-slate-600 border border-slate-200',
      isDelay: false,
      isRunning: false
    };
  }

  const finishUnlDt = parseTimestamp(record.waktuFinishUnloading);
  const gateOutDt = parseTimestamp(record.waktuKeluar);

  let endDt = finishUnlDt;
  let isRunning = false;

  if (!endDt) {
    if (record.status === 'Keluar' && gateOutDt) {
      endDt = gateOutDt;
    } else {
      endDt = new Date();
      isRunning = true;
    }
  }

  let diffSec = Math.max(0, Math.floor((endDt.getTime() - startUnlDt.getTime()) / 1000));
  let isDelay = diffSec > SLA_BONGKAR_LIMIT_SECONDS;

  // [ENHANCEMENT v1.5.5]: Jika armada inbound tidak ada di jadwal dan terindikasi DELAY BONGKAR (>4 Jam),
  // perhitungan SLA baru dihitung pada hari kerja berikutnya jam 06:00 WIB (skip Minggu & Libur Nasional)
  if (isDelay && isUnscheduledInboundSafe(record)) {
    const baseDt = startUnlDt || parseTimestamp(record.tanggal) || new Date();
    const deferredStartDt = getNextWorkingDay0600Safe(baseDt);
    if (deferredStartDt) {
      if (endDt.getTime() <= deferredStartDt.getTime()) {
        diffSec = 0;
        isDelay = false;
      } else {
        diffSec = Math.max(0, Math.floor((endDt.getTime() - deferredStartDt.getTime()) / 1000));
        isDelay = diffSec > SLA_BONGKAR_LIMIT_SECONDS;
      }
    }
  }

  const durationText = formatDurationHMS(diffSec);

  if (isDelay) {
    return {
      seconds: diffSec,
      durationText,
      code: 'DELAY',
      label: 'DELAY BONGKAR (>4J)',
      badgeClass: 'bg-amber-100 text-amber-900 border border-amber-300',
      isDelay: true,
      isRunning
    };
  }

  if (diffSec >= SLA_BONGKAR_WARN_SECONDS) {
    return {
      seconds: diffSec,
      durationText,
      code: 'ONTIME',
      label: 'WARNING (3-4J)',
      badgeClass: 'bg-amber-50 text-amber-800 border border-amber-200',
      isDelay: false,
      isRunning
    };
  }

  return {
    seconds: diffSec,
    durationText,
    code: 'ONTIME',
    label: 'ONTIME (≤4J)',
    badgeClass: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
    isDelay: false,
    isRunning
  };
}

// D. SLA WAITING FEEDBACK (Timestamp FU Seller/BD Pertama s/d Timestamp Done Feedback Ticket Terakhir - Multi-Ticket v1.5.7)
function calculateSlaFuSellerStatus(record) {
  if (!record || record.status === 'Tolak') {
    return {
      seconds: 0,
      durationText: '-',
      code: 'NONE',
      label: 'TIDAK ADA FU',
      badgeClass: 'bg-slate-100 text-slate-500',
      hasFu: false,
      isRunning: false,
      totalTickets: 0,
      openTickets: 0,
      doneTickets: 0
    };
  }

  const subs = (typeof normalizeFuSubmissions === 'function')
    ? normalizeFuSubmissions(record.fuSellerCase, record)
    : (Array.isArray(record.fuSellerCase?.submissions) ? record.fuSellerCase.submissions : []);

  // Waktu mulai SLA Feedback diambil dari ticket PERTAMA (paling awal) yang disubmit pada armada tersebut
  let startFuStr = '';
  if (subs.length > 0) {
    let earliestMs = Infinity;
    subs.forEach(s => {
      const tsStr = String((s && (s.waktu || s.createdAt)) || '').trim();
      const dt = parseTimestamp(tsStr);
      if (dt && dt.getTime() < earliestMs) {
        earliestMs = dt.getTime();
        startFuStr = tsStr;
      }
    });
    if (!startFuStr) {
      startFuStr = String((subs[0] && (subs[0].waktu || subs[0].createdAt)) || '').trim();
    }
  }
  if (!startFuStr) {
    startFuStr = String(record.waktuFuSeller || record.fuSellerCase?.firstFuAt || '').trim();
  }

  if (!startFuStr) {
    return {
      seconds: 0,
      durationText: '-',
      code: 'NONE',
      label: 'TIDAK ADA FU',
      badgeClass: 'bg-slate-100 text-slate-500',
      hasFu: false,
      isRunning: false,
      totalTickets: 0,
      openTickets: 0,
      doneTickets: 0
    };
  }

  const startFuDt = parseTimestamp(startFuStr);
  if (!startFuDt) {
    return {
      seconds: 0,
      durationText: '-',
      code: 'NONE',
      label: 'TIDAK ADA FU',
      badgeClass: 'bg-slate-100 text-slate-500',
      hasFu: false,
      isRunning: false,
      totalTickets: 0,
      openTickets: 0,
      doneTickets: 0
    };
  }

  const totalTickets = subs.length;
  let openTickets = 0;
  let doneTickets = 0;
  let latestDoneDt = null;

  if (totalTickets > 0) {
    subs.forEach(s => {
      const ticketDone = Boolean(s && (s.isDone || s.status === 'DONE' || s.waktuDoneFeedback || s.closedAt));
      if (ticketDone) {
        doneTickets++;
        const closeStr = String((s && (s.waktuDoneFeedback || s.closedAt)) || '').trim();
        const dt = parseTimestamp(closeStr);
        if (dt && (!latestDoneDt || dt.getTime() > latestDoneDt.getTime())) {
          latestDoneDt = dt;
        }
      } else {
        openTickets++;
      }
    });
  }

  // Selama masih ada minimal 1 ticket berstatus OPEN (Waiting Feedback), maka status keseluruhan WAITING FEEDBACK & timer terus berjalan
  let isDone = false;
  if (totalTickets > 0) {
    isDone = openTickets === 0 && doneTickets > 0;
  } else {
    isDone = Boolean(record.waktuDoneFeedback || record.statusFuSeller === 'Done Feedback' || record.fuSellerCase?.status === 'DONE');
  }

  const doneFuDt = isDone
    ? (latestDoneDt || parseTimestamp(record.waktuDoneFeedback) || parseTimestamp(record.fuSellerCase?.doneAt) || new Date())
    : null;
  const isRunning = !isDone;
  const endDt = doneFuDt || new Date();
  const diffSec = Math.max(0, Math.floor((endDt.getTime() - startFuDt.getTime()) / 1000));
  const durationText = formatDurationHMS(diffSec);

  if (isRunning) {
    return {
      seconds: diffSec,
      durationText,
      code: 'WAITING_FEEDBACK',
      label: 'WAITING FEEDBACK',
      badgeClass: 'bg-orange-100 text-orange-800 border border-orange-300 animate-pulse',
      hasFu: true,
      isRunning: true,
      totalTickets: totalTickets || 1,
      openTickets: totalTickets > 0 ? openTickets : 1,
      doneTickets
    };
  }

  return {
    seconds: diffSec,
    durationText,
    code: 'DONE_FEEDBACK',
    label: 'DONE FEEDBACK',
    badgeClass: 'bg-emerald-100 text-emerald-800 border border-emerald-300',
    hasFu: true,
    isRunning: false,
    totalTickets: totalTickets || 1,
    openTickets: 0,
    doneTickets: totalTickets > 0 ? doneTickets : 1
  };
}

// ============================================================================
// 2. LIVE CLOCK & REAL-TIME TICKER SETIAP 1 DETIK
// ============================================================================
function startClockAndSlaTicker() {
  if (clockTickerInterval) clearInterval(clockTickerInterval);

  const tick = () => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    const clockEl = getEl('liveClock');
    if (clockEl) clockEl.textContent = hh + ':' + mm + ':' + ss + ' WIB';
    const loginTimeText = hh + '.' + mm + '.' + ss + ' WIB';
    const mobileLoginClockEl = getEl('live-clock');
    if (mobileLoginClockEl) mobileLoginClockEl.textContent = loginTimeText;
    const desktopLoginClockEl = getEl('loginDesktopServerTime');
    if (desktopLoginClockEl) desktopLoginClockEl.textContent = loginTimeText;

    const sidebarDateEl = getEl('sidebarDateText');
    if (sidebarDateEl) {
      const todayFormatted = typeof formatIndonesianFullDayDateDisplay === 'function'
        ? formatIndonesianFullDayDateDisplay(getTodayDateStr())
        : (typeof formatIndonesianDateDisplay === 'function' ? formatIndonesianDateDisplay(getTodayDateStr()) : getTodayDateStr());
      if (sidebarDateEl.textContent !== todayFormatted) {
        sidebarDateEl.textContent = todayFormatted;
      }
    }

    const todayStr = getTodayDateStr();
    if (lastCheckedTodayDateStr && todayStr !== lastCheckedTodayDateStr) {
      lastCheckedTodayDateStr = todayStr;
      updateUIState(true);
    }

    document.querySelectorAll('[data-live-timer]').forEach(el => {
      const recId = el.getAttribute('data-live-timer');
      const r = findRecordByIdRobust(recId);
      if (r && r.status === 'Masuk') {
        const sla = calculateSlaStatus(r);
        el.textContent = sla.durationText;
      }
    });

    document.querySelectorAll('[data-live-antrian-timer]').forEach(el => {
      const recId = el.getAttribute('data-live-antrian-timer');
      const r = findRecordByIdRobust(recId);
      if (r) {
        const slaAnt = calculateSlaAntrianStatus(r);
        if (slaAnt.isRunning) el.textContent = slaAnt.durationText;
      }
    });

    document.querySelectorAll('[data-live-bongkar-timer]').forEach(el => {
      const recId = el.getAttribute('data-live-bongkar-timer');
      const r = findRecordByIdRobust(recId);
      if (r) {
        const slaBng = calculateSlaBongkarStatus(r);
        if (slaBng.isRunning) el.textContent = slaBng.durationText;
      }
    });

    document.querySelectorAll('[data-live-fuseller-timer]').forEach(el => {
      const recId = el.getAttribute('data-live-fuseller-timer');
      const r = findRecordByIdRobust(recId);
      if (r) {
        const slaFu = calculateSlaFuSellerStatus(r);
        if (slaFu.isRunning) el.textContent = slaFu.durationText;
      }
    });
  };

  tick();
  clockTickerInterval = setInterval(tick, 1000);
}

// ============================================================================
// 3. FILTER TANGGAL, STATUS, BONGKAR, SLA & INTERAKTIF METRIK / PIE CHART
// ============================================================================
function handleDateFilterModeChange() {
  const modeEl = getEl('filterDateMode');
  const subBar = getEl('monitorDateSubBar');
  const customDateWrap = getEl('filterCustomDateWrap');
  const customDateEl = getEl('filterCustomDate');
  const rangeWrapEl = getEl('filterDateRangeWrap');
  if (!modeEl) return;

  const mode = modeEl.value;
  const isCustom = mode === 'CUSTOM_DATE';
  const isRange = mode === 'DATE_RANGE';

  if (subBar) {
    subBar.classList.toggle('hidden', !isCustom && !isRange);
  }
  if (customDateWrap) {
    customDateWrap.classList.toggle('hidden', !isCustom);
  }
  if (customDateEl && isCustom && !customDateEl.value) {
    customDateEl.value = getTodayDateStr();
  }
  if (rangeWrapEl) {
    rangeWrapEl.classList.toggle('hidden', !isRange);
  }
  renderMonitoringDashboard(true);
}

function resetFilters() {
  const today = getTodayDateStr();
  if (getEl('searchInput')) getEl('searchInput').value = '';
  if (getEl('filterDateMode')) getEl('filterDateMode').value = 'DEFAULT_TODAY_PENDING';
  if (getEl('filterCustomDate')) getEl('filterCustomDate').value = today;
  if (getEl('filterCustomDateWrap')) getEl('filterCustomDateWrap').classList.add('hidden');
  if (getEl('filterDateRangeWrap')) getEl('filterDateRangeWrap').classList.add('hidden');
  if (getEl('monitorDateSubBar')) getEl('monitorDateSubBar').classList.add('hidden');
  if (getEl('filterStartDate')) getEl('filterStartDate').value = today;
  if (getEl('filterEndDate')) getEl('filterEndDate').value = today;
  if (getEl('filterStatus')) getEl('filterStatus').value = 'ALL';
  if (getEl('filterUnloadingStatus')) getEl('filterUnloadingStatus').value = 'ALL';
  if (getEl('filterSla')) getEl('filterSla').value = 'ALL';

  activePieSliceFilter = 'ALL';
  activeBarChartFilter = null;
  const pieBanner = getEl('pieActiveFilterBanner');
  if (pieBanner) pieBanner.classList.add('hidden');
  updateBarActiveFilterBanner();

  renderMonitoringDashboard(true);
}

function handleInteractiveMetricClick(filterType, filterValue) {
  const statusEl = getEl('filterStatus');
  const slaEl = getEl('filterSla');

  if (filterType === 'ALL') {
    if (statusEl) statusEl.value = 'ALL';
    if (slaEl) slaEl.value = 'ALL';
    activePieSliceFilter = 'ALL';
    activeBarChartFilter = null;
    const pieBanner = getEl('pieActiveFilterBanner');
    if (pieBanner) pieBanner.classList.add('hidden');
    updateBarActiveFilterBanner();
  } else if (filterType === 'STATUS') {
    if (statusEl) {
      statusEl.value = (statusEl.value === filterValue) ? 'ALL' : filterValue;
    }
  } else if (filterType === 'SLA') {
    if (slaEl) {
      slaEl.value = (slaEl.value === filterValue) ? 'ALL' : filterValue;
    }
  }

  renderMonitoringDashboard(true);

  if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(max-width: 639.98px)').matches) {
    const mobTableBadge = getEl('mobTabBadge_table');
    if (mobTableBadge && typeof getFilteredRecordsForTable === 'function') {
      mobTableBadge.textContent = String(getFilteredRecordsForTable().length);
    }
  }
}

function toggleInteractivePieSlice(sliceKey, sliceLabel) {
  const banner = getEl('pieActiveFilterBanner');
  const textEl = getEl('pieActiveFilterText');

  if (activePieSliceFilter === sliceKey) {
    activePieSliceFilter = 'ALL';
    if (banner) banner.classList.add('hidden');
  } else {
    activePieSliceFilter = sliceKey;
    if (textEl) textEl.textContent = sliceLabel;
    if (banner) banner.classList.remove('hidden');
  }

  renderMonitoringDashboard(true);
}

function clearInteractivePieFilter() {
  activePieSliceFilter = 'ALL';
  const banner = getEl('pieActiveFilterBanner');
  if (banner) banner.classList.add('hidden');
  renderMonitoringDashboard(true);
}

function handleBarChartClick(elements) {
  if (!elements || elements.length === 0) return;
  const idx = elements[0].index;
  const inst = inboundAnalyticsChartInstance;
  if (!inst || !inst.$barItems || !inst.$barItems[idx]) return;
  const item = inst.$barItems[idx];

  if (activeBarChartFilter && activeBarChartFilter.dimension === currentChartDimension && String(activeBarChartFilter.value).toUpperCase() === String(item.value).toUpperCase()) {
    activeBarChartFilter = null;
  } else {
    activeBarChartFilter = {
      dimension: currentChartDimension,
      value: item.value,
      label: item.label
    };
  }
  updateBarActiveFilterBanner();
  renderMonitoringDashboard(true);
}

function clearInteractiveBarFilter() {
  activeBarChartFilter = null;
  updateBarActiveFilterBanner();
  renderMonitoringDashboard(true);
}

function updateBarActiveFilterBanner() {
  const banner = getEl('barActiveFilterBanner');
  const textEl = getEl('barActiveFilterText');
  if (!banner) return;
  if (activeBarChartFilter) {
    const dimTitle = activeBarChartFilter.dimension === 'HOUR'
      ? 'Jam Kedatangan'
      : (activeBarChartFilter.dimension === 'VEHICLE' ? 'Tipe Armada' : 'Top Supplier');
    if (textEl) textEl.textContent = dimTitle + ' (' + activeBarChartFilter.label + ')';
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }
}

window.handleBarChartClick = handleBarChartClick;
window.clearInteractiveBarFilter = clearInteractiveBarFilter;
window.updateBarActiveFilterBanner = updateBarActiveFilterBanner;

function createCardRipple(card, event) {
  if (!card) return;
  try {
    const rect = card.getBoundingClientRect();
    const circle = document.createElement('span');
    const diameter = Math.max(card.clientWidth, card.clientHeight, 40);
    const radius = diameter / 2;

    const clientX = (event && typeof event.clientX === 'number' && event.clientX > 0)
      ? event.clientX
      : rect.left + rect.width / 2;
    const clientY = (event && typeof event.clientY === 'number' && event.clientY > 0)
      ? event.clientY
      : rect.top + rect.height / 2;

    circle.style.width = circle.style.height = `${diameter}px`;
    circle.style.left = `${clientX - rect.left - radius}px`;
    circle.style.top = `${clientY - rect.top - radius}px`;
    circle.className = 'oxy-card-ripple-effect';

    const prev = card.querySelector('.oxy-card-ripple-effect');
    if (prev) prev.remove();

    card.appendChild(circle);
    setTimeout(() => {
      if (circle.parentNode) circle.remove();
    }, 600);
  } catch (err) {
    console.warn('[Ripple] Gagal membuat efek animasi klik:', err);
  }
}

function handleDurationMetricClick(metricKey, event) {
  const cardMap = {
    ANTRIAN: getEl('cardAvgAntrian'),
    BONGKAR: getEl('cardAvgBongkar'),
    TURNAROUND: getEl('cardAvgTurnaround'),
    FEEDBACK: getEl('cardAvgFeedback')
  };

  const card = (cardMap && cardMap[metricKey]) || (typeof metricKey === 'string' ? getEl(metricKey) : metricKey);
  if (card) {
    createCardRipple(card, event);
  }
  // Murni tampilan saja: tidak mengubah filter, tabel, bar chart, maupun pie chart
}

function switchChartDimension(dim) {
  currentChartDimension = dim || 'HOUR';
  activeBarChartFilter = null;
  updateBarActiveFilterBanner();
  const btnHour = getEl('btnChartModeHour');
  const btnType = getEl('btnChartModeType');
  const btnSupp = getEl('btnChartModeSupplier');

  const setBtnState = (btn, isActive) => {
    if (!btn) return;
    btn.className = isActive
      ? 'px-2.5 py-1 rounded-lg bg-[#1d236e] text-white transition'
      : 'px-2.5 py-1 rounded-lg text-slate-600 hover:bg-slate-200 transition';
  };

  setBtnState(btnHour, currentChartDimension === 'HOUR');
  setBtnState(btnType, currentChartDimension === 'VEHICLE');
  setBtnState(btnSupp, currentChartDimension === 'SUPPLIER');

  renderInteractiveCharts(getFilteredRecordsForTable());
}

function refreshChartsManual() {
  renderInteractiveCharts(getFilteredRecordsForTable());
}

function getDateScopedRecordsForMonitor() {
  const dateMode = getEl('filterDateMode') ? getEl('filterDateMode').value : 'DEFAULT_TODAY_PENDING';
  const customDate = getEl('filterCustomDate') ? getEl('filterCustomDate').value : getTodayDateStr();
  const startDate = getEl('filterStartDate') ? getEl('filterStartDate').value : '';
  const endDate = getEl('filterEndDate') ? getEl('filterEndDate').value : '';
  const today = getTodayDateStr();

  const scopeLabel = getEl('metricDateScopeLabel');
  if (scopeLabel) {
    const todayIndo = typeof formatIndonesianDateDisplay === 'function' ? formatIndonesianDateDisplay(today) : today;
    const customDateIndo = typeof formatIndonesianDateDisplay === 'function' ? formatIndonesianDateDisplay(customDate) : customDate;
    const startIndo = startDate ? (typeof formatIndonesianDateDisplay === 'function' ? formatIndonesianDateDisplay(startDate) : startDate) : '-';
    const endIndo = endDate ? (typeof formatIndonesianDateDisplay === 'function' ? formatIndonesianDateDisplay(endDate) : endDate) : '-';
    if (dateMode === 'DEFAULT_TODAY_PENDING') scopeLabel.textContent = 'Hari Ini (' + todayIndo + ') + Armada Aktif';
    else if (dateMode === 'CUSTOM_DATE') scopeLabel.textContent = 'Tanggal: ' + customDateIndo;
    else if (dateMode === 'DATE_RANGE') scopeLabel.textContent = 'Rentang: ' + startIndo + ' s/d ' + endIndo;
    else scopeLabel.textContent = 'Semua Tanggal History';
  }

  return allRecords.filter(r => {
    if (dateMode === 'DEFAULT_TODAY_PENDING') {
      return r.tanggal === today || r.status === 'Masuk';
    }
    if (dateMode === 'CUSTOM_DATE') {
      return !customDate || r.tanggal === customDate;
    }
    if (dateMode === 'DATE_RANGE') {
      if (startDate && r.tanggal < startDate) return false;
      if (endDate && r.tanggal > endDate) return false;
      return true;
    }
    return true;
  });
}

function getFilteredRecordsForTable(baseRecords = null) {
  const baseRecordsList = Array.isArray(baseRecords) ? baseRecords : getDateScopedRecordsForMonitor();
  const q = (getEl('searchInput') ? getEl('searchInput').value : '').trim().toLowerCase();
  const statusFilter = getEl('filterStatus') ? getEl('filterStatus').value : 'ALL';
  const unlFilter = getEl('filterUnloadingStatus') ? getEl('filterUnloadingStatus').value : 'ALL';
  const slaFilter = getEl('filterSla') ? getEl('filterSla').value : 'ALL';

  return baseRecordsList.filter(r => {
    if (q) {
      const suppSeq = getSupplierDisplayWithSequence(r);
      const haystack = [
        r.noAntrian, r.noPolisi, r.tipeKendaraan, r.namaSupplier, suppSeq,
        r.namaBrand, r.namaDriver, r.noHpDriver, r.securityMasuk, r.securityKeluar,
        r.qcOfficer, r.adminSjOfficer, r.adminPdfSjOfficer, r.pdfSjDoFileName,
        r.alasanLateAntrian, r.alasanDelayBongkar,
        r.kolomFuSeller, r.catatanFuSeller, r.catatanDoneFeedback, r.catatan
      ].join(' ').toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;

    if (unlFilter !== 'ALL') {
      const effUnl = getEffectiveUnloadingStatus(r);
      const isFinishQc = isRecordFinishUnloadingComplete(r);
      const hasSj = typeof hasRecordFotoSjDo === 'function' ? hasRecordFotoSjDo(r) : Boolean(r.fotoDokumenUnloading || r.hasFotoDokumen || r.waktuUploadSj);
      const hasPdf = typeof hasRecordPdfSjDo === 'function' ? hasRecordPdfSjDo(r) : Boolean(r.pdfSjDoData || r.hasPdfSjDo || r.waktuUploadPdfSj);

      if (unlFilter === 'MENUNGGU_BONGKAR' && effUnl !== 'Menunggu Bongkar') return false;
      if (unlFilter === 'SEDANG_DIBONGKAR' && effUnl !== 'Sedang Dibongkar') return false;
      if (unlFilter === 'FINISH_UNLOADING_QC' && effUnl !== 'Finish Unloading QC') return false;
      if (unlFilter === 'PENDING_SJ' && !(isFinishQc && (!hasSj || !hasPdf))) return false;
      if (unlFilter === 'SELESAI_LENGKAP' && !(isFinishQc && hasSj && hasPdf)) return false;
      if (unlFilter === 'DITOLAK' && r.status !== 'Tolak') return false;
    }

    if (slaFilter !== 'ALL' || activePieSliceFilter !== 'ALL') {
      const slaTurn = calculateSlaStatus(r);
      const slaAnt = calculateSlaAntrianStatus(r);
      const slaBng = calculateSlaBongkarStatus(r);
      const slaFu = calculateSlaFuSellerStatus(r);

      if (slaFilter !== 'ALL') {
        if (slaFilter === 'ONTIME' && (r.status === 'Tolak' || slaTurn.code === 'OVER')) return false;
        if (slaFilter === 'WARNING' && slaTurn.code !== 'WARNING') return false;
        if (slaFilter === 'OVER' && slaTurn.code !== 'OVER') return false;
        if (slaFilter === 'ONTIME_ANTRIAN' && (r.status === 'Tolak' || slaAnt.code !== 'ONTIME')) return false;
        if (slaFilter === 'LATE_ANTRIAN' && slaAnt.code !== 'LATE') return false;
        if (slaFilter === 'ONTIME_BONGKAR' && (r.status === 'Tolak' || slaBng.code !== 'ONTIME')) return false;
        if (slaFilter === 'DELAY_BONGKAR' && slaBng.code !== 'DELAY') return false;
        if (slaFilter === 'FU_SELLER_ACTIVE' && slaFu.code !== 'WAITING_FEEDBACK') return false;
        if (slaFilter === 'FU_SELLER_DONE' && slaFu.code !== 'DONE_FEEDBACK') return false;
        if (slaFilter === 'IN_SCHEDULE' && !isRecordInSchedule(r)) return false;
        if (slaFilter === 'OUT_OF_SCHEDULE' && isRecordInSchedule(r)) return false;
      }

      if (activePieSliceFilter !== 'ALL') {
        if (activePieSliceFilter === 'ONTIME_TURNAROUND' && (r.status === 'Tolak' || slaTurn.code !== 'ONTIME')) return false;
        if (activePieSliceFilter === 'WARN_TURNAROUND' && slaTurn.code !== 'WARNING') return false;
        if (activePieSliceFilter === 'OVER_TURNAROUND' && slaTurn.code !== 'OVER') return false;
        if (activePieSliceFilter === 'LATE_ANTRIAN' && slaAnt.code !== 'LATE') return false;
        if (activePieSliceFilter === 'DELAY_BONGKAR' && slaBng.code !== 'DELAY') return false;
        if (activePieSliceFilter === 'WAITING_FU' && slaFu.code !== 'WAITING_FEEDBACK') return false;
        if (activePieSliceFilter === 'REJECTED' && r.status !== 'Tolak') return false;
      }
    }

    if (activeBarChartFilter) {
      const { dimension, value } = activeBarChartFilter;
      if (dimension === 'HOUR') {
        const dt = parseTimestamp(r.waktuMasuk);
        if (!dt || dt.getHours() !== Number(value)) return false;
      } else if (dimension === 'VEHICLE') {
        const t = (r.tipeKendaraan || 'LAINNYA').toUpperCase();
        if (t !== String(value).toUpperCase()) return false;
      } else if (dimension === 'SUPPLIER') {
        const s = (r.namaSupplier || 'TANPA NAMA').toUpperCase();
        if (s !== String(value).toUpperCase()) return false;
      }
    }

    return true;
  });
}

// ============================================================================
// 4. RENDER METRIK UTAMA, 4 KARTU SLA & LIVE TICKER (PERBAIKAN POIN 1 GAMBAR 1 & 2)
// ============================================================================
function renderMonitoringDashboard(refreshChart = false) {
  const scopedRecords = getDateScopedRecordsForMonitor();
  const filteredRecords = getFilteredRecordsForTable(scopedRecords);

  const totalCount = scopedRecords.length;
  let activeCount = 0;
  let finishedCount = 0;
  let rejectedCount = 0;
  for (let i = 0; i < scopedRecords.length; i++) {
    const st = scopedRecords[i] && scopedRecords[i].status;
    if (st === 'Masuk') activeCount++;
    else if (st === 'Keluar') finishedCount++;
    else if (st === 'Tolak') rejectedCount++;
  }

  if (getEl('metricTotalToday')) getEl('metricTotalToday').textContent = totalCount;
  if (getEl('metricActive')) getEl('metricActive').textContent = activeCount;
  if (getEl('metricFinished')) getEl('metricFinished').textContent = finishedCount;
  if (getEl('metricRejected')) getEl('metricRejected').textContent = rejectedCount;

  let antOntime = 0, antLate = 0, antReasonFilled = 0;
  let bngOntime = 0, bngDelay = 0, bngReasonFilled = 0;
  let armOntime = 0, armOver = 0;
  let schedMatched = 0, schedUnmatched = 0;

  scopedRecords.forEach(r => {
    if (isRecordInSchedule(r)) schedMatched++;
    else schedUnmatched++;

    if (r.status === 'Tolak') return;

    const sAnt = calculateSlaAntrianStatus(r);
    if (sAnt.code === 'LATE') {
      antLate++;
      if (r.alasanLateAntrian) antReasonFilled++;
    } else {
      antOntime++;
    }

    const sBng = calculateSlaBongkarStatus(r);
    if (sBng.code === 'DELAY') {
      bngDelay++;
      if (r.alasanDelayBongkar) bngReasonFilled++;
    } else if (sBng.code === 'ONTIME') {
      bngOntime++;
    }

    const sArm = calculateSlaStatus(r);
    if (sArm.code === 'OVER') armOver++;
    else armOntime++;
  });

  if (getEl('slaCardAntrianOntime')) getEl('slaCardAntrianOntime').textContent = antOntime;
  if (getEl('slaCardAntrianLate')) getEl('slaCardAntrianLate').textContent = antLate;
  if (getEl('slaCardAntrianReasonInfo')) {
    getEl('slaCardAntrianReasonInfo').textContent = antLate > 0
      ? 'Alasan terisi: ' + antReasonFilled + '/' + antLate + ' armada Late'
      : 'Semua antrian ≤ 2 Jam (Ontime)';
  }

  if (getEl('slaCardBongkarOntime')) getEl('slaCardBongkarOntime').textContent = bngOntime;
  if (getEl('slaCardBongkarDelay')) getEl('slaCardBongkarDelay').textContent = bngDelay;
  if (getEl('slaCardBongkarReasonInfo')) {
    getEl('slaCardBongkarReasonInfo').textContent = bngDelay > 0
      ? 'Alasan terisi: ' + bngReasonFilled + '/' + bngDelay + ' armada Delay'
      : 'Semua proses bongkar ≤ 4 Jam';
  }

  if (getEl('slaCardArmadaOntime')) getEl('slaCardArmadaOntime').textContent = armOntime;
  if (getEl('slaCardArmadaOver')) getEl('slaCardArmadaOver').textContent = armOver;

  if (getEl('slaCardScheduleMatched')) getEl('slaCardScheduleMatched').textContent = schedMatched;
  if (getEl('slaCardScheduleUnmatched')) getEl('slaCardScheduleUnmatched').textContent = schedUnmatched;

  if (getEl('mobTabBadge_metrics')) getEl('mobTabBadge_metrics').textContent = totalCount;
  if (getEl('mobTabBadge_ticker')) getEl('mobTabBadge_ticker').textContent = activeCount;
  if (getEl('mobTabBadge_table')) getEl('mobTabBadge_table').textContent = filteredRecords.length;

  renderActiveTickerCards();
  renderMonitoringTable(refreshChart, filteredRecords);
}

// Perbaikan Poin 1: Nama Security Gate-In menggunakan penggabungan string eksplisit & identik dengan Gambar 2
function renderActiveTickerCards() {
  const container = getEl('activeTickerCards');
  if (!container) return;

  const activeList = activeRecordsCache || allRecords.filter(r => r.status === 'Masuk');
  if (activeList.length === 0) {
    container.innerHTML =
      '<div class="col-span-full py-6 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">' +
        'Tidak ada armada yang sedang aktif di area gudang saat ini.' +
      '</div>';
    return;
  }

  container.innerHTML = activeList.map(r => {
    const slaTurn = calculateSlaStatus(r);
    const slaAnt = calculateSlaAntrianStatus(r);
    const slaBng = calculateSlaBongkarStatus(r);
    const effStatus = getEffectiveUnloadingStatus(r);
    const secGateInName = (r.securityMasuk && !String(r.securityMasuk).includes('${'))
      ? String(r.securityMasuk).trim()
      : '-';

    return (
      '<div class="group p-3 rounded-xl bg-white border-2 ' + slaTurn.cardBorder + ' hover:border-[#0077d8] hover:shadow-lg hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between gap-2 shadow-2xs cursor-pointer relative overflow-hidden active:scale-[0.98]">' +
        '<div class="flex items-center justify-between gap-1.5">' +
          '<div class="flex items-center gap-1.5 min-w-0">' +
            '<span class="bg-[#1d236e] text-white font-mono font-extrabold text-[10px] px-2 py-0.5 rounded-md shrink-0">#' + (r.noAntrian || '-') + '</span>' +
            '<span class="font-mono font-extrabold text-xs text-slate-800 truncate">' + (r.noPolisi || '-') + '</span>' +
          '</div>' +
          '<span class="font-mono font-extrabold text-xs px-2 py-0.5 rounded ' + slaTurn.badgeClass + '" data-live-timer="' + r.id + '">' +
            slaTurn.durationText +
          '</span>' +
        '</div>' +
        '<div class="text-[11px] text-slate-600 truncate font-bold text-[#0077d8]">' + getSupplierDisplayWithSequence(r) + '</div>' +
        '<div class="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-slate-200/80 text-[10px]">' +
          '<div class="bg-white px-2 py-1 rounded border border-slate-200/80">' +
            '<span class="text-slate-400 block">SLA Antrian</span>' +
            '<strong class="font-mono text-slate-800"' + (slaAnt.isRunning ? ' data-live-antrian-timer="' + r.id + '"' : '') + '>' + slaAnt.durationText + '</strong>' +
          '</div>' +
          '<div class="bg-white px-2 py-1 rounded border border-slate-200/80">' +
            '<span class="text-slate-400 block">SLA Bongkar</span>' +
            '<strong class="font-mono text-slate-800"' + (slaBng.isRunning ? ' data-live-bongkar-timer="' + r.id + '"' : '') + '>' + slaBng.durationText + '</strong>' +
          '</div>' +
        '</div>' +
        '<div class="flex items-center justify-between gap-2 text-[10px] text-slate-600 pt-1">' +
          '<span class="truncate"><i class="fa-solid fa-dolly text-amber-600 mr-1"></i>' + effStatus + '</span>' +
          '<div class="flex items-center gap-1.5 shrink-0">' +
            '<i class="fa-solid fa-shield-halved text-sky-600 w-3.5 text-center text-[10px]"></i>' +
            '<span>Gate-In: <strong class="text-slate-800">' + secGateInName + '</strong></span>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }).join('');
}

// ============================================================================
// 5. ANALITIK RATA-RATA DURASI & GRAFIK INTERAKTIF (SUMBU X DINAMIS TANPA GRID)
// ============================================================================
function renderAverageDurationsInAnalytics(records, precomputed = null) {
  const validList = (records || []).filter(r => r && r.status !== 'Tolak');

  let sumAntrian = 0, countAntrian = 0;
  let sumBongkar = 0, countBongkar = 0;
  let sumTurnaround = 0, countTurnaround = 0;
  let sumFeedback = 0, countFeedback = 0;

  validList.forEach(r => {
    const slaAnt = (precomputed && precomputed.has(r)) ? precomputed.get(r).slaAnt : calculateSlaAntrianStatus(r);
    if (slaAnt && slaAnt.seconds > 0) {
      sumAntrian += slaAnt.seconds;
      countAntrian++;
    }

    const slaBng = (precomputed && precomputed.has(r)) ? precomputed.get(r).slaBng : calculateSlaBongkarStatus(r);
    if (slaBng && slaBng.code !== 'WAITING_START' && slaBng.seconds > 0) {
      sumBongkar += slaBng.seconds;
      countBongkar++;
    }

    const slaTurn = (precomputed && precomputed.has(r)) ? precomputed.get(r).slaTurn : calculateSlaStatus(r);
    if (slaTurn && slaTurn.seconds > 0) {
      sumTurnaround += slaTurn.seconds;
      countTurnaround++;
    }

    const slaFu = (precomputed && precomputed.has(r)) ? precomputed.get(r).slaFu : calculateSlaFuSellerStatus(r);
    if (slaFu && slaFu.hasFu) {
      sumFeedback += slaFu.seconds;
      countFeedback++;
    }
  });

  const avgAntrianSec = countAntrian > 0 ? Math.round(sumAntrian / countAntrian) : 0;
  const avgBongkarSec = countBongkar > 0 ? Math.round(sumBongkar / countBongkar) : 0;
  const avgTurnaroundSec = countTurnaround > 0 ? Math.round(sumTurnaround / countTurnaround) : 0;
  const avgFeedbackSec = countFeedback > 0 ? Math.round(sumFeedback / countFeedback) : 0;

  const elAntTxt = getEl('avgDurationAntrianText');
  const elAntSub = getEl('avgDurationAntrianSub');
  if (elAntTxt) elAntTxt.textContent = countAntrian > 0 ? formatDurationHMS(avgAntrianSec) : '00:00:00';
  if (elAntSub) {
    elAntSub.textContent = countAntrian > 0
      ? 'Dari ' + countAntrian + ' armada (' + (avgAntrianSec > SLA_ANTRIAN_LIMIT_SECONDS ? 'Late >2J' : 'Ontime ≤2J') + ')'
      : 'Gate-In → Start Bongkar';
  }

  const elBngTxt = getEl('avgDurationBongkarText');
  const elBngSub = getEl('avgDurationBongkarSub');
  if (elBngTxt) elBngTxt.textContent = countBongkar > 0 ? formatDurationHMS(avgBongkarSec) : '00:00:00';
  if (elBngSub) {
    elBngSub.textContent = countBongkar > 0
      ? 'Dari ' + countBongkar + ' armada (' + (avgBongkarSec > SLA_BONGKAR_LIMIT_SECONDS ? 'Delay >4J' : 'Ontime ≤4J') + ')'
      : 'Start → Finish Bongkar';
  }

  const elTurnTxt = getEl('avgDurationTurnaroundText');
  const elTurnSub = getEl('avgDurationTurnaroundSub');
  if (elTurnTxt) elTurnTxt.textContent = countTurnaround > 0 ? formatDurationHMS(avgTurnaroundSec) : '00:00:00';
  if (elTurnSub) {
    elTurnSub.textContent = countTurnaround > 0
      ? 'Dari ' + countTurnaround + ' armada (Target ≤16J)'
      : 'Gate-In → Gate-Out';
  }

  const elFuTxt = getEl('avgDurationFeedbackText');
  const elFuSub = getEl('avgDurationFeedbackSub');
  if (elFuTxt) elFuTxt.textContent = countFeedback > 0 ? formatDurationHMS(avgFeedbackSec) : '-';
  if (elFuSub) {
    elFuSub.textContent = countFeedback > 0
      ? 'Dari ' + countFeedback + ' aktivitas FU'
      : 'Tidak ada kendala FU';
  }
}

function renderInteractiveCharts(records) {
  if (typeof Chart === 'undefined') return;

  // Hitung keempat SLA sekali per record, lalu dipakai bersama oleh pass
  // rata-rata durasi & pass pie chart (sebelumnya masing-masing menghitung ulang)
  const slaByRecord = new Map();
  const recordList = Array.isArray(records) ? records : [];
  for (let i = 0; i < recordList.length; i++) {
    const rec = recordList[i];
    if (!rec || rec.status === 'Tolak') continue;
    slaByRecord.set(rec, {
      slaTurn: calculateSlaStatus(rec),
      slaAnt: calculateSlaAntrianStatus(rec),
      slaBng: calculateSlaBongkarStatus(rec),
      slaFu: calculateSlaFuSellerStatus(rec)
    });
  }

  renderAverageDurationsInAnalytics(recordList, slaByRecord);

  const pieCanvas = getEl('slaCompositionChart');
  const barCanvas = getEl('inboundAnalyticsChart');
  if (!pieCanvas || !barCanvas) return;

  let ontimeTurnaround = 0;
  let warningTurnaround = 0;
  let overTurnaround = 0;
  let lateAntrian = 0;
  let delayBongkar = 0;
  let waitingFu = 0;
  let rejected = 0;

  recordList.forEach(r => {
    if (r.status === 'Tolak') {
      rejected++;
      return;
    }
    const pre = slaByRecord.get(r);
    const slaA = pre.slaTurn;
    const slaAnt = pre.slaAnt;
    const slaBng = pre.slaBng;
    const slaFu = pre.slaFu;

    if (slaA.code === 'OVER') overTurnaround++;
    else if (slaA.code === 'WARNING') warningTurnaround++;
    else ontimeTurnaround++;

    if (slaAnt.code === 'LATE') lateAntrian++;
    if (slaBng.code === 'DELAY') delayBongkar++;
    if (slaFu.code === 'WAITING_FEEDBACK') waitingFu++;
  });

  const validTotal = ontimeTurnaround + warningTurnaround + overTurnaround;
  const ontimePct = validTotal > 0 ? Math.round(((ontimeTurnaround + warningTurnaround) / validTotal) * 100) : 100;

  const pctBadge = getEl('slaPercentageBadge');
  if (pctBadge) {
    pctBadge.textContent = ontimePct + '% Ontime';
    pctBadge.className = ontimePct >= 85
      ? 'text-xs font-extrabold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800'
      : 'text-xs font-extrabold px-2.5 py-1 rounded-full bg-rose-100 text-rose-800';
  }
  const mobPctBadge = getEl('mobTabBadge_pie');
  if (mobPctBadge) mobPctBadge.textContent = ontimePct + '%';

  const sliceDefs = [
    { key: 'ONTIME_TURNAROUND', label: 'Turnaround Ontime', val: ontimeTurnaround, color: '#10b981' },
    { key: 'WARN_TURNAROUND',   label: 'Warning Turnaround', val: warningTurnaround, color: '#f59e0b' },
    { key: 'OVER_TURNAROUND',   label: 'Over Turnaround (>16J)', val: overTurnaround, color: '#e11d48' },
    { key: 'LATE_ANTRIAN',      label: 'Late Antrian (>2J)', val: lateAntrian, color: '#f43f5e' },
    { key: 'DELAY_BONGKAR',     label: 'Delay Bongkar (>4J)', val: delayBongkar, color: '#d97706' },
    { key: 'WAITING_FU',        label: 'Waiting Feedback', val: waitingFu, color: '#ea580c' },
    { key: 'REJECTED',          label: 'Ditolak', val: rejected, color: '#64748b' }
  ];

  const totalSliceSum = sliceDefs.reduce((acc, s) => acc + s.val, 0);

  const legendContainer = getEl('interactivePieLegend');
  if (legendContainer) {
    legendContainer.innerHTML = sliceDefs.map((s, idx) => {
      const pct = totalSliceSum > 0 ? Math.round((s.val / totalSliceSum) * 100) : 0;
      const isSelected = activePieSliceFilter === s.key;
      // Item ke-7 (terakhir: Ditolak) span 2 kolom agar grid simetris, presisi & rata kanan-kiri
      const isLastOdd = (idx === sliceDefs.length - 1) && (sliceDefs.length % 2 !== 0);
      const spanClass = isLastOdd ? 'sm:col-span-2' : '';
      return (
        '<button type="button" onclick="toggleInteractivePieSlice(\'' + s.key + '\', \'' + s.label + '\')" ' +
          'class="w-full px-2.5 py-1.5 rounded-xl text-[10.5px] font-bold border transition duration-150 flex items-center justify-between gap-2 cursor-pointer shadow-2xs hover:shadow-xs active:scale-[0.99] ' +
          spanClass + ' ' +
          (isSelected
            ? 'bg-[#1d236e] text-white border-[#1d236e] shadow-xs ring-2 ring-indigo-300'
            : 'bg-slate-50/80 hover:bg-slate-100/90 text-slate-700 border-slate-200/90') + '">' +
          '<span class="flex items-center gap-1.5 min-w-0 truncate">' +
            '<span class="w-2.5 h-2.5 rounded-full shrink-0 shadow-2xs" style="background:' + s.color + '"></span>' +
            '<span class="truncate font-medium">' + s.label + '</span>' +
          '</span>' +
          '<span class="shrink-0 font-mono text-[10px] pl-1 font-extrabold ' + (isSelected ? 'text-indigo-100' : 'text-slate-800') + '">' +
            s.val + ' <span class="font-normal opacity-75">(' + pct + '%)</span>' +
          '</span>' +
        '</button>'
      );
    }).join('');
  }

  const pieLabels = sliceDefs.map(s => s.label);
  const pieValues = totalSliceSum > 0 ? sliceDefs.map(s => s.val) : [1];
  const pieColors = totalSliceSum > 0 ? sliceDefs.map(s => s.color) : ['#e2e8f0'];

  // Update instance yang sudah ada (tidak destroy/recreate) => jauh lebih murah
  // daripada membuat ulang Chart.js pada setiap refresh. Data & callback tetap sinkron.
  if (slaCompositionChartInstance && slaCompositionChartInstance.canvas === pieCanvas) {
    slaCompositionChartInstance.$sliceDefs = sliceDefs;
    slaCompositionChartInstance.$totalSliceSum = totalSliceSum;
    slaCompositionChartInstance.data.labels = pieLabels;
    slaCompositionChartInstance.data.datasets[0].data = pieValues;
    slaCompositionChartInstance.data.datasets[0].backgroundColor = pieColors;
    slaCompositionChartInstance.update();
  } else {
    if (slaCompositionChartInstance) {
      slaCompositionChartInstance.destroy();
    }

    slaCompositionChartInstance = new Chart(pieCanvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: pieLabels,
        datasets: [{
          data: pieValues,
          backgroundColor: pieColors,
          borderWidth: 2,
          borderColor: '#ffffff',
          hoverOffset: 10
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        onClick: (evt, elements) => {
          const inst = slaCompositionChartInstance;
          const sum = inst ? inst.$totalSliceSum : 0;
          const defs = inst ? inst.$sliceDefs : [];
          if (elements && elements.length > 0 && sum > 0) {
            const idx = elements[0].index;
            const targetSlice = defs[idx];
            if (targetSlice) {
              toggleInteractivePieSlice(targetSlice.key, targetSlice.label);
            }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (ctx) {
                const inst = slaCompositionChartInstance;
                const sum = inst ? inst.$totalSliceSum : 0;
                if (sum === 0) return ' Belum ada data';
                const val = ctx.raw || 0;
                const pct = Math.round((val / sum) * 100);
                return ' ' + ctx.label + ': ' + val + ' Armada (' + pct + '%) — Klik untuk filter';
              }
            }
          }
        }
      }
    });
    slaCompositionChartInstance.$sliceDefs = sliceDefs;
    slaCompositionChartInstance.$totalSliceSum = totalSliceSum;
  }

  // 2. BAR CHART ANALITIK TRAFIK & ARMADA INBOUND (INTERAKTIF & BISA DIKLIK UNTUK FILTER)
  let barLabels = [];
  let barData = [];
  let barItems = [];
  let barColorBase = '#0077d8';

  if (currentChartDimension === 'HOUR') {
    barColorBase = '#0077d8';
    const hourCounts = new Array(24).fill(0);
    let minHour = null;
    let maxHour = null;

    recordList.forEach(r => {
      const dt = parseTimestamp(r.waktuMasuk);
      if (dt) {
        const h = dt.getHours();
        hourCounts[h]++;
        if (minHour === null || h < minHour) minHour = h;
        if (maxHour === null || h > maxHour) maxHour = h;
      }
    });

    let startH = 7;
    let endH = 17;

    if (minHour !== null && maxHour !== null) {
      startH = Math.max(0, minHour - 1);
      endH = Math.min(23, maxHour + 1);
      if (endH - startH < 4) {
        startH = Math.max(0, minHour - 1);
        endH = Math.min(23, startH + 4);
      }
    } else {
      const nowH = new Date().getHours();
      startH = Math.max(0, nowH - 2);
      endH = Math.min(23, startH + 5);
    }

    for (let h = startH; h <= endH; h++) {
      const lbl = String(h).padStart(2, '0') + ':00';
      barLabels.push(lbl);
      barData.push(hourCounts[h]);
      barItems.push({ value: h, label: lbl });
    }
  } else if (currentChartDimension === 'VEHICLE') {
    barColorBase = '#1d236e';
    const typeCounts = {};
    recordList.forEach(r => {
      const t = (r.tipeKendaraan || 'LAINNYA').toUpperCase();
      typeCounts[t] = (typeCounts[t] || 0) + 1;
    });
    const sorted = Object.entries(typeCounts).sort((a, b) => b[1] - a[1]);
    sorted.forEach(i => {
      barLabels.push(i[0]);
      barData.push(i[1]);
      barItems.push({ value: i[0], label: i[0] });
    });
  } else {
    barColorBase = '#0d9488';
    const suppCounts = {};
    recordList.forEach(r => {
      const s = (r.namaSupplier || 'TANPA NAMA').toUpperCase();
      suppCounts[s] = (suppCounts[s] || 0) + 1;
    });
    const sorted = Object.entries(suppCounts).sort((a, b) => b[1] - a[1]).slice(0, 8);
    sorted.forEach(i => {
      const disp = i[0].length > 18 ? i[0].substring(0, 18) + '...' : i[0];
      barLabels.push(disp);
      barData.push(i[1]);
      barItems.push({ value: i[0], label: i[0] });
    });
  }

  if (barLabels.length === 0) {
    barLabels = ['Belum Ada Data'];
    barData = [0];
    barItems = [{ value: null, label: 'Belum Ada Data' }];
  }

  let barColors = barColorBase;
  let barBorders = 'transparent';
  const isBarFiltered = Boolean(activeBarChartFilter && activeBarChartFilter.dimension === currentChartDimension);
  if (isBarFiltered) {
    barColors = barItems.map(item => {
      const isMatch = String(item.value).toUpperCase() === String(activeBarChartFilter.value).toUpperCase();
      return isMatch ? barColorBase : 'rgba(148, 163, 184, 0.35)';
    });
    barBorders = barItems.map(item => {
      const isMatch = String(item.value).toUpperCase() === String(activeBarChartFilter.value).toUpperCase();
      return isMatch ? '#0f172a' : 'transparent';
    });
  }

  const maxVal = Math.max(...barData, 1);
  const suggestedMaxY = maxVal <= 4 ? maxVal + 1 : Math.ceil(maxVal * 1.22);

  const barValueLabelPlugin = {
    id: 'barValueLabelPlugin',
    afterDatasetsDraw(chart) {
      const { ctx } = chart;
      ctx.save();
      ctx.font = '800 11px Inter, sans-serif';
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';

      const meta = chart.getDatasetMeta(0);
      meta.data.forEach((bar, index) => {
        const val = chart.data.datasets[0].data[index];
        if (val !== undefined && val !== null) {
          const yPos = Math.max(bar.y - 5, 14);
          ctx.fillText(String(val), bar.x, yPos);
        }
      });
      ctx.restore();
    }
  };

  // Update instance yang sudah ada (tidak destroy/recreate), termasuk opsi sumbu dinamis
  if (inboundAnalyticsChartInstance && inboundAnalyticsChartInstance.canvas === barCanvas) {
    const inst = inboundAnalyticsChartInstance;
    inst.$barItems = barItems;
    inst.data.labels = barLabels;
    inst.data.datasets[0].data = barData;
    inst.data.datasets[0].backgroundColor = barColors;
    inst.data.datasets[0].borderColor = barBorders;
    inst.data.datasets[0].borderWidth = isBarFiltered ? 2 : 0;
    inst.options.scales.y.suggestedMax = suggestedMaxY;
    inst.options.scales.y.ticks.stepSize = maxVal <= 5 ? 1 : undefined;
    inst.update();
  } else {
    if (inboundAnalyticsChartInstance) {
      inboundAnalyticsChartInstance.destroy();
    }

    inboundAnalyticsChartInstance = new Chart(barCanvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: barLabels,
        datasets: [{
          label: 'Jumlah Armada',
          data: barData,
          backgroundColor: barColors,
          borderColor: barBorders,
          borderWidth: isBarFiltered ? 2 : 0,
          borderRadius: 6,
          maxBarThickness: 40
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: {
          padding: { top: 24, right: 10, left: 4, bottom: 4 }
        },
        onClick: (evt, elements) => {
          handleBarChartClick(elements);
        },
        onHover: (event, chartElement) => {
          if (event && event.native && event.native.target) {
            event.native.target.style.cursor = (chartElement && chartElement.length) ? 'pointer' : 'default';
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (ctx) {
                const val = ctx.raw || 0;
                return ' ' + ctx.label + ': ' + val + ' Armada — Klik untuk memfilter';
              }
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            suggestedMax: suggestedMaxY,
            ticks: {
              stepSize: maxVal <= 5 ? 1 : undefined,
              precision: 0,
              font: { size: 10, weight: '600' },
              color: '#64748b'
            },
            grid: { display: false },
            border: { display: true, color: '#e2e8f0' }
          },
          x: {
            ticks: {
              font: { size: 10, weight: '700' },
              color: '#475569',
              maxRotation: 35,
              minRotation: 0
            },
            grid: { display: false },
            border: { display: true, color: '#e2e8f0' }
          }
        }
      },
      plugins: [barValueLabelPlugin]
    });
    inboundAnalyticsChartInstance.$barItems = barItems;
  }
}

// ============================================================================
// 6. TABEL MONITORING PROPORTIONAL SESUAI GAMBAR 2 + NAMA SECURITY GATE-IN/OUT
// ============================================================================
function showSlaDetailToast(recordId, type) {
  const r = typeof findRecordByIdRobust === 'function' ? findRecordByIdRobust(recordId) : null;
  if (!r) return;
  const noAnt = r.noAntrian || '-';
  const nopol = r.noPolisi || '-';

  if (type === 'ANTRIAN') {
    const sla = calculateSlaAntrianStatus(r);
    const isOk = sla.code !== 'LATE';
    const text = `SLA Antrian #${noAnt} (${nopol}): Masuk [${r.waktuMasuk || '-'}] → Start [${r.waktuStartUnloading || 'Belum Mulai'}], Durasi: ${sla.durationText} (Target: ≤2 Jam) • Status: ${sla.label}`;
    if (typeof showCustomToast === 'function') showCustomToast(text, isOk);
  } else if (type === 'BONGKAR') {
    const sla = calculateSlaBongkarStatus(r);
    const isOk = sla.code !== 'DELAY';
    const text = `SLA Bongkar #${noAnt} (${nopol}): Start [${r.waktuStartUnloading || '-'}] → Finish [${r.waktuFinishUnloading || 'Belum Selesai'}], Durasi: ${sla.durationText} (Target: ≤4 Jam) • Status: ${sla.label}`;
    if (typeof showCustomToast === 'function') showCustomToast(text, isOk);
  } else if (type === 'TURNAROUND') {
    const sla = calculateSlaStatus(r);
    const isOk = sla.code !== 'LATE';
    const text = `SLA Turnaround #${noAnt} (${nopol}): Masuk [${r.waktuMasuk || '-'}] → Keluar [${r.waktuKeluar || 'Masih di Gudang'}], Durasi: ${sla.durationText} (Target: ≤16 Jam) • Status: ${sla.label}`;
    if (typeof showCustomToast === 'function') showCustomToast(text, isOk);
  }
}
window.showSlaDetailToast = showSlaDetailToast;

// Helper pendeteksi status jadwal inbound ("Ada di Jadwal" vs "Tidak Ada di Jadwal")
function isRecordInSchedule(r) {
  if (!r || typeof r !== 'object') return false;

  const rId = String(r.id || '').trim();
  const rSchedId = String(r.scheduleId || '').trim();

  // Jika secara eksplisit ditandai di luar jadwal
  if (rSchedId === '__OUT_OF_SCHEDULE__' || rSchedId.startsWith('UNSCHED_') || rSchedId.toLowerCase() === 'tidak ada di jadwal') {
    return false;
  }

  const scheds = (typeof window !== 'undefined' && typeof window.getScheduleInboundRecords === 'function')
    ? window.getScheduleInboundRecords()
    : ((typeof window !== 'undefined' && Array.isArray(window.scheduleInboundRecords)) ? window.scheduleInboundRecords : []);

  if (Array.isArray(scheds) && scheds.length > 0) {
    // 1. Cek kepemilikan langsung inbRecordId pada jadwal aktif
    if (rId) {
      const matchByInb = scheds.find(s => s && s.status !== 'Reschedule' && String(s.inbRecordId || s.recordId || '').trim() === rId);
      if (matchByInb) return true;
    }

    // 2. Cek kesesuaian scheduleId yang tersimpan di record
    if (rSchedId) {
      const matchBySched = scheds.find(s => s && s.status !== 'Reschedule' && String(s.id || '').trim() === rSchedId);
      if (matchBySched) return true;
    }

    // 3. Cek kecocokan nomor antrian / nomor polisi pada jadwal yang belum diklaim armada lain
    const rDate = String(r.tanggal || (r.waktuMasuk ? r.waktuMasuk.split(' ')[0] : '')).trim();
    const rAntrian = String(r.noAntrian || '').replace(/[^0-9]/g, '');
    const rNopol = String(r.noPolisi || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

    if (rDate && (rAntrian || rNopol)) {
      const matchByPlate = scheds.find(s => {
        if (!s || s.status === 'Reschedule') return false;
        if (s.inbRecordId && String(s.inbRecordId).trim() !== rId) return false;
        if (String(s.tanggalKedatangan || '').trim() !== rDate) return false;

        const sAntrian = String(s.noAntrian || '').replace(/[^0-9]/g, '');
        const sNopol = String(s.noPolisi || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (rAntrian && sAntrian && rAntrian === sAntrian) return true;
        if (rNopol && sNopol && rNopol === sNopol) return true;
        return false;
      });
      if (matchByPlate) return true;
    }

    // 4. Cek kecocokan tanggal + Supplier / Brand pada jadwal yang belum diklaim armada lain
    if (rDate) {
      const normFn = (typeof normalizeCompareName === 'function')
        ? normalizeCompareName
        : (typeof window !== 'undefined' && typeof window.normalizeCompareName === 'function' ? window.normalizeCompareName : null);

      const rSuppRaw = String(r.namaSupplier || '').trim().toUpperCase();
      const rBrandRaw = String(r.namaBrand || '').trim().toUpperCase();
      const rSuppNorm = normFn ? normFn(rSuppRaw) : rSuppRaw.replace(/\b(PT|CV|UD|TB|TOKO|PD|CORP|LTD|TBK)\b/g, '').replace(/[^A-Z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
      const rBrandNorm = normFn ? normFn(rBrandRaw) : rBrandRaw.replace(/[^A-Z0-9]/g, ' ').replace(/\s+/g, ' ').trim();

      const matchBySupp = scheds.find(s => {
        if (!s || s.status === 'Reschedule') return false;
        if (s.inbRecordId && String(s.inbRecordId).trim() !== rId) return false;
        if (String(s.tanggalKedatangan || '').trim() !== rDate) return false;

        const sSuppRaw = String(s.namaPtSupplier || '').trim().toUpperCase();
        const sBrandRaw = String(s.namaBrand || '').trim().toUpperCase();
        const sSuppNorm = normFn ? normFn(sSuppRaw) : sSuppRaw.replace(/\b(PT|CV|UD|TB|TOKO|PD|CORP|LTD|TBK)\b/g, '').replace(/[^A-Z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
        const sBrandNorm = normFn ? normFn(sBrandRaw) : sBrandRaw.replace(/[^A-Z0-9]/g, ' ').replace(/\s+/g, ' ').trim();

        if (sSuppRaw && rSuppRaw && sSuppRaw === rSuppRaw) return true;
        if (sSuppNorm && rSuppNorm && (sSuppNorm === rSuppNorm || sSuppNorm.includes(rSuppNorm) || rSuppNorm.includes(sSuppNorm))) return true;
        if (rBrandRaw && rBrandRaw !== '-' && sBrandRaw && sBrandRaw !== '-' && (sBrandRaw === rBrandRaw || (sBrandNorm && rBrandNorm && sBrandNorm === rBrandNorm))) return true;

        return false;
      });
      if (matchBySupp) return true;
    }

    return false;
  }

  // Fallback awal jika data jadwal DB 9 belum selesai dimuat
  if (rSchedId && rSchedId !== '__OUT_OF_SCHEDULE__' && !rSchedId.startsWith('UNSCHED_') && rSchedId.startsWith('SCH-')) {
    return true;
  }

  return false;
}
if (typeof window !== 'undefined') {
  window.isRecordInSchedule = isRecordInSchedule;
}

function renderMonitoringMobileCards(filtered, perm) {
  const mobWrap = getEl('monitoringMobileCards');
  if (!mobWrap) return;

  if (!Array.isArray(filtered) || filtered.length === 0) {
    mobWrap.innerHTML =
      '<div class="bg-white border border-[#d0e2f5] rounded-xl p-5 text-center text-xs text-slate-400">' +
        '<i class="fa-solid fa-inbox text-xl mb-1 block text-slate-300"></i>' +
        'Tidak ada data antrian armada sesuai filter.' +
      '</div>';
    return;
  }

  const esc = (v) => String(v == null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const showSlaAnt = perm && perm.canViewMonitorSlaAntrian !== false;
  const showSlaBng = perm && perm.canViewMonitorSlaBongkar !== false;
  const showSlaArm = perm && perm.canViewMonitorSlaArmada !== false;

  mobWrap.innerHTML = filtered.map(r => {
    const slaArmada = calculateSlaStatus(r);
    const slaAntrian = calculateSlaAntrianStatus(r);
    const slaBongkar = calculateSlaBongkarStatus(r);
    const effUnl = getEffectiveUnloadingStatus(r);
    const suppWithSeq = getSupplierDisplayWithSequence(r);
    const safeId = String(r.id || '').replace(/'/g, "\\'");
    const hasPdf = typeof hasRecordPdfSjDo === 'function' ? hasRecordPdfSjDo(r) : Boolean(r.pdfSjDoData || r.hasPdfSjDo || r.waktuUploadPdfSj);

    let gateBadge = '<span class="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#e0f2fe] text-[#0077d8]">Masuk</span>';
    if (r.status === 'Keluar') {
      gateBadge = '<span class="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">Keluar</span>';
    } else if (r.status === 'Tolak') {
      gateBadge = '<span class="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700">Tolak</span>';
    }

    let slaLabel = 'ONTIME';
    let slaCls = 'bg-emerald-50 text-emerald-700';
    if (r.status === 'Tolak') {
      slaLabel = 'DITOLAK';
      slaCls = 'bg-rose-50 text-rose-700';
    } else if (showSlaArm && slaArmada.code === 'OVER') {
      slaLabel = 'OVER SLA';
      slaCls = 'bg-rose-50 text-rose-700';
    } else if (showSlaAnt && slaAntrian.code === 'LATE') {
      slaLabel = 'LATE ANTRI';
      slaCls = 'bg-rose-50 text-rose-700';
    } else if (showSlaBng && slaBongkar.code === 'DELAY') {
      slaLabel = 'DELAY BNG';
      slaCls = 'bg-amber-50 text-amber-800';
    } else if (r.status === 'Masuk') {
      slaLabel = 'AKTIF';
      slaCls = 'bg-sky-50 text-[#0077d8]';
    }

    return (
      '<div onclick="openPhotoModal(\'' + safeId + '\')" class="bg-white border border-[#d0e2f5] rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 active:scale-[0.99] transition cursor-pointer shadow-2xs">' +
        '<div class="min-w-0 flex-1">' +
          '<div class="flex items-center gap-1.5 flex-wrap">' +
            '<span class="px-1.5 py-0.5 rounded bg-[#1d236e] text-white font-mono text-[10.5px] font-extrabold">#' + esc(r.noAntrian || '-') + '</span>' +
            '<span class="font-mono font-extrabold text-[13px] text-[#0b1c30]">' + esc(r.noPolisi || '-') + '</span>' +
            gateBadge +
          '</div>' +
          '<div class="text-[11.5px] font-bold text-[#0077d8] truncate mt-0.5 uppercase">' + esc(suppWithSeq) + '</div>' +
          '<div class="text-[10.5px] text-[#64748b] truncate">' + esc(effUnl) + (r.namaBrand && r.namaBrand !== '-' ? (' &bull; ' + esc(r.namaBrand)) : '') + '</div>' +
        '</div>' +
        '<div class="text-right shrink-0 flex flex-col items-end gap-1">' +
          '<div class="font-mono text-[11.5px] font-extrabold text-[#1d236e]"' + (r.status === 'Masuk' ? ' data-live-timer="' + esc(r.id) + '"' : '') + '>' + esc(slaArmada.durationText || '-') + '</div>' +
          '<div class="flex items-center gap-1">' +
            '<span class="px-2 py-0.5 rounded-full text-[9.5px] font-extrabold ' + slaCls + '">' + slaLabel + '</span>' +
            (hasPdf ? '<button type="button" onclick="event.stopPropagation(); downloadRecordPdfSjDo(\'' + safeId + '\')" title="Unduh PDF SJ/PO/DO" class="w-6 h-6 rounded-md bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center text-[10px]"><i class="fa-solid fa-file-pdf"></i></button>' : '') +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }).join('');
}

function renderMonitoringTable(shouldRefreshCharts = false, preFilteredRecords = null) {
  const tbody = getEl('monitoringTableBody');
  if (!tbody) return;

  const filtered = Array.isArray(preFilteredRecords) ? preFilteredRecords : getFilteredRecordsForTable();
  const countBadge = getEl('monitorTableCountBadge');
  if (countBadge) countBadge.textContent = filtered.length + ' Armada Ditampilkan';

  if (shouldRefreshCharts) {
    renderInteractiveCharts(filtered);
  }

  const perm = currentUser ? getRolePermission(currentUser.role) : {};
  renderMonitoringMobileCards(filtered, perm);
  const showSlaAntrian = perm.canViewMonitorSlaAntrian !== false;
  const showSlaBongkar = perm.canViewMonitorSlaBongkar !== false;
  const showSlaFuSeller = perm.canViewMonitorSlaFuSeller !== false;
  const showSlaArmada = perm.canViewMonitorSlaArmada !== false;
  const showSlaMulti = showSlaAntrian || showSlaBongkar || showSlaArmada;

  if (filtered.length === 0) {
    tbody.innerHTML =
      '<tr>' +
        '<td colspan="8" class="text-center py-12 text-slate-400 text-xs">' +
          '<i class="fa-solid fa-inbox text-2xl mb-1.5 block text-slate-300"></i>' +
          'Tidak ada data antrian armada yang sesuai dengan filter pencarian.' +
        '</td>' +
      '</tr>';
    return;
  }

  const canInputReason = canCurrentUserInputSlaReason();
  const canTriggerFu = canCurrentUserTriggerFuSeller();
  const canCompleteFu = canCurrentUserCompleteFuSeller();

  tbody.innerHTML = filtered.map(r => {
    const slaArmada = calculateSlaStatus(r);
    const slaAntrian = calculateSlaAntrianStatus(r);
    const slaBongkar = calculateSlaBongkarStatus(r);
    const slaFu = calculateSlaFuSellerStatus(r);

    const effUnl = getEffectiveUnloadingStatus(r);
    const isFinishQc = isRecordFinishUnloadingComplete(r);
    const isFuReady = Boolean(r.waktuStartUnloading || r.hasFotoStart || r.waktuFuSeller || isFinishQc);
    const fuSubs = (typeof normalizeFuSubmissions === 'function') ? normalizeFuSubmissions(r.fuSellerCase, r) : (Array.isArray(r.fuSellerCase?.submissions) ? r.fuSellerCase.submissions : []);
    const hasFuSubmission = Boolean(r.waktuFuSeller || fuSubs.length > 0);
    const hasSj = typeof hasRecordFotoSjDo === 'function' ? hasRecordFotoSjDo(r) : Boolean(r.fotoDokumenUnloading || r.hasFotoDokumen || r.waktuUploadSj);
    const hasPdf = typeof hasRecordPdfSjDo === 'function' ? hasRecordPdfSjDo(r) : Boolean(r.pdfSjDoData || r.hasPdfSjDo || r.waktuUploadPdfSj);
    const suppWithSeq = getSupplierDisplayWithSequence(r);
    const safeId = String(r.id || '').replace(/'/g, "\\'");
    const isSched = isRecordInSchedule(r);

    let gatePill =
      '<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-300 font-extrabold text-[10px] uppercase tracking-wide shadow-2xs">' +
        '<i class="fa-solid fa-truck-fast text-sky-600"></i> MASUK (AKTIF)' +
      '</span>';
    if (r.status === 'Keluar') {
      gatePill =
        '<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-300 font-extrabold text-[10px] uppercase tracking-wide shadow-2xs">' +
          '<i class="fa-solid fa-circle-check text-emerald-600"></i> KELUAR (SELESAI)' +
        '</span>';
    } else if (r.status === 'Tolak') {
      gatePill =
        '<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-300 font-extrabold text-[10px] uppercase tracking-wide shadow-2xs">' +
          '<i class="fa-solid fa-ban text-rose-600"></i> DITOLAK' +
        '</span>';
    }

    let bongkarBox =
      '<div class="px-3 py-2 rounded-xl bg-slate-50 text-slate-600 border border-slate-200 font-bold text-[11px] flex items-center gap-2">' +
        '<i class="fa-solid fa-hourglass-start text-slate-400"></i>' +
        '<span>Menunggu Bongkar</span>' +
      '</div>';
    if (r.status === 'Tolak') {
      bongkarBox =
        '<div class="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 font-bold text-[10px]">' +
          'Ditolak: ' + (r.catatan || '-') +
        '</div>';
    } else if (isFinishQc && hasSj && hasPdf) {
      bongkarBox =
        '<div class="space-y-1.5">' +
          '<div class="px-3 py-2 rounded-xl bg-teal-50/70 text-teal-800 border border-teal-300 font-extrabold text-[11px] flex items-center gap-2 leading-tight">' +
            '<i class="fa-solid fa-file-circle-check text-teal-600 text-sm shrink-0"></i>' +
            '<div>Done SJ/PO/DO<br><span class="text-[10px] font-bold text-teal-700">(QC + Foto &amp; PDF SJ/DO)</span></div>' +
          '</div>' +
          '<button type="button" onclick="downloadRecordPdfSjDo(\'' + safeId + '\')" ' +
            'class="w-full py-1 px-2.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 font-extrabold text-[10px] transition flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer" title="Export / Unduh File PDF SJ/PO/DO">' +
            '<i class="fa-solid fa-file-pdf"></i> Export PDF SJ/PO/DO' +
          '</button>' +
        '</div>';
    } else if (isFinishQc && hasSj && !hasPdf) {
      bongkarBox =
        '<div class="px-3 py-2 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-300 font-extrabold text-[11px] flex items-center gap-2 leading-tight">' +
          '<i class="fa-solid fa-box-open text-emerald-600 text-sm shrink-0"></i>' +
          '<div>Finish Unloading QC<br><span class="text-[10px] font-semibold text-amber-700">(Foto SJ ✓ &bull; Pending PDF SJ/DO)</span></div>' +
        '</div>';
    } else if (isFinishQc) {
      bongkarBox =
        '<div class="px-3 py-2 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-300 font-extrabold text-[11px] flex items-center gap-2 leading-tight">' +
          '<i class="fa-solid fa-box-open text-emerald-600 text-sm shrink-0"></i>' +
          '<div>Finish Unloading QC<br><span class="text-[10px] font-semibold text-amber-700">(Pending SJ/PO/DO)</span></div>' +
        '</div>';
    } else if (effUnl === 'Sedang Dibongkar') {
      bongkarBox =
        '<div class="px-3 py-2 rounded-xl bg-amber-50 text-amber-800 border border-amber-300 font-extrabold text-[11px] flex items-center gap-2 leading-tight">' +
          '<i class="fa-solid fa-people-carry-box text-amber-600 text-sm shrink-0"></i>' +
          '<span>Sedang Dibongkar</span>' +
        '</div>';
    }

    // =========================================================================
    // UNIFIED PERFORMA MULTI-SLA (SLA Antrian, SLA Bongkar, SLA Turnaround)
    // =========================================================================
    let slaMultiHtml = '<span class="text-slate-300">-</span>';
    if (r.status === 'Tolak') {
      slaMultiHtml =
        '<div class="p-2.5 rounded-2xl bg-rose-50/80 border border-rose-200 text-center min-w-[195px] max-w-[250px] shadow-2xs">' +
          '<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 font-extrabold text-[11px] uppercase">' +
            '<i class="fa-solid fa-ban text-rose-600"></i> Armada Ditolak' +
          '</span>' +
          (r.catatan ? '<div class="text-[10px] text-rose-700 mt-1.5 italic">' + r.catatan + '</div>' : '') +
        '</div>';
    } else {
      const needAntrianReason = slaAntrian.code === 'LATE';
      const needBongkarReason = slaBongkar.code === 'DELAY';
      const isAnyDelay = needAntrianReason || needBongkarReason || slaArmada.code === 'LATE';
      const isAnyRunning = slaAntrian.isRunning || slaBongkar.isRunning || r.status === 'Masuk';

      const overallBadge = isAnyDelay
        ? '<span class="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 font-extrabold text-[9px] inline-flex items-center gap-1 shadow-2xs">' +
            '<i class="fa-solid fa-triangle-exclamation text-rose-600 text-[8px]"></i> Ada Delay' +
          '</span>'
        : (isAnyRunning
            ? '<span class="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 font-extrabold text-[9px] inline-flex items-center gap-1 shadow-2xs">' +
                '<i class="fa-solid fa-spinner fa-spin text-blue-600 text-[8px]"></i> Berjalan' +
              '</span>'
            : '<span class="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-extrabold text-[9px] inline-flex items-center gap-1 shadow-2xs">' +
                '<i class="fa-solid fa-circle-check text-emerald-600 text-[8px]"></i> All On-Time' +
              '</span>'
          );

      const antrianCard =
        '<div class="p-1.5 rounded-xl bg-white border border-slate-200/80 shadow-2xs space-y-1 transition hover:border-indigo-300 hover:shadow-xs group cursor-pointer" onclick="showSlaDetailToast(\'' + safeId + '\', \'ANTRIAN\')" title="Klik untuk rincian SLA Antrian (Target: Maks 2 Jam)">' +
          '<div class="flex items-center justify-between gap-2">' +
            '<div class="flex items-center gap-1.5 min-w-0">' +
              '<span class="w-5 h-5 rounded-md bg-indigo-50 border border-indigo-150 flex items-center justify-center text-[10px] text-indigo-700 font-extrabold shrink-0">' +
                '<i class="fa-solid fa-clock"></i>' +
              '</span>' +
              '<span class="text-[11px] font-bold text-slate-800 uppercase tracking-tight whitespace-nowrap">Antrian</span>' +
            '</div>' +
            '<div class="flex flex-col items-end shrink-0 text-right">' +
              '<span class="inline-block text-[9px] font-extrabold px-1.5 py-0.5 rounded whitespace-nowrap leading-none ' + slaAntrian.badgeClass + '">' +
                slaAntrian.label +
              '</span>' +
              '<span class="font-mono font-extrabold text-[11px] text-slate-800 mt-1 whitespace-nowrap leading-none"' + (slaAntrian.isRunning ? ' data-live-antrian-timer="' + r.id + '"' : '') + '>' +
                slaAntrian.durationText +
              '</span>' +
            '</div>' +
          '</div>' +
          (r.alasanLateAntrian
            ? '<div class="p-1 rounded-md bg-rose-50 border border-rose-200 text-[9px] text-rose-900 leading-tight" onclick="event.stopPropagation()">' +
                '<strong>Alasan:</strong> ' + r.alasanLateAntrian +
                (canInputReason ? '<button type="button" onclick="openSlaReasonModal(\'' + safeId + '\', \'ANTRIAN\')" class="ml-1 text-blue-700 hover:underline font-bold">[Edit]</button>' : '') +
              '</div>'
            : (needAntrianReason && canInputReason
                ? '<div onclick="event.stopPropagation()"><button type="button" onclick="openSlaReasonModal(\'' + safeId + '\', \'ANTRIAN\')" ' +
                    'class="w-full py-0.5 px-1.5 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold text-[9px] transition flex items-center justify-center gap-1 shadow-2xs">' +
                    '<i class="fa-solid fa-comment-dots"></i> Isi Alasan Late' +
                  '</button></div>'
                : (needAntrianReason ? '<div class="text-[9px] text-rose-500 italic">Belum ada alasan</div>' : '')
              )
          ) +
        '</div>';

      const bongkarCard =
        '<div class="p-1.5 rounded-xl bg-white border border-slate-200/80 shadow-2xs space-y-1 transition hover:border-amber-300 hover:shadow-xs group cursor-pointer" onclick="showSlaDetailToast(\'' + safeId + '\', \'BONGKAR\')" title="Klik untuk rincian SLA Bongkar (Target: Maks 4 Jam)">' +
          '<div class="flex items-center justify-between gap-2">' +
            '<div class="flex items-center gap-1.5 min-w-0">' +
              '<span class="w-5 h-5 rounded-md bg-amber-50 border border-amber-150 flex items-center justify-center text-[10px] text-amber-700 font-extrabold shrink-0">' +
                '<i class="fa-solid fa-dolly"></i>' +
              '</span>' +
              '<span class="text-[11px] font-bold text-slate-800 uppercase tracking-tight whitespace-nowrap">Bongkar</span>' +
            '</div>' +
            '<div class="flex flex-col items-end shrink-0 text-right">' +
              '<span class="inline-block text-[9px] font-extrabold px-1.5 py-0.5 rounded whitespace-nowrap leading-none ' + slaBongkar.badgeClass + '">' +
                slaBongkar.label +
              '</span>' +
              '<span class="font-mono font-extrabold text-[11px] text-slate-800 mt-1 whitespace-nowrap leading-none"' + (slaBongkar.isRunning ? ' data-live-bongkar-timer="' + r.id + '"' : '') + '>' +
                slaBongkar.durationText +
              '</span>' +
            '</div>' +
          '</div>' +
          (r.alasanDelayBongkar
            ? '<div class="p-1 rounded-md bg-amber-50 border border-amber-200 text-[9px] text-amber-900 leading-tight" onclick="event.stopPropagation()">' +
                '<strong>Alasan:</strong> ' + r.alasanDelayBongkar +
                (canInputReason ? '<button type="button" onclick="openSlaReasonModal(\'' + safeId + '\', \'BONGKAR\')" class="ml-1 text-blue-700 hover:underline font-bold">[Edit]</button>' : '') +
              '</div>'
            : (needBongkarReason && canInputReason
                ? '<div onclick="event.stopPropagation()"><button type="button" onclick="openSlaReasonModal(\'' + safeId + '\', \'BONGKAR\')" ' +
                    'class="w-full py-0.5 px-1.5 rounded bg-amber-600 hover:bg-amber-700 text-white font-bold text-[9px] transition flex items-center justify-center gap-1 shadow-2xs">' +
                    '<i class="fa-solid fa-comment-medical"></i> Isi Alasan Delay' +
                  '</button></div>'
                : (needBongkarReason ? '<div class="text-[9px] text-amber-600 italic">Belum ada alasan</div>' : '')
              )
          ) +
        '</div>';

      const turnaroundCard =
        '<div class="p-1.5 rounded-xl bg-white border border-slate-200/80 shadow-2xs space-y-1 transition hover:border-emerald-300 hover:shadow-xs group cursor-pointer" onclick="showSlaDetailToast(\'' + safeId + '\', \'TURNAROUND\')" title="Klik untuk rincian SLA Turnaround (Target: Maks 16 Jam)">' +
          '<div class="flex items-center justify-between gap-2">' +
            '<div class="flex items-center gap-1.5 min-w-0">' +
              '<span class="w-5 h-5 rounded-md bg-emerald-50 border border-emerald-150 flex items-center justify-center text-[10px] text-emerald-700 font-extrabold shrink-0">' +
                '<i class="fa-solid fa-truck-fast"></i>' +
              '</span>' +
              '<span class="text-[11px] font-bold text-slate-800 uppercase tracking-tight whitespace-nowrap">Turnaround</span>' +
            '</div>' +
            '<div class="flex flex-col items-end shrink-0 text-right">' +
              '<span class="inline-block text-[9px] font-extrabold px-1.5 py-0.5 rounded whitespace-nowrap leading-none ' + slaArmada.badgeClass + '">' +
                slaArmada.label +
              '</span>' +
              '<span class="font-mono font-extrabold text-[11px] text-slate-800 mt-1 whitespace-nowrap leading-none"' + (r.status === 'Masuk' ? ' data-live-timer="' + r.id + '"' : '') + '>' +
                slaArmada.durationText +
              '</span>' +
            '</div>' +
          '</div>' +
        '</div>';

      slaMultiHtml =
        '<div class="p-2.5 rounded-2xl bg-slate-50/70 border border-slate-200/90 shadow-2xs space-y-1.5 min-w-[220px] max-w-[270px]">' +
          '<div class="flex items-center justify-between pb-1 border-b border-slate-200/70 text-[10px]">' +
            '<span class="font-extrabold text-slate-500 uppercase tracking-wider flex items-center gap-1">' +
              '<i class="fa-solid fa-stopwatch text-indigo-600"></i> Performa SLA' +
            '</span>' +
            overallBadge +
          '</div>' +
          (showSlaAntrian ? antrianCard : '') +
          (showSlaBongkar ? bongkarCard : '') +
          (showSlaArmada ? turnaroundCard : '') +
        '</div>';
    }

    let slaFuHtml = '<span class="text-slate-300">-</span>';
    if (r.status !== 'Tolak') {
      if (slaFu.code === 'WAITING_FEEDBACK') {
        const canOpenDiscussion = typeof canCurrentUserViewFeedbackInbound === 'function'
          ? canCurrentUserViewFeedbackInbound()
          : true;
        const openSubs = (fuSubs || []).filter(s => !s.isDone);
        const displaySubs = openSubs.length > 0 ? openSubs : (fuSubs || []);
        const firstTicket = displaySubs[0] || null;
        const firstTicketId = firstTicket
          ? String(firstTicket.ticketId || firstTicket.id || 'TKT-1').replace(/'/g, "\\'")
          : '';
        const ticketChipsHtml = displaySubs.length > 0
          ? displaySubs.map((s, idx) => {
              const tCode = s.ticketCode || ('#TKT-' + String(idx + 1).padStart(3, '0'));
              const tId = String(s.ticketId || s.id || ('TKT-' + (idx + 1))).replace(/'/g, "\\'");
              const escCode = String(tCode).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
              return canOpenDiscussion
                ? '<button type="button" onclick="openFeedbackInboundForRecord(\'' + safeId + '\', \'' + tId + '\')" ' +
                    'class="font-mono font-extrabold text-[10.5px] px-2 py-0.5 rounded-md bg-orange-600 hover:bg-[#1d236e] text-white transition cursor-pointer shadow-2xs" ' +
                    'title="Buka Ruang Diskusi untuk ' + escCode + '">' + escCode + '</button>'
                : '<span class="font-mono font-extrabold text-[10.5px] px-2 py-0.5 rounded-md bg-orange-100 text-orange-900 border border-orange-300">' + escCode + '</span>';
            }).join('')
          : '<span class="font-mono font-extrabold text-[10.5px] px-2 py-0.5 rounded-md bg-orange-100 text-orange-900 border border-orange-300">#TKT-001</span>';

        slaFuHtml =
          '<div class="space-y-1.5 min-w-[140px]">' +
            '<div class="flex items-center justify-between gap-1.5">' +
              '<span class="inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-md ' + slaFu.badgeClass + '">Follow Up</span>' +
              '<span class="font-mono font-extrabold text-[11px] text-orange-700" data-live-fuseller-timer="' + r.id + '">' +
                slaFu.durationText +
              '</span>' +
            '</div>' +
            '<div class="flex flex-wrap items-center gap-1">' + ticketChipsHtml + '</div>' +
            (canOpenDiscussion
              ? '<button type="button" onclick="openFeedbackInboundForRecord(\'' + safeId + '\', \'' + firstTicketId + '\')" ' +
                  'class="w-full py-1 px-2 rounded-lg bg-[#1d236e] hover:bg-[#0077d8] text-white font-extrabold text-[10px] transition flex items-center justify-center gap-1 shadow-2xs cursor-pointer">' +
                  '<i class="fa-solid fa-comments"></i> Buka Ruang Diskusi' +
                '</button>'
              : ''
            ) +
          '</div>';
      } else if (slaFu.code === 'DONE_FEEDBACK') {
        slaFuHtml =
          '<div class="space-y-1 min-w-[140px]">' +
            '<div class="font-mono font-extrabold text-xs text-emerald-700">' + slaFu.durationText + '</div>' +
            '<span class="inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-md ' + slaFu.badgeClass + '">' +
              '✓ Done Feedback' +
            '</span>' +
            '<div class="text-[9.5px] font-bold text-emerald-800 bg-emerald-50/90 border border-emerald-200 px-1.5 py-0.5 rounded">' +
              slaFu.doneTickets + '/' + slaFu.totalTickets + ' Ticket Done' +
            '</div>' +
            '<div class="p-1.5 rounded-lg bg-emerald-50/70 border border-emerald-200 text-[10px] text-slate-700 leading-snug">' +
              '<div><strong>FU:</strong> ' + (r.kolomFuSeller || '-') + ' (' + (r.catatanFuSeller || '-') + ')</div>' +
              (r.catatanDoneFeedback ? '<div><strong>Hasil:</strong> ' + r.catatanDoneFeedback + '</div>' : '') +
            '</div>' +
            '<button type="button" onclick="openFeedbackInboundForRecord(\'' + safeId + '\')" ' +
              'class="w-full py-1 px-2 rounded-lg bg-indigo-50 hover:bg-[#1d236e] text-[#1d236e] hover:text-white border border-indigo-200 font-extrabold text-[10px] transition flex items-center justify-center gap-1 shadow-2xs cursor-pointer">' +
              '<i class="fa-solid fa-comments"></i> Riwayat Chat' +
            '</button>' +
          '</div>';
      } else {
        slaFuHtml =
          '<div class="space-y-1">' +
            '<span class="text-[10px] text-slate-400 block">Tidak Ada Kendala</span>' +
            ((canTriggerFu && isFuReady)
              ? '<button type="button" onclick="openFuSellerModal(\'' + safeId + '\')" ' +
                  'class="py-1 px-2.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 font-bold text-[10px] transition inline-flex items-center gap-1">' +
                  '<i class="fa-solid fa-headset"></i> FU Seller/BD' +
                '</button>'
              : ''
            ) +
          '</div>';
      }
    }

    const cleanWa = String(r.noHpDriver || '').replace(/\D/g, '');
    const waLink = cleanWa ? ('https://wa.me/' + (cleanWa.startsWith('0') ? '62' + cleanWa.slice(1) : cleanWa)) : '';

    const splitDt = (dtStr) => {
      if (!dtStr) return null;
      const parts = String(dtStr).trim().split(' ');
      return { datePart: parts[0] || '', timePart: parts[1] || '' };
    };
    const dtIn = splitDt(r.waktuMasuk);
    const dtStart = splitDt(r.waktuStartUnloading);
    const dtFin = splitDt(r.waktuFinishUnloading);
    const dtOut = splitDt(r.waktuKeluar);

    return (
      '<tr class="hover:bg-indigo-50/25 transition align-top">' +
        '<td class="py-4 px-3.5 whitespace-nowrap">' +
          '<span class="inline-block bg-[#1d236e] text-white font-mono font-extrabold text-xs px-3 py-1 rounded-full shadow-2xs">#' + (r.noAntrian || '-') + '</span>' +
          '<div class="text-[11px] font-mono text-slate-500 mt-2 flex items-center gap-1">' +
            '<i class="fa-regular fa-calendar text-slate-400 text-[10px]"></i>' +
            '<span>' + (typeof formatIndonesianDateDisplay === 'function' ? formatIndonesianDateDisplay(r.tanggal) : (r.tanggal || '-')) + '</span>' +
          '</div>' +
          '<button type="button" onclick="openPhotoModal(\'' + safeId + '\')" ' +
            'class="mt-2 bg-indigo-50 hover:bg-[#1d236e] text-[#1d236e] hover:text-white border border-indigo-200 font-extrabold text-[10px] px-2 py-1 rounded-lg transition inline-flex items-center gap-1 shadow-2xs">' +
            '<i class="fa-solid fa-images"></i> Lihat Foto' +
          '</button>' +
        '</td>' +

        '<td class="py-4 px-3.5 whitespace-nowrap">' +
          '<div class="inline-block px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 font-mono font-extrabold text-xs sm:text-[13px] text-slate-800 tracking-wide shadow-2xs">' +
            (r.noPolisi || '-') +
          '</div>' +
          '<div class="mt-1.5">' +
            '<span class="inline-flex items-center gap-1.5 text-[10px] bg-indigo-50/80 text-indigo-700 border border-indigo-200/70 px-2.5 py-1 rounded-lg font-extrabold uppercase">' +
              '<i class="fa-solid fa-truck text-indigo-600 text-[10px]"></i>' +
              '<span>' + (r.tipeKendaraan || '-') + '</span>' +
            '</span>' +
          '</div>' +
        '</td>' +

        '<td class="py-4 px-3.5 min-w-[235px]">' +
          '<div class="font-extrabold text-xs sm:text-[13px] text-slate-800 uppercase leading-snug">' + suppWithSeq + '</div>' +
          '<div class="mt-1.5">' +
            '<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200/80 text-[11px] text-slate-700">' +
              '<i class="fa-solid fa-tag text-amber-500 text-[10px]"></i>' +
              '<span>Brand: <strong class="font-extrabold text-slate-900 uppercase">' + (r.namaBrand || '-') + '</strong></span>' +
            '</span>' +
          '</div>' +
          '<div class="grid grid-cols-3 divide-x divide-slate-200 mt-2 bg-white rounded-xl border border-slate-200 py-2 px-1 text-center shadow-2xs max-w-[240px]">' +
            '<div class="px-1.5">' +
              '<span class="text-[9px] font-bold text-slate-400 uppercase block">PCS</span>' +
              '<strong class="font-extrabold text-xs text-slate-800 mt-0.5 block">' + (r.totalPcs || '-') + '</strong>' +
            '</div>' +
            '<div class="px-1.5">' +
              '<span class="text-[9px] font-bold text-slate-400 uppercase block">KOLI</span>' +
              '<strong class="font-extrabold text-xs text-slate-800 mt-0.5 block">' + (r.totalKoli || '-') + '</strong>' +
            '</div>' +
            '<div class="px-1.5">' +
              '<span class="text-[9px] font-bold text-slate-400 uppercase block">PALET</span>' +
              '<strong class="font-extrabold text-xs text-slate-800 mt-0.5 block">' + (r.totalPalet || '-') + '</strong>' +
            '</div>' +
          '</div>' +
          '<div class="mt-2">' +
            (isSched
              ? '<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-blue-50 text-blue-800 border border-blue-300 shadow-2xs" title="Armada terdaftar dalam jadwal inbound">' +
                  '<i class="fa-solid fa-calendar-check text-blue-600 text-[9px]"></i>' +
                  '<span>Ada di Jadwal</span>' +
                '</span>'
              : '<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs" title="Armada tidak terdaftar dalam jadwal inbound (di luar jadwal)">' +
                  '<i class="fa-solid fa-triangle-exclamation text-amber-600 text-[9px]"></i>' +
                  '<span>Tidak Ada di Jadwal</span>' +
                '</span>'
            ) +
          '</div>' +
        '</td>' +

        '<td class="py-4 px-3.5 whitespace-nowrap">' +
          '<div class="font-extrabold text-xs sm:text-[13px] text-slate-800 flex items-center gap-1.5 uppercase">' +
            '<i class="fa-solid fa-id-card-clip text-slate-400 text-xs"></i>' +
            '<span>' + (r.namaDriver || '-') + '</span>' +
          '</div>' +
          (waLink
            ? '<a href="' + waLink + '" target="_blank" rel="noopener" ' +
                'class="inline-flex items-center gap-1.5 mt-2 px-3 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-mono font-extrabold text-[11px] transition shadow-2xs">' +
                '<i class="fa-brands fa-whatsapp text-emerald-600 text-xs"></i>' +
                '<span>' + r.noHpDriver + '</span>' +
              '</a>'
            : '<div class="text-[11px] font-mono text-slate-400 mt-1.5">' + (r.noHpDriver || '-') + '</div>'
          ) +
        '</td>' +

        '<td class="py-4 px-3.5 space-y-2 min-w-[195px]">' +
          '<div>' + gatePill + '</div>' +
          '<div>' + bongkarBox + '</div>' +
          '<div class="pt-1 space-y-1 text-[11px] text-slate-600">' +
            '<div class="flex items-center gap-1.5">' +
              '<i class="fa-solid fa-user-check text-indigo-600 w-3.5 text-center text-[10px]"></i>' +
              '<span>QC: <strong class="text-slate-800">' + (r.qcOfficer || '-') + '</strong></span>' +
            '</div>' +
            '<div class="flex items-center gap-1.5">' +
              '<i class="fa-solid fa-shield-halved text-sky-600 w-3.5 text-center text-[10px]"></i>' +
              '<span>Gate-In: <strong class="text-slate-800">' + (r.securityMasuk || '-') + '</strong></span>' +
            '</div>' +
            (r.securityKeluar
              ? '<div class="flex items-center gap-1.5">' +
                  '<i class="fa-solid fa-shield-cat text-emerald-600 w-3.5 text-center text-[10px]"></i>' +
                  '<span>Gate-Out: <strong class="text-slate-800">' + r.securityKeluar + '</strong></span>' +
                '</div>'
              : '<div class="flex items-center gap-1.5 text-slate-400">' +
                  '<i class="fa-solid fa-shield text-slate-300 w-3.5 text-center text-[10px]"></i>' +
                  '<span>Gate-Out: <em>Belum Keluar</em></span>' +
                '</div>'
            ) +
          '</div>' +
        '</td>' +

        '<td class="py-4 px-3.5 whitespace-nowrap">' +
          '<div class="p-2.5 rounded-2xl bg-slate-50/70 border border-slate-200/90 space-y-2 font-mono text-[11px] shadow-2xs min-w-[155px]">' +
            '<div class="flex items-center gap-2.5">' +
              '<span class="px-2 py-0.5 rounded-md bg-blue-100/90 text-blue-900 font-sans font-extrabold text-[10px] w-12 text-center shrink-0">IN</span>' +
              (dtIn
                ? '<div class="leading-tight text-slate-800 font-bold"><div>' + dtIn.datePart + '</div><div>' + dtIn.timePart + '</div></div>'
                : '<span class="text-slate-400">-</span>'
              ) +
            '</div>' +
            (dtStart
              ? '<div class="flex items-center gap-2.5">' +
                  '<span class="px-2 py-0.5 rounded-md bg-indigo-100/90 text-indigo-900 font-sans font-extrabold text-[10px] w-12 text-center shrink-0">START</span>' +
                  '<div class="leading-tight text-indigo-700 font-bold"><div>' + dtStart.datePart + '</div><div>' + dtStart.timePart + '</div></div>' +
                '</div>'
              : ''
            ) +
            (dtFin
              ? '<div class="flex items-center gap-2.5">' +
                  '<span class="px-2 py-0.5 rounded-md bg-teal-100/90 text-teal-900 font-sans font-extrabold text-[10px] w-12 text-center shrink-0">FIN</span>' +
                  '<div class="leading-tight text-teal-800 font-bold"><div>' + dtFin.datePart + '</div><div>' + dtFin.timePart + '</div></div>' +
                '</div>'
              : ''
            ) +
            (r.waktuFuSeller
              ? '<div class="flex items-center gap-2.5">' +
                  '<span class="px-2 py-0.5 rounded-md bg-orange-100 text-orange-900 font-sans font-extrabold text-[10px] w-12 text-center shrink-0">FU</span>' +
                  '<div class="leading-tight text-orange-700 font-bold"><div>' + splitDt(r.waktuFuSeller).datePart + '</div><div>' + splitDt(r.waktuFuSeller).timePart + '</div></div>' +
                '</div>'
              : ''
            ) +
            (r.waktuDoneFeedback
              ? '<div class="flex items-center gap-2.5">' +
                  '<span class="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 font-sans font-extrabold text-[10px] w-12 text-center shrink-0">DONE</span>' +
                  '<div class="leading-tight text-emerald-700 font-bold"><div>' + splitDt(r.waktuDoneFeedback).datePart + '</div><div>' + splitDt(r.waktuDoneFeedback).timePart + '</div></div>' +
                '</div>'
              : ''
            ) +
            (dtOut
              ? '<div class="flex items-center gap-2.5">' +
                  '<span class="px-2 py-0.5 rounded-md bg-emerald-100/90 text-emerald-900 font-sans font-extrabold text-[10px] w-12 text-center shrink-0">OUT</span>' +
                  '<div class="leading-tight text-slate-700 font-semibold"><div>' + dtOut.datePart + '</div><div>' + dtOut.timePart + '</div></div>' +
                '</div>'
              : ''
            ) +
          '</div>' +
        '</td>' +

        '<td class="py-4 px-3.5 col-sla-multi ' + (showSlaMulti ? '' : 'hidden') + '">' + slaMultiHtml + '</td>' +
        '<td class="py-4 px-3.5 col-sla-fuseller ' + (showSlaFuSeller ? '' : 'hidden') + '">' + slaFuHtml + '</td>' +
      '</tr>'
    );
  }).join('');
}

// ============================================================================
// 7. MODAL PREVIEW BUKTI FOTO LENGKAP (GATE & BONGKAR — LAZY LOAD DB 4 & DB 5)
// ============================================================================
async function openPhotoModal(recordId) {
  let r = findRecordByIdRobust(recordId);
  if (!r) return;

  const m = getEl('photoModal');
  if (m) {
    m.classList.remove('hidden');
    m.classList.add('flex');
  }

  const titleEl = getEl('photoModalTitle') || getEl('modalPhotoTitle');
  const subEl = getEl('photoModalSubtitle') || getEl('modalPhotoSubtitle');
  if (titleEl) titleEl.textContent = 'Dokumentasi Armada #' + (r.noAntrian || '-') + ' — ' + (r.noPolisi || '-');
  if (subEl) subEl.textContent = getSupplierDisplayWithSequence(r) + ' • Brand: ' + (r.namaBrand || '-') + ' • Driver: ' + (r.namaDriver || '-');

  const bodyEl = getEl('photoModalBody') || getEl('modalPhotoGrid');

  if (typeof ensureRecordPhotosLoaded === 'function') {
    if (bodyEl) {
      bodyEl.innerHTML =
        '<div class="col-span-full py-10 text-center text-xs text-slate-500">' +
          '<i class="fa-solid fa-spinner fa-spin text-2xl text-[#0077d8] mb-2 block"></i>' +
          'Memuat dokumentasi foto resolusi penuh dari Cloud Database...' +
        '</div>';
    }
    r = await ensureRecordPhotosLoaded(r.id, { gate: true, unloading: true }) || r;
  }

  if (bodyEl) {
    const isTolak = (typeof isArmadaRejected === 'function' ? isArmadaRejected(r) : (r.status === 'Tolak' || r.unloadingStatus === 'Armada Ditolak'));
    const gateOutOrTolakTitle = isTolak ? '2. Foto Armada Ditolak' : '2. Foto Armada Keluar';

    const slots = [
      { title: '1. Foto Armada Masuk', img: r.fotoMasuk, meta: 'Waktu: ' + (r.waktuMasuk || '-') + ' • Oleh: ' + (r.securityMasuk || '-') },
      { title: gateOutOrTolakTitle, img: r.fotoKeluar, meta: 'Waktu: ' + (r.waktuKeluar || '-') + ' • Oleh: ' + (r.securityKeluar || '-') },
      { title: '3. Foto Start Unloading', img: r.fotoStartUnloading, meta: 'Waktu: ' + (r.waktuStartUnloading || '-') + ' • QC: ' + (r.qcOfficer || '-') },
      { title: '4. Foto Finish Unloading', img: r.fotoFinishUnloading, meta: 'Waktu: ' + (r.waktuFinishUnloading || '-') + ' • QC: ' + (r.qcOfficer || '-') },
      { title: '5. Foto Total Barang / Pallet', img: r.fotoBarangUnloading, meta: 'Koli: ' + (r.totalKoli || '-') + ' • Palet: ' + (r.totalPalet || '-') },
      { title: '6. Foto SJ / PO / DO', img: r.fotoDokumenUnloading, meta: (r.waktuUploadSj ? 'Waktu: ' + r.waktuUploadSj + ' • ' : '') + 'Pcs: ' + (r.totalPcs || '-') + ' • Admin: ' + (r.adminSjOfficer || '-') }
    ];

    const hasPdfSj = typeof hasRecordPdfSjDo === 'function' ? hasRecordPdfSjDo(r) : Boolean(r.pdfSjDoData || r.hasPdfSjDo || r.waktuUploadPdfSj);
    const safeRecId = String(r.id || '').replace(/'/g, "\\'");
    const pdfCardHtml =
      '<div class="p-3 rounded-2xl bg-rose-50/60 border border-rose-200 flex flex-col justify-between space-y-2 sm:col-span-2">' +
        '<div class="flex items-center justify-between gap-2">' +
          '<div class="text-xs font-extrabold text-rose-900 uppercase flex items-center gap-1.5">' +
            '<i class="fa-solid fa-file-pdf text-rose-600"></i> 7. File PDF SJ / PO / DO' +
          '</div>' +
          (hasPdfSj
            ? '<span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-extrabold text-[10px]">✓ Tersimpan (Done SJ/PO/DO)</span>'
            : '<span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 font-extrabold text-[10px]">Belum Upload PDF</span>') +
        '</div>' +
        (hasPdfSj
          ? '<div class="rounded-xl bg-white border border-rose-200 p-3 flex flex-wrap items-center justify-between gap-2.5">' +
              '<div class="min-w-0">' +
                '<div class="font-bold text-xs text-slate-800 truncate"><i class="fa-solid fa-file-pdf text-rose-600 mr-1.5"></i>' + (r.pdfSjDoFileName || ('SJ_PO_DO_' + (r.noPolisi || r.noAntrian || 'Armada') + '.pdf')) + '</div>' +
                '<div class="text-[11px] font-mono text-slate-500 mt-0.5">Waktu Upload: ' + (r.waktuUploadPdfSj || '-') + ' • Oleh: ' + (r.adminPdfSjOfficer || r.adminSjOfficer || '-') + '</div>' +
              '</div>' +
              '<button type="button" onclick="downloadRecordPdfSjDo(\'' + safeRecId + '\')" ' +
                'class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs transition inline-flex items-center gap-1.5 shadow-sm cursor-pointer shrink-0">' +
                '<i class="fa-solid fa-file-arrow-down"></i> Export PDF SJ/PO/DO' +
              '</button>' +
            '</div>'
          : '<div class="rounded-xl bg-white/80 border border-dashed border-rose-200 p-4 text-center text-xs text-slate-400">' +
              '<i class="fa-regular fa-file-pdf mr-1"></i>Belum ada File PDF SJ/PO/DO yang diupload untuk armada ini.' +
            '</div>'
        ) +
      '</div>';

    bodyEl.innerHTML = slots.map(s => (
      '<div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between space-y-2">' +
        '<div class="text-xs font-extrabold text-[#1d236e] uppercase">' + s.title + '</div>' +
        ((s.img && String(s.img).startsWith('data:image'))
          ? '<div class="rounded-xl overflow-hidden bg-slate-900 border border-slate-300 flex items-center justify-center h-52">' +
              '<img src="' + s.img + '" alt="' + s.title + '" class="max-h-52 w-auto object-contain">' +
            '</div>'
          : '<div class="rounded-xl bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center h-52 text-xs text-slate-400">' +
              '<span><i class="fa-regular fa-image mr-1"></i>Belum ada foto</span>' +
            '</div>'
        ) +
        '<div class="text-[11px] font-mono text-slate-600 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200/80">' + s.meta + '</div>' +
      '</div>'
    )).join('') + pdfCardHtml;
  }
}

function closePhotoModal() {
  const m = getEl('photoModal');
  if (m) {
    m.classList.add('hidden');
    m.classList.remove('flex');
  }
}

if (typeof window !== 'undefined') {
  window.handleDurationMetricClick = handleDurationMetricClick;
  window.renderMonitoringMobileCards = renderMonitoringMobileCards;
}