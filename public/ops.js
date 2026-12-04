/**
 * MODUL 4: OPERATIONAL ENGINE - GATE SECURITY, ARMADA AKTIF, PROSES BONGKAR, FEEDBACK INBOUND (MULTI-TICKET GROUP CHAT) & ALASAN SLA (v1.5.7)
 * Aplikasi : Inbound Management System - Oxygen Commerce Warehouse Bekasi
 * Created by Delva Gestio • Powered by AI
 */

function opsSafeEscapeHtml(value) {
  if (typeof oxyEscapeHtml === 'function') return oxyEscapeHtml(value);
  if (typeof escapeHtml === 'function') return opsSafeEscapeHtml(value);
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function opsSafeEscapeJsAttr(value) {
  if (typeof oxyEscapeJsAttr === 'function') return oxyEscapeJsAttr(value);
  return opsSafeEscapeHtml(String(value == null ? '' : value).replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
}

// ============================================================================
// 1. HELPER STATUS BONGKAR & PENCARIAN MULTI-KEY
// ============================================================================
function isRecordFinishUnloadingComplete(r) {
  if (!r) return false;
  const hasF1 = Boolean(r.hasFotoStart || (r.fotoStartUnloading && String(r.fotoStartUnloading).startsWith('data:image')));
  const hasF2 = Boolean(r.hasFotoFinish || (r.fotoFinishUnloading && String(r.fotoFinishUnloading).startsWith('data:image')));
  const hasF3 = Boolean(r.hasFotoBarang || (r.fotoBarangUnloading && String(r.fotoBarangUnloading).startsWith('data:image')));
  return Boolean((hasF1 && hasF2 && hasF3) || r.waktuFinishUnloading);
}

function isArmadaRejected(r) {
  if (!r) return false;
  if (typeof window !== 'undefined' && typeof window.isArmadaRejected === 'function' && window.isArmadaRejected !== isArmadaRejected) {
    return window.isArmadaRejected(r);
  }
  const st = String(r.status || '').trim().toLowerCase();
  const unl = String(r.unloadingStatus || '').trim().toLowerCase();
  const gateSt = String(r.statusGate || '').trim().toLowerCase();
  return (
    st === 'tolak' ||
    st === 'ditolak' ||
    st.includes('tolak') ||
    unl === 'armada ditolak' ||
    unl.includes('tolak') ||
    gateSt === 'tolak' ||
    gateSt === 'ditolak' ||
    gateSt.includes('tolak')
  );
}

function hasRecordFotoSjDo(r) {
  if (!r) return false;
  return Boolean(
    r.hasFotoDokumen ||
    (r.fotoDokumenUnloading && String(r.fotoDokumenUnloading).startsWith('data:image')) ||
    r.waktuUploadSj
  );
}

function hasRecordPdfSjDo(r) {
  if (!r) return false;
  return Boolean(
    r.hasPdfSjDo ||
    (r.pdfSjDoData && String(r.pdfSjDoData).startsWith('data:')) ||
    r.waktuUploadPdfSj
  );
}

if (typeof window !== 'undefined') {
  window.hasRecordFotoSjDo = hasRecordFotoSjDo;
  window.hasRecordPdfSjDo = hasRecordPdfSjDo;
}

function getEffectiveUnloadingStatus(r) {
  if (!r) return 'Menunggu Bongkar';
  if (isArmadaRejected(r)) return 'Armada Ditolak';
  const hasF1 = Boolean(r.hasFotoStart || (r.fotoStartUnloading && String(r.fotoStartUnloading).startsWith('data:image')) || r.waktuStartUnloading);
  const isFinishQc = isRecordFinishUnloadingComplete(r);
  const hasF4 = hasRecordFotoSjDo(r);
  const hasPdf = hasRecordPdfSjDo(r);

  if (isFinishQc && hasF4 && hasPdf) return 'Selesai Lengkap (QC + SJ/PO/DO)';
  if (isFinishQc && (!hasF4 || !hasPdf)) return 'Finish Unloading QC';
  if (hasF1) return 'Sedang Dibongkar';
  return r.unloadingStatus || 'Menunggu Bongkar';
}

function findVehicleByMultiKey(recordId, fallbackPlate = '', fallbackQueue = '', fallbackDate = '') {
  if (recordId) {
    const byId = findRecordByIdRobust(recordId);
    if (byId) return byId;
  }
  const cleanPlate = String(fallbackPlate || '').trim().toUpperCase();
  const cleanQueue = String(fallbackQueue || '').trim();
  const cleanDate = String(fallbackDate || '').trim();

  return allRecords.find(r => {
    const matchPlate = cleanPlate && String(r.noPolisi || '').trim().toUpperCase() === cleanPlate;
    const matchQueue = cleanQueue && String(r.noAntrian || '').trim() === cleanQueue;
    const matchDate = !cleanDate || String(r.tanggal || '').trim() === cleanDate;
    return (matchPlate && matchDate) || (matchQueue && matchDate);
  }) || null;
}

// ============================================================================
// INTEGRASI SCHEDULE INBOUND DENGAN GATE-IN (DROPDOWN JADWAL HARI INI)
// ============================================================================
function getTodayScheduleInboundList() {
  try {
    const list = typeof window.getScheduleInboundRecords === 'function'
      ? window.getScheduleInboundRecords()
      : (typeof scheduleInboundRecords !== 'undefined' ? scheduleInboundRecords : []);
    const today = typeof getTodayDateStr === 'function' ? getTodayDateStr() : '';
    if (!Array.isArray(list)) return [];
    return list.filter(item => item && String(item.tanggalKedatangan || '').trim() === today);
  } catch (e) {
    return [];
  }
}

function populateSecurityScheduleDropdown() {
  const select = getEl('inputSupplierScheduleSelect');
  const badge = getEl('badgeScheduleCountToday');
  const wrapCustom = getEl('wrapCustomSupplierInput');
  const customInput = getEl('inputNamaSupplierCustom');
  const hiddenSupp = getEl('inputNamaSupplier');
  const hiddenSchedId = getEl('inputLinkedScheduleId');
  if (!select) return;

  select.disabled = false;
  const todayList = getTodayScheduleInboundList();
  if (badge) {
    badge.textContent = `${todayList.length} Jadwal Hari Ini`;
  }

  let optionsHtml = `<option value="">-- PILIH SUPPLIER DARI JADWAL HARI INI (${todayList.length} JADWAL) --</option>`;
  todayList.forEach(sch => {
    const brandStr = sch.namaBrand && sch.namaBrand !== '-' ? ` [${sch.namaBrand}]` : '';
    const pcsStr = sch.qtyPcs ? ` (${Number(sch.qtyPcs).toLocaleString('id-ID')} Pcs)` : '';
    const stStr = sch.status ? ` • ${sch.status}` : '';
    const safeSupplier = oxyEscapeHtml(sch.namaPtSupplier);
    const safeBrand = oxyEscapeHtml(sch.namaBrand);
    optionsHtml += `<option value="${sch.id}" data-supplier="${safeSupplier}" data-brand="${safeBrand}">${oxyEscapeHtml(sch.namaPtSupplier)}${oxyEscapeHtml(brandStr)}${pcsStr}${stStr}</option>`;
  });
  optionsHtml += `<option value="__OUT_OF_SCHEDULE__">⚠️ SUPPLIER DILUAR JADWAL</option>`;

  select.innerHTML = optionsHtml;

  // Jika tidak ada jadwal untuk hari ini, otomatis pilih SUPPLIER DILUAR JADWAL dan tampilkan kolom custom
  if (todayList.length === 0) {
    select.value = '__OUT_OF_SCHEDULE__';
    if (wrapCustom) wrapCustom.classList.remove('hidden');
    if (hiddenSchedId) hiddenSchedId.value = '';
    if (hiddenSupp && customInput) hiddenSupp.value = customInput.value.trim().toUpperCase();
  } else {
    const currentSchedId = hiddenSchedId ? hiddenSchedId.value : '';
    if (currentSchedId && todayList.some(x => String(x.id) === currentSchedId)) {
      select.value = currentSchedId;
      if (wrapCustom) wrapCustom.classList.add('hidden');
    } else if (select.value === '__OUT_OF_SCHEDULE__') {
      if (wrapCustom) wrapCustom.classList.remove('hidden');
    } else {
      select.value = '';
      if (wrapCustom) wrapCustom.classList.add('hidden');
    }
  }
}

function handleSupplierScheduleSelect(selectedVal) {
  const select = getEl('inputSupplierScheduleSelect');
  const wrapCustom = getEl('wrapCustomSupplierInput');
  const customInput = getEl('inputNamaSupplierCustom');
  const hiddenSupp = getEl('inputNamaSupplier');
  const hiddenSchedId = getEl('inputLinkedScheduleId');

  if (selectedVal === '__OUT_OF_SCHEDULE__') {
    if (wrapCustom) wrapCustom.classList.remove('hidden');
    if (hiddenSchedId) hiddenSchedId.value = '';
    if (customInput) {
      customInput.focus();
      if (hiddenSupp) hiddenSupp.value = customInput.value.trim().toUpperCase();
    }
  } else if (selectedVal) {
    if (wrapCustom) wrapCustom.classList.add('hidden');
    const opt = select ? select.options[select.selectedIndex] : null;
    const suppName = opt ? (opt.getAttribute('data-supplier') || '') : '';
    if (hiddenSupp) hiddenSupp.value = suppName.toUpperCase();
    if (hiddenSchedId) hiddenSchedId.value = selectedVal;
  } else {
    if (wrapCustom) wrapCustom.classList.add('hidden');
    if (hiddenSupp) hiddenSupp.value = '';
    if (hiddenSchedId) hiddenSchedId.value = '';
  }
}

function handleCustomSupplierInput(val) {
  const hiddenSupp = getEl('inputNamaSupplier');
  const hiddenSchedId = getEl('inputLinkedScheduleId');
  if (hiddenSupp) hiddenSupp.value = String(val || '').trim().toUpperCase();
  if (hiddenSchedId) hiddenSchedId.value = '';
}

// ============================================================================
// 2. MODUL INPUT KEDATANGAN ARMADA (GATE-IN, GATE-OUT & TOLAK - SECURITY)
// ============================================================================
function handleStatusChange() {
  const statusEl = getEl('inputStatus');
  if (!statusEl) return;
  const mode = statusEl.value;

  const wrapText = getEl('wrapPlateText');
  const wrapDrop = getEl('wrapPlateDropdown');
  const wrapTolak = getEl('wrapCatatanTolak');
  const noAntrianEl = getEl('inputNoAntrian');
  const tipeEl = getEl('inputTipeKendaraan');
  const driverEl = getEl('inputNamaDriver');
  const hpEl = getEl('inputNoHpDriver');
  const suppEl = getEl('inputNamaSupplier');

  selectedPendingVehicleId = "";

  if (mode === 'Masuk') {
    if (wrapText) wrapText.classList.remove('hidden');
    if (wrapDrop) wrapDrop.classList.add('hidden');
    if (wrapTolak) wrapTolak.classList.add('hidden');
    if (noAntrianEl) noAntrianEl.value = getNextDailyQueueNumber();

    [tipeEl, driverEl, hpEl, suppEl].forEach(el => {
      if (el) {
        el.disabled = false;
        el.value = '';
        el.classList.remove('bg-slate-100', 'cursor-not-allowed');
      }
    });

    populateSecurityScheduleDropdown();
  } else if (mode === 'Keluar' || mode === 'Tolak') {
    // Keluar (Gate-Out) maupun Tolak (Rejected) memilih dari dropdown Armada Aktif yang sudah Gate-In
    if (wrapText) wrapText.classList.add('hidden');
    if (wrapDrop) wrapDrop.classList.remove('hidden');
    if (wrapTolak) wrapTolak.classList.toggle('hidden', mode !== 'Tolak');
    if (noAntrianEl) noAntrianEl.value = '-';
    populatePendingDropdown();

    [tipeEl, driverEl, hpEl, suppEl].forEach(el => {
      if (el) {
        el.disabled = true;
        el.value = '';
        el.classList.add('bg-slate-100', 'cursor-not-allowed');
      }
    });

    const suppSchedSelect = getEl('inputSupplierScheduleSelect');
    if (suppSchedSelect) suppSchedSelect.disabled = true;
    const wrapCustom = getEl('wrapCustomSupplierInput');
    if (wrapCustom) wrapCustom.classList.add('hidden');
  }
}

function populatePendingDropdown() {
  const select = getEl('inputNoPolisiSelect');
  if (!select) return;
  const pendingList = activeRecordsCache || allRecords.filter(r => r.status === 'Masuk');

  const navBadge = getEl('navBadgePending');
  if (navBadge) navBadge.textContent = pendingList.length;
  if (typeof updateNavBadgeBaInbound === 'function') updateNavBadgeBaInbound();
  const sideCount = getEl('sideActiveCount');
  if (sideCount) sideCount.textContent = `${pendingList.length} Armada`;

  select.innerHTML = `<option value="">-- PILIH NOMOR POLISI ARMADA (${pendingList.length} AKTIF) --</option>` +
    pendingList.map(r => {
      const unlStat = getEffectiveUnloadingStatus(r);
      return `<option value="${oxyEscapeJsAttr(r.id)}" ${selectedPendingVehicleId === r.id ? 'selected' : ''}>#${r.noAntrian} - ${oxyEscapeHtml(r.noPolisi)} (${oxyEscapeHtml(getSupplierDisplayWithSequence(r))}) [${unlStat}]</option>`;
    }).join('');
}

function handlePendingVehicleSelect() {
  const select = getEl('inputNoPolisiSelect');
  if (!select) return;
  const recId = select.value;
  selectedPendingVehicleId = recId;

  const r = findRecordByIdRobust(recId);
  if (!r) {
    if (getEl('inputNoAntrian')) getEl('inputNoAntrian').value = '-';
    if (getEl('inputTipeKendaraan')) getEl('inputTipeKendaraan').value = '';
    if (getEl('inputNamaDriver')) getEl('inputNamaDriver').value = '';
    if (getEl('inputNoHpDriver')) getEl('inputNoHpDriver').value = '';
    if (getEl('inputNamaSupplier')) getEl('inputNamaSupplier').value = '';
    return;
  }

  if (getEl('inputNoAntrian')) getEl('inputNoAntrian').value = r.noAntrian || '001';
  if (getEl('inputTipeKendaraan')) getEl('inputTipeKendaraan').value = r.tipeKendaraan || '';
  if (getEl('inputNamaDriver')) getEl('inputNamaDriver').value = r.namaDriver || '';
  if (getEl('inputNoHpDriver')) getEl('inputNoHpDriver').value = r.noHpDriver || '';
  if (getEl('inputNamaSupplier')) getEl('inputNamaSupplier').value = r.namaSupplier || '';
}

function handleImageFileSelect(event) {
  const file = event.target.files[0];
  if (!file) return;

  const nowStr = formatDateTimeFull(new Date());
  const statusMode = getEl('inputStatus') ? getEl('inputStatus').value : 'Masuk';
  const reader = new FileReader();

  reader.onload = function (e) {
    const img = new Image();
    img.onload = function () {
      const watermarked = applyWatermarkToImage(img, nowStr, `GATE-${statusMode.toUpperCase()}`);
      capturedPhotoBase64 = watermarked;
      capturedPhotoTimestamp = nowStr;

      const previewImg = getEl('imgWatermarkedPreview');
      const previewWrap = getEl('photoPreviewContainer');
      const timeBadge = getEl('photoTimestampBadge');
      const lockedText = getEl('lockedPhotoTimeText');

      if (previewImg) previewImg.src = capturedPhotoBase64;
      if (previewWrap) previewWrap.classList.remove('hidden');
      if (timeBadge) {
        timeBadge.textContent = capturedPhotoTimestamp;
        timeBadge.className = 'text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 self-start sm:self-auto';
      }
      if (lockedText) lockedText.textContent = capturedPhotoTimestamp;
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function applyWatermarkToImage(imgElement, timestampStr, labelTag = 'INBOUND') {
  const canvas = getEl('watermarkCanvas') || document.createElement('canvas');
  const maxW = 960;
  const maxH = 720;
  let w = imgElement.naturalWidth || imgElement.width || 800;
  let h = imgElement.naturalHeight || imgElement.height || 600;
  const scale = Math.min(1, maxW / w, maxH / h);
  w = Math.max(1, Math.round(w * scale));
  h = Math.max(1, Math.round(h * scale));

  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(imgElement, 0, 0, w, h);

  const barH = Math.max(44, Math.round(h * 0.09));
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(0, h - barH, w, barH);

  ctx.fillStyle = '#38bdf8';
  ctx.font = `bold ${Math.max(12, Math.round(barH * 0.34))}px Inter, Arial, sans-serif`;
  ctx.fillText(`OXYGEN COMMERCE WH BEKASI • ${labelTag}`, 14, h - Math.round(barH * 0.54));

  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.max(11, Math.round(barH * 0.32))}px monospace`;
  ctx.fillText(`TIMESTAMP: ${timestampStr} WIB`, 14, h - Math.round(barH * 0.18));

  return canvas.toDataURL('image/jpeg', 0.78);
}

function clearPhoto() {
  capturedPhotoBase64 = "";
  capturedPhotoTimestamp = "";
  const camIn = getEl('nativeCameraSecurityInput');
  const galIn = getEl('fileGalleryUpload');
  if (camIn) camIn.value = '';
  if (galIn) galIn.value = '';

  const previewWrap = getEl('photoPreviewContainer');
  const timeBadge = getEl('photoTimestampBadge');
  if (previewWrap) previewWrap.classList.add('hidden');
  if (timeBadge) {
    timeBadge.textContent = 'Belum ada foto';
    timeBadge.className = 'text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg bg-slate-200 text-slate-700 self-start sm:self-auto';
  }
}

function openInboundInputModal(keepCurrentState = false) {
  if (typeof canCurrentUserActionGateInOut === 'function' && !canCurrentUserActionGateInOut()) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin untuk menginput Gate-In / Gate-Out / Tolak!');
    return;
  }
  const viewEl = getEl('viewInputSecurity');
  if (!viewEl) return;

  const alertEl = getEl('formAlert');
  if (alertEl) alertEl.classList.add('hidden');

  const secIn = getEl('inputSecurityName');
  if (secIn && currentUser) {
    secIn.value = String(currentUser.fullName || '').toUpperCase();
  }

  if (!keepCurrentState) {
    selectedPendingVehicleId = '';
    const statusEl = getEl('inputStatus');
    if (statusEl) {
      statusEl.value = 'Masuk';
    }
    if (typeof handleStatusChange === 'function') {
      handleStatusChange();
    }
  }

  if (typeof getNextDailyQueueNumber === 'function') {
    const nextQ = getNextDailyQueueNumber();
    const badgeNext = getEl('badgeNextQueue');
    if (badgeNext) badgeNext.textContent = nextQ;
    const statusEl = getEl('inputStatus');
    const noAntrianEl = getEl('inputNoAntrian');
    if (statusEl && statusEl.value === 'Masuk' && noAntrianEl) {
      noAntrianEl.value = nextQ;
    }
  }

  // Sinkronisasi asinkron nomor antrian dengan MySQL Backend API
  try {
    const todayStr = (typeof getTodayDateStr === 'function') ? getTodayDateStr() : '';
    if (todayStr && typeof fetchNoCache === 'function') {
      fetchNoCache(`/api/gate/sequence/today?date=${encodeURIComponent(todayStr)}`, { timeoutMs: 1500 })
        .then(res => (res && res.ok) ? res.json() : null)
        .then(data => {
          if (data && data.success && data.nextSequence) {
            const curStatus = getEl('inputStatus');
            const curNoAntrian = getEl('inputNoAntrian');
            const curBadge = getEl('badgeNextQueue');
            if (curBadge) curBadge.textContent = data.nextSequence;
            if (curStatus && curStatus.value === 'Masuk' && curNoAntrian) {
              curNoAntrian.value = data.nextSequence;
            }
            if (typeof setSavedDailyMaxSeqForDate === 'function') {
              const lastSeqNum = typeof data.lastSequence !== 'undefined' ? Number(data.lastSequence) : (Number(data.nextSequenceNumber) - 1);
              setSavedDailyMaxSeqForDate(todayStr, Math.max(0, lastSeqNum));
            }
          }
        })
        .catch(() => {});
    }
  } catch (e) {}

  if (typeof populateSecurityScheduleDropdown === 'function') {
    populateSecurityScheduleDropdown();
  }

  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.add('oxy-inbound-modal-open');
  }
  viewEl.classList.remove('hidden');
}

function closeInboundInputModal() {
  const viewEl = getEl('viewInputSecurity');
  if (viewEl) {
    viewEl.classList.add('hidden');
  }
  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.remove('oxy-inbound-modal-open');
  }
}

let isGateInSubmitting = false;

async function handleInboundSubmit(e) {
  e.preventDefault();
  if (!canCurrentUserActionGateInOut()) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin untuk menginput Gate-In / Gate-Out / Tolak!');
    return;
  }

  // Buka kunci AudioContext & SpeechSynthesis saat interaksi submit pengguna
  if (typeof window !== 'undefined' && window.GateInSpeakerAlerts && typeof window.GateInSpeakerAlerts.unlockAudio === 'function') {
    try { window.GateInSpeakerAlerts.unlockAudio(); } catch (e) {}
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    showFormAlert('Mode offline tidak tersedia. Pastikan perangkat terhubung ke internet sebelum mengirim Gate-In / Gate-Out.', false);
    if (typeof window !== 'undefined' && typeof window.updateGateOnlineRetryBanner === 'function') {
      window.updateGateOnlineRetryBanner();
    }
    return;
  }

  const statusMode = getEl('inputStatus').value;
  const secOfficer = (getEl('inputSecurityName').value || (currentUser ? currentUser.fullName : 'SECURITY')).toUpperCase();

  if (!capturedPhotoBase64 || !capturedPhotoTimestamp) {
    showFormAlert('Wajib mengambil Foto Armada terlebih dahulu sebelum menyimpan data!', false);
    return;
  }

  if (statusMode === 'Masuk') {
    const noPolisi = getEl('inputNoPolisiText').value.trim().toUpperCase();
    const tipe = getEl('inputTipeKendaraan').value.trim().toUpperCase();
    const driver = getEl('inputNamaDriver').value.trim().toUpperCase();
    const hp = getEl('inputNoHpDriver').value.trim().toUpperCase();
    const supplier = getEl('inputNamaSupplier').value.trim().toUpperCase();

    if (!noPolisi || !tipe || !driver || !hp || !supplier) {
      showFormAlert('Harap lengkapi Nomor Polisi, Tipe Kendaraan, Nama Driver, No. HP Driver, dan Nama Supplier!', false);
      return;
    }

    if (isGateInSubmitting) return;
    isGateInSubmitting = true;
    try {
      const nowMs = Date.now();
      const todayStr = getTodayDateStr();
      // Alokasikan nomor antrian secara atomik dari daily_queue_sequence (atau fallback form/sequence lokal)
      const assignedQueue = (typeof allocateNextDailyQueueNumberFromCloud === 'function')
        ? await allocateNextDailyQueueNumberFromCloud(todayStr)
        : ((getEl('inputNoAntrian') && getEl('inputNoAntrian').value && getEl('inputNoAntrian').value !== '-')
            ? getEl('inputNoAntrian').value.trim()
            : getNextDailyQueueNumber());

      if (getEl('inputNoAntrian')) getEl('inputNoAntrian').value = assignedQueue;
      if (getEl('badgeNextQueue')) getEl('badgeNextQueue').textContent = assignedQueue;

    const linkedSchedId = (getEl('inputLinkedScheduleId')?.value || '').trim();
    const newRecord = {
      id: `INB-${nowMs}`,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
      tanggal: todayStr,
      noAntrian: assignedQueue,
      noPolisi: noPolisi,
      tipeKendaraan: tipe,
      namaDriver: driver,
      noHpDriver: hp,
      namaSupplier: supplier,
      namaBrand: '-',
      scheduleId: linkedSchedId,
      status: 'Masuk',
      waktuMasuk: capturedPhotoTimestamp,
      securityMasuk: secOfficer,
      fotoMasuk: capturedPhotoBase64,
      hasFotoMasuk: true,
      waktuKeluar: '',
      securityKeluar: '',
      fotoKeluar: '',
      hasFotoKeluar: false,
      catatan: '',
      unloadingStatus: 'Menunggu Bongkar',
      qcOfficer: '',
      adminSjOfficer: '',
      totalKoli: '',
      totalPcs: '',
      totalPalet: '',
      waktuStartUnloading: '',
      waktuFinishUnloading: '',
      alasanLateAntrian: '',
      alasanDelayBongkar: '',
      statusFuSeller: '',
      kolomFuSeller: '',
      catatanFuSeller: '',
      waktuFuSeller: '',
      waktuDoneFeedback: '',
      waktuStartReceive: '',
      waktuFinishReceive: ''
    };

    // Auto-link ke schedule hari ini jika belum terisi ID tapi nama supplier cocok
    if (!newRecord.scheduleId && typeof window.getScheduleInboundRecords === 'function') {
      const allScheds = window.getScheduleInboundRecords();
      const normSupp = supplier.replace(/\b(PT|CV|UD|TB|TOKO|PD|CORP|LTD|TBK)\b/g, '').replace(/[^A-Z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
      const matched = (allScheds || []).find(sch => {
        if (!sch || String(sch.tanggalKedatangan || '') !== todayStr) return false;
        const schNorm = String(sch.namaPtSupplier || '').toUpperCase().replace(/\b(PT|CV|UD|TB|TOKO|PD|CORP|LTD|TBK)\b/g, '').replace(/[^A-Z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
        const matchExact = String(sch.namaPtSupplier || '').trim().toUpperCase() === supplier;
        const matchNorm = schNorm && normSupp && (schNorm === normSupp || schNorm.includes(normSupp) || normSupp.includes(schNorm));
        return (matchExact || matchNorm) && (!sch.status || sch.status === 'Belum Datang');
      });
      if (matched) {
        newRecord.scheduleId = matched.id;
        if (matched.namaBrand && matched.namaBrand !== '-') {
          newRecord.namaBrand = matched.namaBrand;
        }
      }
    }

    if (typeof registerAllocatedQueueNumber === 'function') {
      registerAllocatedQueueNumber(todayStr, assignedQueue);
    }

    // Memicu Notifikasi Suara (TTS) Gate-In Security secara instan di dalam gesture submit (sebelum await async network)
    try {
      if (typeof window !== 'undefined' && window.GateInSpeakerAlerts && typeof window.GateInSpeakerAlerts.triggerLocalVoiceAlert === 'function') {
        const allowVoiceAlert = typeof window.GateInSpeakerAlerts.hasPermission === 'function'
          ? window.GateInSpeakerAlerts.hasPermission()
          : false;
        if (allowVoiceAlert) {
          window.GateInSpeakerAlerts.triggerLocalVoiceAlert(newRecord.noAntrian, newRecord.namaSupplier, newRecord.id);
        }
      }
    } catch (voiceErr) {
      console.warn('[Gate-In Submit] Gagal memicu audio TTS:', voiceErr);
    }

    await saveRecordToDB(newRecord, { includePhotos: true, isNewGateIn: true });

    // Update status jadwal inbound di DB 9 menjadi 'Sudah di Gudang'
    if (newRecord.scheduleId && typeof window.updateScheduleInboundStatus === 'function') {
      window.updateScheduleInboundStatus(newRecord.scheduleId, 'Sudah di Gudang', {
        noAntrian: newRecord.noAntrian,
        noPolisi: newRecord.noPolisi,
        driver: newRecord.namaDriver || newRecord.driver || '',
        waktuMasuk: newRecord.waktuMasuk,
        inbRecordId: newRecord.id
      }).catch(err => console.warn('[Gate-In] Gagal sinkron status schedule ke DB 9:', err));
    }

    // Kirim notifikasi lonceng aktivitas operasional: Gate-In
    if (typeof pushSystemNotification === 'function') {
      pushSystemNotification({
        type: 'GATE_IN',
        title: 'Armada Masuk (Gate-In)',
        message: `No. Antrian #${newRecord.noAntrian} &bull; ${newRecord.noPolisi} (${newRecord.namaSupplier})`,
        icon: 'fa-truck-arrow-right',
        badgeClass: 'bg-indigo-100 text-indigo-800',
        recordId: newRecord.id
      });
    }

    getEl('formSecurityInbound').reset();
    getEl('inputSecurityName').value = String(currentUser.fullName || '').toUpperCase();
    getEl('inputStatus').value = 'Masuk';
    clearPhoto();
    handleStatusChange();
    showFormAlert(`Data Armada ${noPolisi} (#${newRecord.noAntrian}) berhasil disimpan dengan status MASUK (GATE-IN)!`, true);
    if (typeof showInteractiveActionNotification === 'function') {
      showInteractiveActionNotification({
        type: 'success',
        title: 'Gate-In Armada Berhasil Disimpan!',
        subtitle: `Antrian #${newRecord.noAntrian} • ${newRecord.noPolisi}`,
        message: `Kedatangan armada ${newRecord.noPolisi} (${newRecord.tipeKendaraan}) dari Supplier ${newRecord.namaSupplier} berhasil tercatat MASUK (GATE-IN) ke sistem antrian gudang.`,
        metaItems: [
          { icon: 'fa-hashtag', label: 'No. Antrian', value: `#${newRecord.noAntrian}` },
          { icon: 'fa-truck-front', label: 'Nomor Polisi', value: `${newRecord.noPolisi} (${newRecord.tipeKendaraan})` },
          { icon: 'fa-industry', label: 'Supplier', value: newRecord.namaSupplier },
          { icon: 'fa-clock', label: 'Waktu Gate-In', value: newRecord.waktuMasuk },
          { icon: 'fa-user-shield', label: 'PIC Security', value: newRecord.securityMasuk }
        ]
      });
    }
    if (typeof window !== 'undefined' && window.innerWidth >= 1024 && typeof closeInboundInputModal === 'function') {
      closeInboundInputModal();
    }
      if (typeof updateUIState === 'function') updateUIState(true);
    } finally {
      isGateInSubmitting = false;
    }
  } else if (statusMode === 'Keluar' || statusMode === 'Tolak') {
    const recId = getEl('inputNoPolisiSelect').value || selectedPendingVehicleId;
    if (!recId) {
      showFormAlert(
        `Silakan pilih Nomor Polisi Armada Aktif yang akan ${statusMode === 'Tolak' ? 'Ditolak (Rejected)' : 'Gate-Out'} terlebih dahulu!`,
        false
      );
      return;
    }

    const target = findRecordByIdRobust(recId);
    if (!target) {
      showFormAlert('Data armada aktif tidak ditemukan!', false);
      return;
    }

    const catatanTolak = statusMode === 'Tolak' ? (getEl('inputCatatanTolak')?.value || '').trim().toUpperCase() : '';
    if (statusMode === 'Tolak' && !catatanTolak) {
      showFormAlert('Alasan Penolakan Gudang wajib diisi untuk status Tolak!', false);
      return;
    }

    target.status = statusMode;
    target.waktuKeluar = capturedPhotoTimestamp;
    target.securityKeluar = secOfficer;
    target.fotoKeluar = capturedPhotoBase64;
    target.hasFotoKeluar = true;
    if (statusMode === 'Tolak') {
      target.catatan = catatanTolak;
      target.unloadingStatus = 'Armada Ditolak';
      // Pastikan form proses bongkar seketika ditutup jika armada yang ditolak sedang terbuka
      if (selectedUnloadingRecordId === target.id) {
        selectedUnloadingRecordId = '';
        isUnloadingFormOpen = false;
        const listWrap = getEl('unloadingListContainer');
        const formWrap = getEl('unloadingFormContainer');
        if (listWrap) listWrap.classList.remove('hidden');
        if (formWrap) formWrap.classList.add('hidden');
      }
    }
    target.updatedAtMs = Date.now();

    await saveRecordToDB(target);

    // Sinkronkan status jadwal inbound ke DB 9 menjadi 'Done' jika armada keluar/tolak
    if (target.scheduleId && typeof window.updateScheduleInboundStatus === 'function') {
      window.updateScheduleInboundStatus(target.scheduleId, 'Done', {
        waktuKeluar: target.waktuKeluar,
        securityKeluar: target.securityKeluar,
        statusGate: target.status
      }).catch(() => null);
    }
    selectedPendingVehicleId = "";
    getEl('formSecurityInbound').reset();
    getEl('inputSecurityName').value = String(currentUser.fullName || '').toUpperCase();
    getEl('inputStatus').value = 'Masuk';
    clearPhoto();
    handleStatusChange();

    if (statusMode === 'Tolak') {
      if (typeof pushSystemNotification === 'function') {
        pushSystemNotification({
          type: 'REJECT',
          title: 'Armada Ditolak (Gate-Out)',
          message: `No. Antrian #${target.noAntrian} &bull; ${target.noPolisi} (${target.namaSupplier}) ditolak: "${catatanTolak}"`,
          icon: 'fa-ban',
          badgeClass: 'bg-rose-100 text-rose-800',
          recordId: target.id
        });
      }
      showFormAlert(`Armada ${target.noPolisi} (#${target.noAntrian}) berhasil tercatat DITOLAK (REJECTED)!`, true);
      if (typeof showInteractiveActionNotification === 'function') {
        showInteractiveActionNotification({
          type: 'danger',
          title: 'Armada Tercatat Ditolak (Rejected)',
          subtitle: `Antrian #${target.noAntrian} • ${target.noPolisi}`,
          message: `Armada ${target.noPolisi} (${target.namaSupplier}) telah resmi tercatat DITOLAK dengan alasan: "${catatanTolak}".`,
          metaItems: [
            { icon: 'fa-hashtag', label: 'No. Antrian', value: `#${target.noAntrian}` },
            { icon: 'fa-ban', label: 'Status Akhir', value: 'DITOLAK (REJECTED)' },
            { icon: 'fa-clock', label: 'Waktu Tolak', value: target.waktuKeluar },
            { icon: 'fa-user-shield', label: 'PIC Security', value: target.securityKeluar }
          ]
        });
      }
    } else {
      if (typeof pushSystemNotification === 'function') {
        pushSystemNotification({
          type: 'GATE_OUT',
          title: 'Armada Selesai (Gate-Out)',
          message: `No. Antrian #${target.noAntrian} &bull; ${target.noPolisi} (${target.namaSupplier}) telah keluar gudang`,
          icon: 'fa-circle-check',
          badgeClass: 'bg-emerald-100 text-emerald-800',
          recordId: target.id
        });
      }
      showFormAlert(`Armada ${target.noPolisi} (#${target.noAntrian}) berhasil tercatat KELUAR (GATE-OUT)!`, true);
      if (typeof showInteractiveActionNotification === 'function') {
        showInteractiveActionNotification({
          type: 'info',
          title: 'Gate-Out Armada Berhasil Disimpan!',
          subtitle: `Antrian #${target.noAntrian} • ${target.noPolisi}`,
          message: `Armada ${target.noPolisi} (${target.namaSupplier}) telah resmi tercatat KELUAR (GATE-OUT) dari area gudang.`,
          metaItems: [
            { icon: 'fa-hashtag', label: 'No. Antrian', value: `#${target.noAntrian}` },
            { icon: 'fa-truck-arrow-right', label: 'Nomor Polisi', value: `${target.noPolisi} (${target.tipeKendaraan || '-'})` },
            { icon: 'fa-clock', label: 'Waktu Gate-Out', value: target.waktuKeluar },
            { icon: 'fa-user-shield', label: 'PIC Security', value: target.securityKeluar }
          ]
        });
      }
    }
    if (typeof window !== 'undefined' && window.innerWidth >= 1024 && typeof closeInboundInputModal === 'function') {
      closeInboundInputModal();
    }
    if (typeof updateUIState === 'function') updateUIState(true);
  }
}

// ============================================================================
// 3. MENU ARMADA AKTIF DI GUDANG (INTERAKTIF + FOTO GATE-IN SAJA + RETAKE + OPSI GATE-OUT/TOLAK)
// ============================================================================
function canCurrentUserRetakeGateInPhoto(record) {
  if (!currentUser) return false;
  if (typeof canCurrentUserEditActiveVehiclePhoto === 'function') {
    return canCurrentUserEditActiveVehiclePhoto();
  }
  const perm = typeof getRolePermission === 'function' ? getRolePermission(currentUser.role) : null;
  if (perm && typeof perm.canEditActiveVehiclePhoto === 'boolean') {
    return perm.canEditActiveVehiclePhoto;
  }
  const roleLow = String(currentUser.role || '').trim().toLowerCase();
  return roleLow === 'superuser' || roleLow.includes('komandan') || roleLow.includes('security') || roleLow.includes('koordinator');
}

async function openGateInOnlyPhotoModal(recordId) {
  let r = findRecordByIdRobust(recordId);
  if (!r) return;

  if (typeof ensureRecordPhotosLoaded === 'function') {
    r = await ensureRecordPhotosLoaded(r.id, { gate: true, unloading: false }) || r;
  }

  let modal = document.getElementById('gateInOnlyPhotoModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'gateInOnlyPhotoModal';
    modal.className = 'fixed inset-0 z-[120] hidden items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-md';
    modal.onclick = function (e) {
      if (e.target === modal) closeGateInOnlyPhotoModal();
    };
    document.body.appendChild(modal);
  }

  const canRetake = canCurrentUserRetakeGateInPhoto(r);
  const vBadge = typeof getVehicleTypeBadgeInfo === 'function'
    ? getVehicleTypeBadgeInfo(r.tipeKendaraan)
    : { icon: 'fa-truck', colorClass: 'bg-indigo-50 text-[#1d236e] border-indigo-200', label: r.tipeKendaraan || '-' };
  const hasPhoto = Boolean(r.fotoMasuk && String(r.fotoMasuk).startsWith('data:image'));

  modal.innerHTML = `
    <div class="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-[fadeIn_0.18s_ease-out]" onclick="event.stopPropagation()">
      <!-- Header Modal -->
      <div class="px-5 py-4 bg-gradient-to-r from-[#1d236e] via-[#1a3a8f] to-[#0077d8] text-white flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <i class="fa-solid fa-camera-retro text-lg"></i>
          </div>
          <div class="min-w-0">
            <div class="text-[10px] font-extrabold uppercase tracking-wider text-sky-200">Dokumentasi Kedatangan Armada</div>
            <h3 class="text-sm sm:text-base font-extrabold truncate">Bukti Foto Gate-In • #${r.noAntrian} (${oxyEscapeHtml(r.noPolisi)})</h3>
          </div>
        </div>
        <button type="button" onclick="closeGateInOnlyPhotoModal()"
          class="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition shrink-0">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <!-- Body Modal -->
      <div class="p-4 sm:p-5 space-y-4 max-h-[82vh] overflow-y-auto">
        <!-- Info Ringkas Armada & Timestamp Pertama -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/90 text-xs">
          <div>
            <span class="text-[10px] font-bold uppercase text-slate-400 block">Armada & Supplier</span>
            <div class="font-extrabold text-slate-800 mt-0.5 flex items-center gap-1.5 flex-wrap">
              <span class="font-mono">${oxyEscapeHtml(r.noPolisi)}</span>
              <span class="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md border ${vBadge.colorClass}">
                <i class="fa-solid ${vBadge.icon}"></i> ${vBadge.label}
              </span>
            </div>
            <div class="text-[11px] font-bold text-[#0077d8] mt-0.5 truncate">${oxyEscapeHtml(getSupplierDisplayWithSequence(r))}</div>
          </div>
          <div>
            <span class="text-[10px] font-bold uppercase text-slate-400 block">Timestamp Gate-In Pertama (Terkunci)</span>
            <div class="font-mono font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5 mt-0.5">
              <i class="fa-solid fa-lock text-[10px]"></i>
              <span>${r.waktuMasuk || '-'}</span>
            </div>
            <div class="text-[11px] text-slate-600 mt-1">
              PIC Security Gate-In: <strong class="text-[#1d236e] uppercase">${r.securityMasuk || '-'}</strong>
            </div>
          </div>
        </div>

        <!-- Preview Foto Gate-In -->
        <div class="rounded-2xl overflow-hidden border-2 border-slate-200 bg-slate-900 relative flex items-center justify-center min-h-[240px] max-h-[380px]">
          ${hasPhoto
            ? `<img id="gateInModalImgPreview" src="${oxyEscapeHtml(r.fotoMasuk)}" alt="Foto Gate-In ${oxyEscapeHtml(r.noPolisi)}" class="w-full h-full max-h-[376px] object-contain cursor-zoom-in" onclick="openFullscreenImage('${oxyEscapeJsAttr(r.id)}', 'masuk')" />`
            : `<div class="py-12 px-4 text-center text-slate-400 text-xs">
                <i class="fa-regular fa-image text-3xl mb-2 block text-slate-500"></i>
                Belum ada foto dokumentasi Gate-In untuk armada ini.
              </div>`
          }
        </div>

        <!-- Panel Ulang Foto Gate-In (Khusus Superuser, Komandan Security, atau PIC Security Gate-In) -->
        ${canRetake ? `
          <div class="p-3.5 rounded-2xl bg-indigo-50/80 border border-indigo-200 space-y-2.5">
            <div class="flex items-start justify-between gap-2">
              <div>
                <div class="text-xs font-extrabold text-[#1d236e] flex items-center gap-1.5">
                  <i class="fa-solid fa-camera-rotate text-[#0077d8]"></i>
                  <span>Fitur Ambil Ulang Foto Gate-In</span>
                </div>
                <p class="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                  Anda memiliki akses sebagai <strong>${currentUser ? currentUser.role : 'Petugas'}</strong> untuk memperbarui foto Gate-In. Timestamp pertama (<strong class="font-mono text-emerald-700">${r.waktuMasuk || '-'}</strong>) tetap dipertahankan dan tidak akan berubah.
                </p>
              </div>
            </div>
            <input type="file" id="retakeGateInCameraInput" accept="image/*" capture="environment" class="hidden" onchange="handleRetakeGateInPhotoFile(event, '${oxyEscapeJsAttr(r.id)}')" />
            <input type="file" id="retakeGateInGalleryInput" accept="image/*" class="hidden" onchange="handleRetakeGateInPhotoFile(event, '${oxyEscapeJsAttr(r.id)}')" />
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <button type="button" onclick="const el = document.getElementById('retakeGateInCameraInput'); if (el) el.click();"
                class="bg-[#1d236e] hover:bg-indigo-900 text-white text-xs font-extrabold py-2.5 px-3.5 rounded-xl transition flex items-center justify-center gap-2 shadow-xs cursor-pointer">
                <i class="fa-solid fa-camera"></i> Foto Ulang via Kamera
              </button>
              <button type="button" onclick="const el = document.getElementById('retakeGateInGalleryInput'); if (el) el.click();"
                class="bg-white hover:bg-slate-100 text-[#1d236e] border border-indigo-300 text-xs font-extrabold py-2.5 px-3.5 rounded-xl transition flex items-center justify-center gap-2 shadow-2xs cursor-pointer">
                <i class="fa-solid fa-folder-open text-[#0077d8]"></i> Pilih Ulang dari Galeri
              </button>
            </div>
          </div>
        ` : ''}
      </div>

      <!-- Footer Modal -->
      <div class="px-5 py-3.5 bg-slate-50 border-t border-slate-200/80 flex items-center justify-end gap-2">
        <button type="button" onclick="closeGateInOnlyPhotoModal()"
          class="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-extrabold transition cursor-pointer">
          Tutup
        </button>
      </div>
    </div>
  `;

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeGateInOnlyPhotoModal() {
  const modal = document.getElementById('gateInOnlyPhotoModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function handleRetakeGateInPhotoFile(event, recordId) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  const r = findRecordByIdRobust(recordId);
  if (!r) return;
  if (!canCurrentUserRetakeGateInPhoto(r)) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin untuk mengedit / mengambil ulang foto antrian pada Role Management!');
    event.target.value = '';
    return;
  }

  // Gunakan timestamp pertama r.waktuMasuk tanpa mengubahnya!
  const originalTimestamp = r.waktuMasuk || formatDateTimeFull(new Date());
  const reader = new FileReader();

  reader.onload = function (e) {
    const img = new Image();
    img.onload = async function () {
      const watermarkedBase64 = applyWatermarkToImage(img, originalTimestamp, 'GATE-MASUK');
      r.fotoMasuk = watermarkedBase64;
      r.hasFotoMasuk = true;
      // r.waktuMasuk sengaja TIDAK diubah agar timestamp pertama tetap utuh
      r.updatedAtMs = Date.now();

      await saveRecordToDB(r);
      await openGateInOnlyPhotoModal(r.id);

      if (typeof showInteractiveActionNotification === 'function') {
        showInteractiveActionNotification({
          type: 'success',
          title: 'Foto Gate-In Berhasil Diperbarui!',
          subtitle: `Antrian #${r.noAntrian} • ${r.noPolisi}`,
          message: `Foto dokumentasi Gate-In untuk armada ${r.noPolisi} berhasil diganti tanpa mengubah timestamp kedatangan pertama.`,
          metaItems: [
            { icon: 'fa-clock', label: 'Timestamp Tetap', value: originalTimestamp },
            { icon: 'fa-user-shield', label: 'Diperbarui Oleh', value: currentUser ? currentUser.fullName : 'Petugas' }
          ]
        });
      }
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

// Modal Interaktif Pilihan Gate-Out atau Tolak Armada dari Kartu Armada Aktif
function openGateOutOrRejectChoiceModal(recordId) {
  const r = findRecordByIdRobust(recordId);
  if (!r) return;

  let modal = document.getElementById('gateOutOrRejectChoiceModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'gateOutOrRejectChoiceModal';
    modal.className = 'fixed inset-0 z-[120] hidden items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md';
    modal.onclick = function (e) {
      if (e.target === modal) closeGateOutOrRejectChoiceModal();
    };
    document.body.appendChild(modal);
  }

  const unlStat = getEffectiveUnloadingStatus(r);
  const vBadge = typeof getVehicleTypeBadgeInfo === 'function'
    ? getVehicleTypeBadgeInfo(r.tipeKendaraan)
    : { icon: 'fa-truck', colorClass: 'bg-indigo-50 text-[#1d236e] border-indigo-200', label: r.tipeKendaraan || '-' };

  modal.innerHTML = `
    <div class="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-[fadeIn_0.18s_ease-out]" onclick="event.stopPropagation()">
      <div class="px-5 py-4 bg-gradient-to-r from-[#1d236e] to-[#0077d8] text-white flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center">
            <i class="fa-solid fa-right-from-bracket"></i>
          </div>
          <div>
            <div class="text-[10px] font-extrabold uppercase tracking-wider text-sky-200">Tindak Lanjut Armada Aktif</div>
            <h3 class="text-sm font-extrabold">Pilih Aksi Penyelesaian Armada</h3>
          </div>
        </div>
        <button type="button" onclick="closeGateOutOrRejectChoiceModal()" class="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <div class="p-5 space-y-4">
        <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
          <div class="flex items-center justify-between gap-2">
            <span class="font-mono font-extrabold text-xs px-2.5 py-0.5 rounded-full bg-[#1d236e] text-white">#${r.noAntrian}</span>
            <span class="inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-lg border ${vBadge.colorClass}">
              <i class="fa-solid ${vBadge.icon}"></i> ${vBadge.label}
            </span>
          </div>
          <div class="font-mono font-extrabold text-base text-slate-900 pt-1">${oxyEscapeHtml(r.noPolisi)}</div>
          <div class="text-xs font-bold text-[#0077d8]">${oxyEscapeHtml(getSupplierDisplayWithSequence(r))}</div>
          <div class="text-[11px] text-slate-600 pt-1 flex items-center justify-between border-t border-slate-200/70 mt-1.5">
            <span>Status Bongkar:</span>
            <strong class="text-slate-800">${unlStat}</strong>
          </div>
        </div>

        <div class="space-y-2.5">
          <button type="button" onclick="closeGateOutOrRejectChoiceModal(); selectPendingForCheckout('${oxyEscapeJsAttr(r.id)}', 'Keluar')"
            class="w-full p-3.5 rounded-2xl border-2 border-emerald-500/80 bg-emerald-50/70 hover:bg-emerald-100/80 text-left transition flex items-center justify-between gap-3 group cursor-pointer shadow-2xs">
            <div class="flex items-center gap-3">
              <div class="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center text-base shadow-xs group-hover:scale-105 transition">
                <i class="fa-solid fa-truck-arrow-right"></i>
              </div>
              <div>
                <div class="text-xs sm:text-sm font-extrabold text-emerald-950">Proses Gate-Out (Keluar Gudang)</div>
                <div class="text-[11px] text-emerald-800 mt-0.5">Armada selesai proses dan keluar dari area gudang</div>
              </div>
            </div>
            <i class="fa-solid fa-chevron-right text-emerald-700 group-hover:translate-x-1 transition"></i>
          </button>

          <button type="button" onclick="closeGateOutOrRejectChoiceModal(); selectPendingForCheckout('${oxyEscapeJsAttr(r.id)}', 'Tolak')"
            class="w-full p-3.5 rounded-2xl border-2 border-rose-400/80 bg-rose-50/70 hover:bg-rose-100/80 text-left transition flex items-center justify-between gap-3 group cursor-pointer shadow-2xs">
            <div class="flex items-center gap-3">
              <div class="w-11 h-11 rounded-2xl bg-rose-600 text-white flex items-center justify-center text-base shadow-xs group-hover:scale-105 transition">
                <i class="fa-solid fa-ban"></i>
              </div>
              <div>
                <div class="text-xs sm:text-sm font-extrabold text-rose-950">Tolak Armada (Rejected)</div>
                <div class="text-[11px] text-rose-800 mt-0.5">Armada ditolak dengan pencatatan alasan penolakan & bukti foto</div>
              </div>
            </div>
            <i class="fa-solid fa-chevron-right text-rose-700 group-hover:translate-x-1 transition"></i>
          </button>
        </div>
      </div>

      <div class="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
        <button type="button" onclick="closeGateOutOrRejectChoiceModal()"
          class="px-4 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold transition cursor-pointer">
          Batal
        </button>
      </div>
    </div>
  `;

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeGateOutOrRejectChoiceModal() {
  const modal = document.getElementById('gateOutOrRejectChoiceModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function renderSidePendingList() {
  const container = getEl('sidePendingList');
  const pendingList = activeRecordsCache || allRecords.filter(r => r.status === 'Masuk');

  const navBadge = getEl('navBadgePending');
  if (navBadge) navBadge.textContent = pendingList.length;
  if (typeof updateNavBadgeBaInbound === 'function') updateNavBadgeBaInbound();
  const sideCount = getEl('sideActiveCount');
  if (sideCount) sideCount.textContent = `${pendingList.length} Armada`;

  if (!container) return;

  if (pendingList.length === 0) {
    container.innerHTML = `
      <div class="col-span-full w-full h-full flex-1 min-h-[380px] lg:min-h-full py-16 flex flex-col items-center justify-center text-center text-xs text-slate-400 bg-[#f8fbff] rounded-2xl border-2 border-dashed border-[#d0e2f5]">
        <div class="w-16 h-16 rounded-2xl bg-[#e0f2fe] text-[#0077d8] flex items-center justify-center text-3xl mb-3 shadow-2xs">
          <i class="fa-solid fa-truck-ramp-box"></i>
        </div>
        <span class="font-extrabold text-sm sm:text-base text-[#1d236e] block">Belum Ada Armada Aktif di Area Gudang</span>
        <span class="text-xs text-slate-500 mt-1 block max-w-md">Armada yang baru melakukan Gate-In akan otomatis tampil secara real-time di daftar ini.</span>
      </div>
    `;
    return;
  }

  const canCheckout = canCurrentUserActionGateInOut();
  const canEdit = canCurrentUserEditActiveVehicle();

  container.innerHTML = pendingList.map(r => {
    const sla = typeof calculateSlaStatus === 'function'
      ? calculateSlaStatus(r)
      : { durationText: '-', label: 'AKTIF', badgeClass: 'bg-sky-100 text-sky-800', cardBorder: 'border-slate-200' };
    const slaAnt = typeof calculateSlaAntrianStatus === 'function'
      ? calculateSlaAntrianStatus(r)
      : { durationText: '-', code: '-', isRunning: false };
    const unlStat = getEffectiveUnloadingStatus(r);
    const secGateIn = r.securityMasuk || '-';
    const suppWithSeq = getSupplierDisplayWithSequence(r);
    const vBadge = typeof getVehicleTypeBadgeInfo === 'function'
      ? getVehicleTypeBadgeInfo(r.tipeKendaraan)
      : { icon: 'fa-truck', colorClass: 'bg-indigo-50 text-[#1d236e] border-indigo-200', label: r.tipeKendaraan || '-' };

    let unlBadge = `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 font-bold text-[10px]"><i class="fa-solid fa-hourglass-start text-slate-400"></i> ${unlStat}</span>`;
    if (unlStat.includes('Selesai Lengkap')) {
      unlBadge = `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 font-bold text-[10px]"><i class="fa-solid fa-file-circle-check text-teal-600"></i> ${unlStat}</span>`;
    } else if (unlStat === 'Finish Unloading QC') {
      unlBadge = `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px]"><i class="fa-solid fa-circle-check text-emerald-600"></i> ${unlStat}</span>`;
    } else if (unlStat === 'Sedang Dibongkar') {
      unlBadge = `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[10px]"><i class="fa-solid fa-people-carry-box text-amber-600"></i> ${unlStat}</span>`;
    }

    const cleanWa = String(r.noHpDriver || '').replace(/\D/g, '');
    const waHref = cleanWa ? `https://wa.me/${cleanWa.startsWith('0') ? '62' + cleanWa.slice(1) : cleanWa}` : '';

    return `
      <div class="oxy-interactive-card group p-4 rounded-2xl bg-white border-2 ${sla.cardBorder || 'border-slate-200/90'} hover:border-[#0077d8] hover:shadow-lg transition-all duration-200 flex flex-col justify-between space-y-3 relative overflow-hidden">
        <div class="space-y-2.5">
          <!-- Baris Header Kartu: Antrian, Plat Nomor, Icon Tipe Kendaraan Dinamis & Badge SLA -->
          <div class="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-mono font-extrabold text-xs px-2.5 py-1 rounded-full bg-gradient-to-r from-[#1d236e] to-[#0077d8] text-white shadow-2xs">#${r.noAntrian}</span>
              <span class="font-mono font-extrabold text-sm text-slate-900 bg-slate-50 border border-slate-200 px-2.5 py-0.5 rounded-lg tracking-tight">${oxyEscapeHtml(r.noPolisi)}</span>
              <span class="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-lg border shadow-2xs ${vBadge.colorClass}" title="Tipe Armada: ${vBadge.label}">
                <i class="fa-solid ${vBadge.icon}"></i>
                <span>${vBadge.label}</span>
              </span>
            </div>
            <span class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${sla.badgeClass} shadow-2xs">${sla.label}</span>
          </div>

          <!-- Nama Supplier & Brand -->
          <div class="bg-gradient-to-r from-sky-50/70 to-indigo-50/40 px-3 py-2 rounded-xl border border-sky-100/80">
            <div class="text-xs sm:text-[13px] font-extrabold text-[#0077d8] uppercase leading-snug flex items-center gap-1.5">
              <i class="fa-solid fa-building-circle-check text-[#1d236e] text-[11px]"></i>
              <span>${suppWithSeq}</span>
            </div>
            ${(r.namaBrand && r.namaBrand !== '-') ? `
              <div class="text-[11px] text-slate-600 mt-0.5 flex items-center gap-1">
                <i class="fa-solid fa-tag text-amber-500 text-[10px]"></i>
                <span>Brand: <strong class="text-slate-800">${oxyEscapeHtml(r.namaBrand)}</strong></span>
              </div>
            ` : ''}
          </div>

          <!-- Grid Detail: Driver & WA, Status Bongkar, Durasi Live, serta Security Gate-In -->
          <div class="grid grid-cols-2 gap-2.5 pt-1 text-[11px] text-slate-600">
            <div class="p-2.5 rounded-xl bg-slate-50/80 border border-slate-100">
              <span class="text-slate-400 font-bold uppercase block text-[9px] tracking-wider">Driver & Kontak WA</span>
              <div class="font-bold text-slate-800 flex items-center gap-1.5 mt-0.5">
                <i class="fa-solid fa-id-card-clip text-indigo-500 text-[10px]"></i>
                <span class="truncate">${oxyEscapeHtml(r.namaDriver || '-')}</span>
              </div>
              ${waHref
                ? `<a href="${waHref}" target="_blank" rel="noopener"
                    class="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-mono font-bold text-[10px] transition">
                    <i class="fa-brands fa-whatsapp text-emerald-600"></i> ${oxyEscapeHtml(r.noHpDriver)}
                  </a>`
                : `<span class="font-mono text-[10px] text-slate-500">${oxyEscapeHtml(r.noHpDriver || '-')}</span>`
              }
            </div>

            <div class="p-2.5 rounded-xl bg-slate-50/80 border border-slate-100">
              <span class="text-slate-400 font-bold uppercase block text-[9px] tracking-wider">Progres & Durasi SLA</span>
              <div class="mt-0.5">${unlBadge}</div>
              <div class="mt-1.5 font-mono text-[10px] sm:text-[11px] text-slate-700 flex flex-wrap items-center gap-x-2">
                <span>Antri: <strong ${slaAnt.isRunning ? `data-live-antrian-timer="${oxyEscapeJsAttr(r.id)}"` : ''}>${slaAnt.durationText}</strong></span>
                <span>&bull; Total: <strong class="text-[#1d236e]" data-live-timer="${oxyEscapeJsAttr(r.id)}">${sla.durationText}</strong></span>
              </div>
            </div>

            <!-- Panel Waktu Gate-In & Nama Security Gate-In -->
            <div class="col-span-2 bg-slate-50/95 p-2.5 rounded-xl border border-slate-200/90 flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-1.5">
                <span class="px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 font-extrabold text-[10px] uppercase"><i class="fa-solid fa-clock mr-1"></i>Gate-In</span>
                <strong class="font-mono text-xs text-slate-800">${r.waktuMasuk || '-'}</strong>
              </div>
              <div class="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs text-[11px]">
                <i class="fa-solid fa-user-shield text-[#0077d8] text-[10px]"></i>
                <span class="text-slate-500 font-semibold">PIC Gate-In:</span>
                <strong class="text-[#1d236e] uppercase">${secGateIn}</strong>
              </div>
            </div>
          </div>
        </div>

        <!-- Baris Tombol Aksi Interaktif -->
        <div class="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
          <button type="button" onclick="openGateInOnlyPhotoModal('${oxyEscapeJsAttr(r.id)}')"
            class="bg-indigo-50 hover:bg-indigo-100 text-[#1d236e] border border-indigo-200 text-[11px] font-extrabold px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
            title="Lihat Bukti Foto Gate-In">
            <i class="fa-solid fa-camera text-[#0077d8]"></i> Bukti Foto Gate-In
          </button>

          <div class="flex items-center gap-2 ml-auto">
            ${canEdit ? `
              <button type="button" onclick="openEditActiveVehicleModal('${oxyEscapeJsAttr(r.id)}')"
                class="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer">
                <i class="fa-solid fa-pen-to-square text-[#0077d8]"></i> Edit Data
              </button>
            ` : ''}
            ${canCheckout ? `
              <button type="button" onclick="openGateOutOrRejectChoiceModal('${oxyEscapeJsAttr(r.id)}')"
                class="bg-gradient-to-r from-[#1d236e] to-[#0077d8] hover:from-[#151a54] hover:to-[#0062b3] text-white text-xs font-extrabold px-3.5 py-1.5 rounded-xl transition flex items-center gap-1.5 shadow-xs cursor-pointer">
                <i class="fa-solid fa-right-from-bracket"></i> Proses Gate-Out / Tolak
              </button>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function selectPendingForCheckout(recordId, targetMode = 'Keluar') {
  selectedPendingVehicleId = recordId;
  if (typeof window !== 'undefined' && window.innerWidth >= 1024 && typeof openInboundInputModal === 'function') {
    openInboundInputModal(true);
  } else {
    switchTab('input');
  }
  const statusEl = getEl('inputStatus');
  if (statusEl) {
    statusEl.value = targetMode === 'Tolak' ? 'Tolak' : 'Keluar';
    handleStatusChange();
  }
  const selectEl = getEl('inputNoPolisiSelect');
  if (selectEl) {
    selectEl.value = recordId;
    handlePendingVehicleSelect();
  }
  if (targetMode === 'Tolak') {
    setTimeout(() => {
      const catEl = getEl('inputCatatanTolak');
      if (catEl) catEl.focus();
    }, 150);
  }
}

function populateEditActiveSupplierScheduleDropdown(record) {
  const select = getEl('editActiveSupplierScheduleSelect');
  const badge = getEl('badgeEditActiveScheduleCount');
  const wrapCustom = getEl('wrapEditActiveCustomSupplierInput');
  const customInput = getEl('editActiveNamaSupplierCustom');
  const hiddenSupp = getEl('editActiveNamaSupplier');
  const hiddenSchedId = getEl('editActiveLinkedScheduleId');
  if (!select) return;

  const targetDate = (record && record.tanggal) ? record.tanggal : (typeof getTodayDateStr === 'function' ? getTodayDateStr() : '');
  const allScheds = typeof window.getScheduleInboundRecords === 'function'
    ? window.getScheduleInboundRecords()
    : (typeof scheduleInboundRecords !== 'undefined' ? scheduleInboundRecords : []);

  // Filter jadwal sesuai tanggal kedatangan armada
  let schedList = (Array.isArray(allScheds) ? allScheds : []).filter(item => item && String(item.tanggalKedatangan || '').trim() === targetDate);

  // Jika armada sebelumnya sudah terhubung dengan scheduleId tertentu yang belum ada di daftar tanggal ini, sertakan juga
  if (record && record.scheduleId && !schedList.some(s => String(s.id) === String(record.scheduleId))) {
    const linkedSched = (Array.isArray(allScheds) ? allScheds : []).find(s => String(s.id) === String(record.scheduleId));
    if (linkedSched) schedList.unshift(linkedSched);
  }

  if (badge) {
    badge.textContent = `${schedList.length} Jadwal Hari Ini`;
  }

  let optionsHtml = `<option value="">-- PILIH SUPPLIER DARI JADWAL HARI INI (${schedList.length} JADWAL) --</option>`;
  schedList.forEach(sch => {
    const brandStr = sch.namaBrand && sch.namaBrand !== '-' ? ` [${sch.namaBrand}]` : '';
    const pcsStr = sch.qtyPcs ? ` (${Number(sch.qtyPcs).toLocaleString('id-ID')} Pcs)` : '';
    const stStr = sch.status ? ` • ${sch.status}` : '';
    const safeSupplier = oxyEscapeHtml(sch.namaPtSupplier);
    const safeBrand = oxyEscapeHtml(sch.namaBrand);
    optionsHtml += `<option value="${sch.id}" data-supplier="${safeSupplier}" data-brand="${safeBrand}">${oxyEscapeHtml(sch.namaPtSupplier)}${oxyEscapeHtml(brandStr)}${pcsStr}${stStr}</option>`;
  });
  optionsHtml += `<option value="__OUT_OF_SCHEDULE__">⚠️ SUPPLIER DILUAR JADWAL</option>`;
  select.innerHTML = optionsHtml;

  const currentSupplier = (record && record.namaSupplier) ? String(record.namaSupplier).trim().toUpperCase() : '';
  const currentSchedId = (record && record.scheduleId) ? String(record.scheduleId).trim() : '';

  // Cek apakah armada saat ini terhubung ke salah satu jadwal
  const matchedSchedById = currentSchedId ? schedList.find(s => String(s.id) === currentSchedId) : null;
  const matchedSchedByName = !matchedSchedById && currentSupplier
    ? schedList.find(s => String(s.namaPtSupplier || '').trim().toUpperCase() === currentSupplier)
    : null;

  const matchedSched = matchedSchedById || matchedSchedByName;

  if (matchedSched) {
    select.value = String(matchedSched.id);
    if (wrapCustom) wrapCustom.classList.add('hidden');
    if (customInput) customInput.value = '';
    if (hiddenSchedId) hiddenSchedId.value = String(matchedSched.id);
    if (hiddenSupp) hiddenSupp.value = (matchedSched.namaPtSupplier || currentSupplier).toUpperCase();
  } else {
    // Supplier diluar jadwal
    select.value = '__OUT_OF_SCHEDULE__';
    if (wrapCustom) wrapCustom.classList.remove('hidden');
    if (customInput) customInput.value = currentSupplier;
    if (hiddenSchedId) hiddenSchedId.value = '';
    if (hiddenSupp) hiddenSupp.value = currentSupplier;
  }
}

function handleEditActiveSupplierScheduleSelect(selectedVal) {
  const select = getEl('editActiveSupplierScheduleSelect');
  const wrapCustom = getEl('wrapEditActiveCustomSupplierInput');
  const customInput = getEl('editActiveNamaSupplierCustom');
  const hiddenSupp = getEl('editActiveNamaSupplier');
  const hiddenSchedId = getEl('editActiveLinkedScheduleId');

  if (selectedVal === '__OUT_OF_SCHEDULE__') {
    if (wrapCustom) wrapCustom.classList.remove('hidden');
    if (hiddenSchedId) hiddenSchedId.value = '';
    if (customInput) {
      customInput.focus();
      if (hiddenSupp) hiddenSupp.value = customInput.value.trim().toUpperCase();
    }
  } else if (selectedVal) {
    if (wrapCustom) wrapCustom.classList.add('hidden');
    const opt = select ? select.options[select.selectedIndex] : null;
    const suppName = opt ? (opt.getAttribute('data-supplier') || '') : '';
    if (hiddenSupp) hiddenSupp.value = suppName.toUpperCase();
    if (hiddenSchedId) hiddenSchedId.value = selectedVal;
    if (customInput) customInput.value = suppName.toUpperCase();
  } else {
    if (wrapCustom) wrapCustom.classList.add('hidden');
    if (hiddenSupp) hiddenSupp.value = '';
    if (hiddenSchedId) hiddenSchedId.value = '';
    if (customInput) customInput.value = '';
  }
}

function handleEditActiveCustomSupplierInput(val) {
  const hiddenSupp = getEl('editActiveNamaSupplier');
  if (hiddenSupp) hiddenSupp.value = String(val || '').trim().toUpperCase();
}

function openEditActiveVehicleModal(recordId) {
  if (!canCurrentUserEditActiveVehicle()) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin untuk mengedit data armada aktif!');
    return;
  }
  const r = findRecordByIdRobust(recordId);
  if (!r || r.status !== 'Masuk') {
    alert('Hanya armada yang masih berstatus Masuk (Aktif) yang dapat direvisi!');
    return;
  }

  if (getEl('editActiveVehicleId')) getEl('editActiveVehicleId').value = r.id;
  if (getEl('editActiveNoAntrian')) getEl('editActiveNoAntrian').value = r.noAntrian || '-';
  if (getEl('editActiveNoPolisi')) getEl('editActiveNoPolisi').value = r.noPolisi || '';
  if (getEl('editActiveTipeKendaraan')) getEl('editActiveTipeKendaraan').value = r.tipeKendaraan || 'CDD (DOUBLE)';
  if (getEl('editActiveNamaDriver')) getEl('editActiveNamaDriver').value = r.namaDriver || '';
  if (getEl('editActiveNoHpDriver')) getEl('editActiveNoHpDriver').value = r.noHpDriver || '';
  if (getEl('editActiveSecurityName')) getEl('editActiveSecurityName').value = r.securityMasuk || '-';

  // Isi dropdown nama supplier mengikuti alur Input Antrian Inbound
  populateEditActiveSupplierScheduleDropdown(r);

  const m = getEl('editActiveVehicleModal');
  if (m) {
    m.classList.remove('hidden');
    m.classList.add('flex');
  }
}

function closeEditActiveVehicleModal() {
  const m = getEl('editActiveVehicleModal');
  if (m) {
    m.classList.add('hidden');
    m.classList.remove('flex');
  }
}

async function handleSaveEditedActiveVehicle(e) {
  e.preventDefault();
  if (!canCurrentUserEditActiveVehicle()) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin untuk mengedit data armada aktif!');
    return;
  }

  const recId = getEl('editActiveVehicleId').value;
  const r = findRecordByIdRobust(recId);
  if (!r || r.status !== 'Masuk') {
    alert('Armada sudah tidak aktif!');
    closeEditActiveVehicleModal();
    return;
  }

  const noPolisi = (getEl('editActiveNoPolisi')?.value || '').trim().toUpperCase();
  const tipe = (getEl('editActiveTipeKendaraan')?.value || '').trim().toUpperCase();
  const driver = (getEl('editActiveNamaDriver')?.value || '').trim().toUpperCase();
  const hp = (getEl('editActiveNoHpDriver')?.value || '').trim().toUpperCase();

  const schedSelectVal = getEl('editActiveSupplierScheduleSelect')?.value || '';
  const hiddenSupp = (getEl('editActiveNamaSupplier')?.value || '').trim().toUpperCase();
  const customSupp = (getEl('editActiveNamaSupplierCustom')?.value || '').trim().toUpperCase();
  const supplier = (schedSelectVal === '__OUT_OF_SCHEDULE__' ? customSupp : (hiddenSupp || customSupp)).trim().toUpperCase();
  const linkedSchedId = schedSelectVal === '__OUT_OF_SCHEDULE__' ? '' : (getEl('editActiveLinkedScheduleId')?.value || '').trim();

  if (!noPolisi || !tipe || !driver || !hp || !supplier) {
    alert('Harap lengkapi seluruh kolom yang bertanda bintang (*), termasuk Nomor Polisi, Tipe Kendaraan, Driver, No HP, dan Nama Supplier!');
    return;
  }

  const prevSchedId = r.scheduleId || '';

  // Nomor antrian TIDAK DIUBAH (r.noAntrian tetap dipertahankan)
  r.noPolisi = noPolisi;
  r.tipeKendaraan = tipe;
  r.namaDriver = driver;
  r.noHpDriver = hp;
  r.namaSupplier = supplier;
  r.scheduleId = linkedSchedId;
  r.updatedAtMs = Date.now();

  // Jika terhubung ke jadwal baru dan brand jadwal ada, perbarui r.namaBrand jika sebelumnya kosong/-
  if (linkedSchedId && (!r.namaBrand || r.namaBrand === '-')) {
    const allScheds = typeof window.getScheduleInboundRecords === 'function' ? window.getScheduleInboundRecords() : [];
    const targetSched = (allScheds || []).find(s => String(s.id) === linkedSchedId);
    if (targetSched && targetSched.namaBrand && targetSched.namaBrand !== '-') {
      r.namaBrand = targetSched.namaBrand;
    }
  }

  await saveRecordToDB(r, { includePhotos: false });

  // Sinkronisasi status jadwal di DB 9
  if (prevSchedId && prevSchedId !== linkedSchedId && typeof window.updateScheduleInboundStatus === 'function') {
    window.updateScheduleInboundStatus(prevSchedId, 'Belum Datang', {
      noAntrian: '',
      noPolisi: '',
      driver: '',
      waktuMasuk: '',
      inbRecordId: ''
    }).catch(err => console.warn('[Edit-Vehicle] Gagal reset schedule lama:', err));
  }

  if (linkedSchedId && typeof window.updateScheduleInboundStatus === 'function') {
    window.updateScheduleInboundStatus(linkedSchedId, 'Sudah di Gudang', {
      noAntrian: r.noAntrian,
      noPolisi: r.noPolisi,
      driver: r.namaDriver,
      waktuMasuk: r.waktuMasuk,
      inbRecordId: r.id
    }).catch(err => console.warn('[Edit-Vehicle] Gagal sinkron schedule baru:', err));
  }

  closeEditActiveVehicleModal();

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'UPDATE_VEHICLE',
      title: 'Update Data Armada',
      message: `Data armada #${r.noAntrian} diperbarui: ${r.noPolisi} (${r.tipeKendaraan} - ${r.namaSupplier}).`,
      icon: 'fa-truck-ramp-box',
      badgeClass: 'bg-indigo-100 text-indigo-800',
      recordId: r.id
    });
  }

  if (typeof showInteractiveActionNotification === 'function') {
    showInteractiveActionNotification({
      type: 'success',
      title: 'Data Armada Aktif Diperbarui',
      subtitle: `Antrian #${r.noAntrian} • ${r.noPolisi}`,
      message: `Revisi informasi armada #${r.noAntrian} (${r.noPolisi}) telah disimpan dan disinkronkan.`,
      metaItems: [
        { icon: 'fa-hashtag', label: 'No. Antrian', value: `#${r.noAntrian}` },
        { icon: 'fa-truck', label: 'Armada', value: `${r.noPolisi} (${r.tipeKendaraan})` },
        { icon: 'fa-industry', label: 'Supplier', value: r.namaSupplier }
      ]
    });
  }

  if (typeof updateUIState === 'function') {
    updateUIState(true);
  }
}

if (typeof window !== 'undefined') {
  window.populateEditActiveSupplierScheduleDropdown = populateEditActiveSupplierScheduleDropdown;
  window.handleEditActiveSupplierScheduleSelect = handleEditActiveSupplierScheduleSelect;
  window.handleEditActiveCustomSupplierInput = handleEditActiveCustomSupplierInput;
  window.openEditActiveVehicleModal = openEditActiveVehicleModal;
  window.closeEditActiveVehicleModal = closeEditActiveVehicleModal;
  window.handleSaveEditedActiveVehicle = handleSaveEditedActiveVehicle;
}

// ============================================================================
// 4. MENU PROSES BONGKAR DENGAN 1-BAR DROPDOWN FILTER CHECKBOX & ROLE PRESET
// ============================================================================
function toggleUnloadingStatusDropdownBar(eventOrForceClose = false) {
  if (eventOrForceClose && typeof eventOrForceClose.stopPropagation === 'function') {
    eventOrForceClose.stopPropagation();
  }
  const forceClose = eventOrForceClose === true;
  const panel = getEl('unloadingChecklistDropdownPanel');
  const checklist = getEl('unloadingProgressChecklist');
  const chevron = getEl('unloadingDropdownChevronIcon');
  if (!panel) return;
  if (checklist) checklist.classList.remove('hidden');
  const willOpen = forceClose ? false : panel.classList.contains('hidden');
  panel.classList.toggle('hidden', !willOpen);
  if (chevron) {
    chevron.className = `fa-solid ${willOpen ? 'fa-chevron-up' : 'fa-chevron-down'} text-[11px] text-[#1d236e] transition-transform duration-200`;
  }
}

document.addEventListener('click', (e) => {
  const wrap = document.getElementById('unloadingFilterBarDropdownWrapper');
  const panel = document.getElementById('unloadingChecklistDropdownPanel');
  if (wrap && panel && !panel.classList.contains('hidden')) {
    if (!wrap.contains(e.target)) {
      toggleUnloadingStatusDropdownBar(true);
    }
  }
});

function handleUnloadingDateFilterChange() {
  const modeEl = getEl('unloadingDateMode');
  const today = getTodayDateStr();
  if (!modeEl) return;
  const mode = modeEl.value;

  const subBar = getEl('unloadingDateSubBar');
  const customWrap = getEl('unloadingCustomDateWrap');
  const rangeWrap = getEl('unloadingDateRangeWrap');
  const customEl = getEl('unloadingCustomDate');

  if (mode === 'CUSTOM_DATE') {
    if (subBar) subBar.classList.remove('hidden');
    if (customWrap) customWrap.classList.remove('hidden');
    if (rangeWrap) rangeWrap.classList.add('hidden');
    if (customEl && !customEl.value) customEl.value = today;
  } else if (mode === 'DATE_RANGE') {
    if (subBar) subBar.classList.remove('hidden');
    if (customWrap) customWrap.classList.add('hidden');
    if (rangeWrap) rangeWrap.classList.remove('hidden');
  } else {
    if (subBar) subBar.classList.add('hidden');
    if (customWrap) customWrap.classList.add('hidden');
    if (rangeWrap) rangeWrap.classList.add('hidden');
  }

  renderUnloadingSection();
}

// Mengambil daftar value checkbox progress bongkar yang sedang dicentang
function getSelectedUnloadingStatusCriteria() {
  const checks = document.querySelectorAll('#unloadingProgressChecklist input[name="unloadingStatusCheck"]:checked');
  return Array.from(checks).map(c => c.value);
}

// Memperbarui tampilan visual kartu checkbox, ringkasan 1-bar dropdown & badge jumlah filter aktif
function updateUnloadingProgressChecklistUI() {
  const checklist = getEl('unloadingProgressChecklist');
  if (checklist) checklist.classList.remove('hidden');
  const allChecks = document.querySelectorAll('#unloadingProgressChecklist input[name="unloadingStatusCheck"]');
  if (!allChecks || allChecks.length === 0) return;

  const labelMap = {
    'MENUNGGU_BONGKAR': 'Menunggu Bongkar QC',
    'SEDANG_DIBONGKAR': 'Sedang Dibongkar',
    'FINISH_UNLOADING_QC': 'Finish Unloading QC',
    'PENDING_SJ': 'Pending SJ/DO/PO Belum Upload',
    'SELESAI_LENGKAP': 'Selesai Lengkap'
  };

  let checkedCount = 0;
  const checkedNames = [];
  allChecks.forEach(chk => {
    const labelEl = chk.closest('label');
    const isFullCol = chk.value === 'SELESAI_LENGKAP' ? ' sm:col-span-2' : '';
    if (chk.checked) {
      checkedCount++;
      checkedNames.push(labelMap[chk.value] || chk.value);
      if (labelEl) {
        labelEl.className = `unl-filter-check-label flex items-center gap-2 py-1.5 px-2.5 rounded-lg border border-[#1d236e] bg-indigo-50/80 text-[#1d236e] font-bold text-xs cursor-pointer transition select-none shadow-2xs${isFullCol}`;
      }
    } else if (labelEl) {
      labelEl.className = `unl-filter-check-label flex items-center gap-2 py-1.5 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs cursor-pointer transition select-none${isFullCol}`;
    }
  });

  const summaryTextEl = getEl('unloadingDropdownSummaryText');
  if (summaryTextEl) {
    if (checkedCount === 0) {
      summaryTextEl.textContent = 'Tidak Ada Kategori Terpilih';
    } else if (checkedCount === allChecks.length) {
      summaryTextEl.textContent = 'Semua Status (5 Kategori)';
    } else if (checkedCount === 4 && !Array.from(allChecks).find(c => c.value === 'SELESAI_LENGKAP')?.checked) {
      summaryTextEl.textContent = '4 Status Aktif (Proses Berjalan)';
    } else if (checkedNames.length === 1) {
      summaryTextEl.textContent = checkedNames[0];
    } else if (checkedNames.length === 2) {
      summaryTextEl.textContent = checkedNames.join(' • ');
    } else {
      summaryTextEl.textContent = `${checkedNames[0]} (+${checkedNames.length - 1} lainnya)`;
    }
  }

  const badgeEl = getEl('unloadingFilterActiveBadge');
  if (badgeEl) {
    if (checkedCount === 0) {
      badgeEl.textContent = '0 Aktif';
      badgeEl.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 shrink-0';
    } else if (checkedCount === allChecks.length) {
      badgeEl.textContent = '5 Aktif';
      badgeEl.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-[#1d236e] border border-indigo-200 shrink-0';
    } else {
      badgeEl.textContent = `${checkedCount} Aktif`;
      badgeEl.className = 'text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#1d236e] text-white shadow-2xs shrink-0';
    }
  }
}

function resetUnloadingFilters() {
  const today = getTodayDateStr();
  const searchEl = getEl('unloadingSearchInput');
  if (searchEl) searchEl.value = '';

  const dateModeEl = getEl('unloadingDateMode');
  if (dateModeEl) dateModeEl.value = 'TODAY_AND_ACTIVE';

  const customEl = getEl('unloadingCustomDate');
  if (customEl) customEl.value = today;

  const startEl = getEl('unloadingStartDate');
  if (startEl) startEl.value = today;

  const endEl = getEl('unloadingEndDate');
  if (endEl) endEl.value = today;

  const subBar = getEl('unloadingDateSubBar');
  if (subBar) subBar.classList.add('hidden');

  const customWrap = getEl('unloadingCustomDateWrap');
  if (customWrap) customWrap.classList.add('hidden');

  const rangeWrap = getEl('unloadingDateRangeWrap');
  if (rangeWrap) rangeWrap.classList.add('hidden');

  if (typeof resetUnloadingFiltersToRoleDefault === 'function') {
    resetUnloadingFiltersToRoleDefault();
  } else {
    renderUnloadingSection();
  }
}

function resetUnloadingSearch() {
  resetUnloadingFilters();
}

function handleUnloadingStatusCheckboxChange() {
  // renderUnloadingSection() sudah memanggil updateUnloadingProgressChecklistUI() sendiri
  renderUnloadingSection();
}

function toggleAllUnloadingStatusCheckboxes(checkAll = false) {
  const allChecks = document.querySelectorAll('#unloadingProgressChecklist input[name="unloadingStatusCheck"]');
  allChecks.forEach(chk => {
    chk.checked = Boolean(checkAll);
  });
  renderUnloadingSection();
}

function resetUnloadingFiltersToRoleDefault() {
  if (typeof applyDefaultUnloadingFilterPresetByRole === 'function') {
    applyDefaultUnloadingFilterPresetByRole();
  } else {
    document.querySelectorAll('#unloadingProgressChecklist input[name="unloadingStatusCheck"]').forEach(chk => {
      chk.checked = false;
    });
  }
  renderUnloadingSection();
}

function doesRecordMatchUnloadingCriterion(r, criterion) {
  // ATURAN MUTLAK: Armada yang ditolak (Rejected) tidak cocok dengan kriteria proses bongkar apapun
  if (isArmadaRejected(r)) return false;
  const effStatus = getEffectiveUnloadingStatus(r);
  const isFinishQc = isRecordFinishUnloadingComplete(r);
  const hasSj = hasRecordFotoSjDo(r);
  const hasPdf = hasRecordPdfSjDo(r);

  if (criterion === 'MENUNGGU_BONGKAR') return effStatus === 'Menunggu Bongkar';
  if (criterion === 'SEDANG_DIBONGKAR') return effStatus === 'Sedang Dibongkar';
  if (criterion === 'FINISH_UNLOADING_QC') return effStatus === 'Finish Unloading QC';
  if (criterion === 'PENDING_SJ') return isFinishQc && (!hasSj || !hasPdf);
  if (criterion === 'SELESAI_LENGKAP') return effStatus === 'Selesai Lengkap (QC + SJ/PO/DO)';
  return false;
}

function getFilteredRecordsForUnloading() {
  const dateMode = getEl('unloadingDateMode') ? getEl('unloadingDateMode').value : 'TODAY_AND_ACTIVE';
  const customDate = getEl('unloadingCustomDate') ? getEl('unloadingCustomDate').value : getTodayDateStr();
  const startDate = getEl('unloadingStartDate') ? getEl('unloadingStartDate').value : '';
  const endDate = getEl('unloadingEndDate') ? getEl('unloadingEndDate').value : '';
  const selectedCriteria = getSelectedUnloadingStatusCriteria();
  const today = getTodayDateStr();
  const q = (getEl('unloadingSearchInput') ? getEl('unloadingSearchInput').value : '').trim().toLowerCase();

  const legacySelect = getEl('unloadingStatusFilter');
  const legacyVal = legacySelect ? legacySelect.value : 'ALL';

  return allRecords.filter(r => {
    // ATURAN MUTLAK: Armada yang ditolak (Rejected) TIDAK PERNAH muncul di menu modul proses bongkar
    if (isArmadaRejected(r)) return false;

    if (dateMode === 'TODAY_AND_ACTIVE') {
      if (r.tanggal !== today && r.status !== 'Masuk') return false;
    } else if (dateMode === 'CUSTOM_DATE') {
      if (customDate && r.tanggal !== customDate) return false;
    } else if (dateMode === 'DATE_RANGE') {
      if (startDate && r.tanggal < startDate) return false;
      if (endDate && r.tanggal > endDate) return false;
    }

    if (selectedCriteria.length > 0) {
      const matchAny = selectedCriteria.some(crit => doesRecordMatchUnloadingCriterion(r, crit));
      if (!matchAny) return false;
    } else if (legacySelect && legacyVal !== 'ALL') {
      if (!doesRecordMatchUnloadingCriterion(r, legacyVal)) return false;
    }

    if (q) {
      const suppSeq = getSupplierDisplayWithSequence(r);
      const haystack = [
        r.noAntrian, r.noPolisi, r.tipeKendaraan, r.namaSupplier, suppSeq,
        r.namaBrand, r.namaDriver, r.noHpDriver, r.qcOfficer, r.adminSjOfficer,
        r.status, getEffectiveUnloadingStatus(r), r.catatan, r.kolomFuSeller
      ].join(' ').toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

function renderUnloadingSection() {
  const listContainer = getEl('unloadingQueueList');
  const countBadge = getEl('badgeUnloadingListCount');
  const navBadgeUnl = getEl('navBadgeUnloading');

  updateUnloadingProgressChecklistUI();

  const today = getTodayDateStr();
  const activeUnlCount = allRecords.filter(r => !isArmadaRejected(r) && (r.tanggal === today || r.status === 'Masuk') && getEffectiveUnloadingStatus(r) !== 'Selesai Lengkap (QC + SJ/PO/DO)').length;
  if (navBadgeUnl) navBadgeUnl.textContent = activeUnlCount;
  if (typeof updateNavBadgeBaInbound === 'function') updateNavBadgeBaInbound();

  const filtered = getFilteredRecordsForUnloading();
  if (countBadge) countBadge.textContent = `${filtered.length} Armada`;
  if (!listContainer) return;

  const listWrap = getEl('unloadingListContainer');
  const formWrap = getEl('unloadingFormContainer');
  if (listWrap) listWrap.classList.remove('hidden');
  if (formWrap) formWrap.classList.remove('hidden');

  if (filtered.length === 0) {
    listContainer.innerHTML = `
      <div class="col-span-full w-full h-full flex-1 min-h-[380px] lg:min-h-full py-16 flex flex-col items-center justify-center text-center text-xs text-slate-400 bg-[#f8fbff] rounded-2xl border-2 border-dashed border-[#d0e2f5]">
        <div class="w-16 h-16 rounded-2xl bg-[#e0f2fe] text-[#0077d8] flex items-center justify-center text-3xl mb-3 shadow-2xs">
          <i class="fa-solid fa-boxes-packing"></i>
        </div>
        <span class="font-extrabold text-sm sm:text-base text-[#1d236e] block">Tidak Ada Antrian Armada Pada Filter Ini</span>
        <span class="text-xs text-slate-500 mt-1 block max-w-md">Klik bar Filter Status Progress di atas untuk mencentang status lainnya atau ubah rentang tanggal pencarian.</span>
      </div>
    `;
    return;
  }

  const perm = currentUser ? getRolePermission(currentUser.role) : {};
  const roleLow = currentUser ? String(currentUser.role).toLowerCase() : '';
  const allowPdf = roleLow === 'superuser' || roleLow.includes('admin') || roleLow.includes('koordinator') || !!perm.canExportPdf;
  const allowQcPhotosUser = typeof canCurrentUserProcessQcUnloading === 'function' ? canCurrentUserProcessQcUnloading() : !!perm.canProcessUnloading;
  const allowQcBrandPaletUser = typeof canCurrentUserInputQcBrandPalet === 'function' ? canCurrentUserInputQcBrandPalet() : !!perm.canInputQcBrandPalet;
  const allowAdminPcsKoliUser = typeof canCurrentUserInputAdminPcsKoli === 'function' ? canCurrentUserInputAdminPcsKoli() : !!perm.canInputAdminPcsKoli;
  const allowAdminSjUser = typeof canCurrentUserInputAdminSjDo === 'function' ? canCurrentUserInputAdminSjDo() : !!perm.canInputSjDo;
  const allowUploadPdfSjUser = typeof canCurrentUserUploadPdfSjDo === 'function' ? canCurrentUserUploadPdfSjDo() : (roleLow === 'superuser' || roleLow.includes('admin') || roleLow.includes('koordinator') || !!perm.canUploadPdfSjDo);
  const isViewOnlyUser = !allowQcPhotosUser && !allowQcBrandPaletUser && !allowAdminPcsKoliUser && !allowAdminSjUser && !allowUploadPdfSjUser;

  listContainer.innerHTML = filtered.map(r => {
    const effStatus = getEffectiveUnloadingStatus(r);
    const isFinishQc = isRecordFinishUnloadingComplete(r);
    const hasF1 = Boolean(r.hasFotoStart || r.fotoStartUnloading);
    const hasF2 = Boolean(r.hasFotoFinish || r.fotoFinishUnloading);
    const hasF3 = Boolean(r.hasFotoBarang || r.fotoBarangUnloading);
    const hasF4 = hasRecordFotoSjDo(r);
    const hasPdf = hasRecordPdfSjDo(r);
    const vBadge = typeof getVehicleTypeBadgeInfo === 'function'
      ? getVehicleTypeBadgeInfo(r.tipeKendaraan)
      : { icon: 'fa-truck', colorClass: 'bg-indigo-50 text-[#1d236e] border-indigo-200', label: r.tipeKendaraan || '-' };

    let badgeStyle = 'bg-slate-100 text-slate-700 border-slate-300';
    let cardAccent = 'border-slate-200 hover:border-[#0077d8]';
    let displayStatusBadge = effStatus;
    if (effStatus === 'Sedang Dibongkar') {
      badgeStyle = 'bg-blue-100 text-blue-800 border-blue-300';
      cardAccent = 'border-blue-200/90 hover:border-blue-500';
    } else if (effStatus === 'Finish Unloading QC') {
      if (hasF4 && !hasPdf) {
        badgeStyle = 'bg-indigo-100 text-indigo-800 border-indigo-300';
        cardAccent = 'border-indigo-200/90 hover:border-indigo-500';
        displayStatusBadge = 'Pending Upload PDF SJ/PO/DO';
      } else {
        badgeStyle = 'bg-amber-100 text-amber-800 border-amber-300';
        cardAccent = 'border-amber-200/90 hover:border-amber-500';
      }
    } else if (effStatus.includes('Selesai Lengkap')) {
      badgeStyle = 'bg-emerald-100 text-emerald-800 border-emerald-300';
      cardAccent = 'border-emerald-200/90 hover:border-emerald-500';
      displayStatusBadge = 'Done SJ/PO/DO (Selesai Lengkap)';
    }

    const doneSteps = [hasF1, hasF2, hasF3, hasF4, hasPdf].filter(Boolean).length;
    const progressPct = Math.round((doneSteps / 5) * 100);
    const safeRecId = oxyEscapeJsAttr(r.id || '');

    return `
      <div class="oxy-interactive-card p-4 rounded-2xl bg-white border-2 ${cardAccent} shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between">
        <div>
          <!-- Baris Header Antrian & Status -->
          <div class="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div class="flex items-center gap-1.5">
              <span class="font-mono font-extrabold text-xs px-2.5 py-0.5 rounded-lg bg-[#1d236e] text-white shadow-2xs">#${r.noAntrian}</span>
              <span class="font-mono text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">${typeof formatIndonesianDateDisplay === 'function' ? formatIndonesianDateDisplay(r.tanggal) : (r.tanggal || '-')}</span>
            </div>
            <span class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${badgeStyle}">${displayStatusBadge}</span>
          </div>

          <!-- Plat Nomor, Icon Tipe Kendaraan, Supplier & Brand -->
          <div class="mt-2.5">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-mono font-extrabold text-base text-slate-900">${oxyEscapeHtml(r.noPolisi)}</span>
              <span class="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-lg border ${vBadge.colorClass}">
                <i class="fa-solid ${vBadge.icon}"></i>
                <span>${vBadge.label}</span>
              </span>
              ${r.status === 'Masuk'
                ? `<span class="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">Di Gudang</span>`
                : `<span class="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">Sudah Gate-Out</span>`
              }
            </div>
            <div class="text-xs font-extrabold text-[#0077d8] mt-1 uppercase">${oxyEscapeHtml(getSupplierDisplayWithSequence(r))}</div>
            <div class="text-[11px] text-slate-600 mt-0.5 flex items-center justify-between gap-2">
              <span>Brand: <strong class="text-slate-800">${oxyEscapeHtml(r.namaBrand || '-')}</strong></span>
              <span class="font-mono text-[10px] text-slate-500">Gate-In: <strong>${(r.waktuMasuk || '-').split(' ')[1] || r.waktuMasuk || '-'}</strong></span>
            </div>
          </div>

          <!-- Ringkasan Pcs, Koli, Palet -->
          <div class="grid grid-cols-3 gap-1.5 mt-2.5 p-2 rounded-xl bg-slate-50/90 border border-slate-200/70 text-center text-[11px]">
            <div class="bg-white py-1 px-1.5 rounded-lg border border-slate-100">
              <span class="text-[9px] font-bold uppercase text-slate-400 block">Total Pcs</span>
              <strong class="text-slate-800 font-extrabold">${r.totalPcs || '-'}</strong>
            </div>
            <div class="bg-white py-1 px-1.5 rounded-lg border border-slate-100">
              <span class="text-[9px] font-bold uppercase text-slate-400 block">Total Koli</span>
              <strong class="text-slate-800 font-extrabold">${r.totalKoli || '-'}</strong>
            </div>
            <div class="bg-white py-1 px-1.5 rounded-lg border border-slate-100">
              <span class="text-[9px] font-bold uppercase text-slate-400 block">Total Palet</span>
              <strong class="text-slate-800 font-extrabold">${r.totalPalet || '-'}</strong>
            </div>
          </div>

          <!-- Progress Bar & Indikator 5 Slot Dokumentasi (4 Foto + 1 File PDF SJ/PO/DO) -->
          <div class="mt-2.5 space-y-1.5">
            <div class="flex items-center justify-between text-[10px] font-bold text-slate-500">
              <span>Kelengkapan Dokumentasi &amp; PDF SJ/PO/DO</span>
              <span class="font-mono font-extrabold text-[#1d236e]">${doneSteps}/5 Tahap (${progressPct}%)</span>
            </div>
            <div class="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div class="h-full rounded-full transition-all duration-300 ${doneSteps === 5 ? 'bg-emerald-500' : doneSteps >= 3 ? 'bg-amber-500' : 'bg-[#0077d8]'}" style="width: ${progressPct}%"></div>
            </div>
            <div class="grid grid-cols-5 gap-1 pt-0.5 text-[9.5px] text-center font-bold">
              <span class="py-1 rounded-lg border flex items-center justify-center gap-0.5 ${hasF1 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200'}">
                <i class="fa-solid ${hasF1 ? 'fa-circle-check text-emerald-600' : 'fa-circle-dot'} text-[8.5px]"></i>1.Start
              </span>
              <span class="py-1 rounded-lg border flex items-center justify-center gap-0.5 ${hasF2 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200'}">
                <i class="fa-solid ${hasF2 ? 'fa-circle-check text-emerald-600' : 'fa-circle-dot'} text-[8.5px]"></i>2.Finish
              </span>
              <span class="py-1 rounded-lg border flex items-center justify-center gap-0.5 ${hasF3 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200'}">
                <i class="fa-solid ${hasF3 ? 'fa-circle-check text-emerald-600' : 'fa-circle-dot'} text-[8.5px]"></i>3.Barang
              </span>
              <span class="py-1 rounded-lg border flex items-center justify-center gap-0.5 ${hasF4 ? 'bg-sky-50 text-sky-700 border-sky-200' : 'bg-slate-50 text-slate-400 border-slate-200'}">
                <i class="fa-solid ${hasF4 ? 'fa-circle-check text-sky-600' : 'fa-circle-dot'} text-[8.5px]"></i>4.Foto SJ
              </span>
              <span class="py-1 rounded-lg border flex items-center justify-center gap-0.5 ${hasPdf ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : (hasF4 ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-slate-50 text-slate-400 border-slate-200')}">
                <i class="fa-solid ${hasPdf ? 'fa-file-circle-check text-emerald-600' : 'fa-file-pdf'} text-[8.5px]"></i>5.PDF SJ
              </span>
            </div>
            ${hasPdf ? `
              <div class="mt-1 px-2.5 py-1.5 rounded-xl bg-emerald-50/90 border border-emerald-200 flex items-center justify-between gap-2 text-[10px]">
                <div class="flex items-center gap-1.5 min-w-0 text-emerald-800 font-bold">
                  <i class="fa-solid fa-file-pdf text-rose-600 shrink-0"></i>
                  <span class="truncate" title="${oxyEscapeHtml(r.pdfSjDoFileName || 'Dokumen SJ/PO/DO.pdf')}">Done SJ/PO/DO: ${oxyEscapeHtml(r.pdfSjDoFileName || 'Dokumen_SJ_PO_DO.pdf')}</span>
                </div>
                ${r.waktuUploadPdfSj ? `<span class="font-mono text-[9px] text-emerald-700 shrink-0">${(r.waktuUploadPdfSj.split(' ')[1] || r.waktuUploadPdfSj)}</span>` : ''}
              </div>
            ` : (hasF4 ? `
              <div class="mt-1 px-2.5 py-1.5 rounded-xl bg-indigo-50/90 border border-indigo-200 flex items-center justify-between gap-2 text-[10px] text-indigo-800 font-bold">
                <span class="flex items-center gap-1.5"><i class="fa-solid fa-circle-info text-indigo-600"></i> Foto SJ sudah diupload &bull; Silakan Upload File PDF SJ/PO/DO</span>
              </div>
            ` : '')}
          </div>

          <!-- Blok FU Seller/BD & Alasan SLA Antrian/Bongkar -->
          ${buildFuSellerAndSlaActionHtml(r)}
        </div>

        <div class="flex flex-col gap-2 mt-3.5 pt-2.5 border-t border-slate-100">
          <!-- Baris Tombol Upload & Export File PDF SJ/PO/DO pada Kartu Armada -->
          ${(allowUploadPdfSjUser || hasPdf) ? `
            <div class="flex flex-wrap items-center gap-1.5">
              ${allowUploadPdfSjUser ? `
                <button type="button" onclick="triggerUploadPdfSjDoFromCard('${safeRecId}')"
                  class="flex-1 ${hasPdf ? 'bg-indigo-50 hover:bg-indigo-100 text-[#1d236e] border border-indigo-200' : (hasF4 ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-xs' : 'bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-300')} text-[11px] font-extrabold py-2 px-2.5 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
                  title="${hasF4 ? 'Upload File PDF SJ/PO/DO ke DB 10 untuk mengubah status menjadi Done SJ/PO/DO' : 'Upload Foto 4 (SJ/PO/DO) terlebih dahulu sebelum upload File PDF SJ/PO/DO'}">
                  <i class="fa-solid fa-file-arrow-up"></i>
                  <span>${hasPdf ? 'Ganti PDF SJ/PO/DO' : 'Upload PDF SJ/PO/DO'}</span>
                </button>
              ` : ''}
              ${hasPdf ? `
                <button type="button" onclick="downloadRecordPdfSjDo('${safeRecId}')"
                  class="flex-1 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold py-2 px-2.5 rounded-xl transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                  title="Download / Export File PDF SJ/PO/DO">
                  <i class="fa-solid fa-file-pdf"></i>
                  <span>Export PDF SJ/PO/DO</span>
                </button>
              ` : ''}
              ${(hasPdf && allowUploadPdfSjUser) ? `
                <button type="button" onclick="confirmDeleteRecordPdfSjDo('${safeRecId}')"
                  class="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold py-2 px-2.5 rounded-xl transition flex items-center justify-center cursor-pointer"
                  title="Hapus File PDF SJ/PO/DO">
                  <i class="fa-solid fa-trash-can"></i>
                </button>
              ` : ''}
            </div>
          ` : ''}

          <!-- Baris Tombol Utama Proses Bongkar & Report Dokumentasi Foto -->
          <div class="flex flex-wrap items-center justify-end gap-2">
            <button type="button" onclick="openUnloadingFormForRecord('${safeRecId}')"
              class="flex-1 bg-gradient-to-r from-[#1d236e] to-[#0077d8] hover:from-[#151a54] hover:to-[#0062b3] text-white text-xs font-extrabold py-2.5 px-3 rounded-xl transition flex items-center justify-center gap-2 shadow-xs cursor-pointer">
              <i class="fa-solid ${isViewOnlyUser ? 'fa-eye' : 'fa-clipboard-check'}"></i> ${isViewOnlyUser ? 'Lihat Rincian Bongkar' : 'Proses & Dokumentasi Bongkar'}
            </button>
            ${(allowPdf && isFinishQc) ? `
              <button type="button" onclick="generateInboundPdfReport('${safeRecId}', '${oxyEscapeJsAttr(r.noPolisi)}', '${r.noAntrian}', '${r.tanggal}')"
                class="bg-slate-800 hover:bg-slate-900 text-white text-xs font-extrabold py-2.5 px-3 rounded-xl transition flex items-center justify-center gap-1.5 shadow-xs shrink-0 cursor-pointer"
                title="Export PDF Report Dokumentasi Foto Bongkar">
                <i class="fa-solid fa-file-pdf text-rose-400"></i> Report Foto
              </button>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

async function openUnloadingFormForRecord(recordId) {
  let r = findRecordByIdRobust(recordId);
  if (!r) return;
  if (isArmadaRejected(r)) {
    if (typeof showCustomAlert === 'function') {
      showCustomAlert('Akses Dibatasi: Armada ini berstatus DITOLAK (REJECTED) dan tidak dapat diproses dalam modul proses bongkar!');
    } else {
      alert('Akses Dibatasi: Armada ini berstatus DITOLAK (REJECTED) dan tidak dapat diproses dalam modul proses bongkar!');
    }
    return;
  }

  selectedUnloadingRecordId = r.id;
  isUnloadingFormOpen = true;

  if (typeof switchTab === 'function') {
    switchTab('dokumentasibongkar');
  }

  const listWrap = getEl('unloadingListContainer');
  const formWrap = getEl('unloadingFormContainer');
  if (listWrap) listWrap.classList.remove('hidden');
  if (formWrap) formWrap.classList.remove('hidden');

  if (typeof ensureRecordPhotosLoaded === 'function') {
    r = await ensureRecordPhotosLoaded(r.id, { gate: false, unloading: true }) || r;
  }
  if (hasRecordPdfSjDo(r) && !r.pdfSjDoData && typeof ensureRecordPdfSjLoaded === 'function') {
    r = await ensureRecordPdfSjLoaded(r.id) || r;
  }

  const selEl = getEl('selectUnloadingVehicle');
  if (selEl) {
    selEl.innerHTML = `<option value="${oxyEscapeJsAttr(r.id)}">#${r.noAntrian} - ${oxyEscapeHtml(r.noPolisi)} (${oxyEscapeHtml(getSupplierDisplayWithSequence(r))})</option>`;
  }
  const badgeEl = getEl('unloadingSelectedBadge');
  if (badgeEl) badgeEl.textContent = `#${r.noAntrian} • ${r.noPolisi}`;
  const breadcrumbBadge = getEl('unloadingBreadcrumbBadge');
  if (breadcrumbBadge) breadcrumbBadge.textContent = `#${r.noAntrian} • ${r.noPolisi} (${getSupplierDisplayWithSequence(r)})`;

  if (typeof window !== 'undefined') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const sumWrap = getEl('unloadingVehicleSummary');
  if (sumWrap) sumWrap.classList.remove('hidden');
  if (getEl('unlSumPlate')) getEl('unlSumPlate').textContent = `${r.noPolisi} (${r.tipeKendaraan || '-'})`;
  if (getEl('unlSumDriver')) getEl('unlSumDriver').textContent = r.namaDriver || '-';
  if (getEl('unlSumDriverPhone')) getEl('unlSumDriverPhone').textContent = r.noHpDriver || '-';
  if (getEl('unlSumSupplier')) getEl('unlSumSupplier').textContent = getSupplierDisplayWithSequence(r);
  if (getEl('unlSumTimeIn')) getEl('unlSumTimeIn').textContent = r.waktuMasuk || '-';
  if (getEl('unlSumStatus')) getEl('unlSumStatus').textContent = getEffectiveUnloadingStatus(r);
  if (getEl('unlSumQcOfficer')) getEl('unlSumQcOfficer').textContent = r.qcOfficer ? `QC: ${r.qcOfficer}` : '';

  const brandIn = getEl('inputUnloadingBrand');
  const paletIn = getEl('inputUnloadingTotalPalet');
  const pcsIn = getEl('inputUnloadingTotalPcs');
  const koliIn = getEl('inputUnloadingTotalKoli');

  if (brandIn) brandIn.value = r.namaBrand && r.namaBrand !== '-' ? r.namaBrand : '';
  if (paletIn) paletIn.value = r.totalPalet || '';
  if (pcsIn) pcsIn.value = r.totalPcs || '';
  if (koliIn) koliIn.value = r.totalKoli || '';

  const allowQcBrandPalet = canCurrentUserInputQcBrandPalet();
  const allowAdminPcsKoli = canCurrentUserInputAdminPcsKoli();
  const allowQcPhotos = canCurrentUserProcessQcUnloading();
  const allowAdminSj = canCurrentUserInputAdminSjDo();
  const allowUploadPdfSj = typeof canCurrentUserUploadPdfSjDo === 'function' ? canCurrentUserUploadPdfSjDo() : allowAdminSj;

  if (brandIn) brandIn.disabled = !allowQcBrandPalet;
  if (paletIn) paletIn.disabled = !allowQcBrandPalet;
  if (pcsIn) pcsIn.disabled = !allowAdminPcsKoli;
  if (koliIn) koliIn.disabled = !allowAdminPcsKoli;

  // Sembunyikan pembungkus field input yang tidak diaktifkan pada role
  const wrapBrand = getEl('wrapUnloadingBrand');
  const wrapPalet = getEl('wrapUnloadingPalet');
  const wrapPcs = getEl('wrapUnloadingPcs');
  const wrapKoli = getEl('wrapUnloadingKoli');
  const qtyGrid = getEl('unloadingQtyInputsGrid');

  if (wrapBrand) wrapBrand.classList.toggle('hidden', !allowQcBrandPalet);
  if (wrapPalet) wrapPalet.classList.toggle('hidden', !allowQcBrandPalet);
  if (wrapPcs) wrapPcs.classList.toggle('hidden', !allowAdminPcsKoli);
  if (wrapKoli) wrapKoli.classList.toggle('hidden', !allowAdminPcsKoli);

  if (qtyGrid) {
    const hasAnyQtyInput = allowQcBrandPalet || allowAdminPcsKoli;
    qtyGrid.classList.toggle('hidden', !hasAnyQtyInput);
    if (hasAnyQtyInput) {
      if (allowQcBrandPalet && allowAdminPcsKoli) {
        qtyGrid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-2 border-t border-slate-100';
      } else {
        qtyGrid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-100';
      }
    }
  }

  // Sembunyikan slot card foto yang fungsinya tidak diaktifkan pada role
  const slot1 = getEl('slotCardUnl1');
  const slot2 = getEl('slotCardUnl2');
  const slot3 = getEl('slotCardUnl3');
  const slot4 = getEl('slotCardUnl4');
  const slot5 = getEl('slotCardUnl5');
  const photosGrid = getEl('unloadingPhotosGrid');

  if (slot1) slot1.classList.toggle('hidden', !allowQcPhotos);
  if (slot2) slot2.classList.toggle('hidden', !allowQcPhotos);
  if (slot3) slot3.classList.toggle('hidden', !allowQcPhotos);
  if (slot4) slot4.classList.toggle('hidden', !allowAdminSj);
  if (slot5) slot5.classList.toggle('hidden', !(allowUploadPdfSj || hasRecordPdfSjDo(r)));

  if (photosGrid) {
    const hasAnyPhotos = allowQcPhotos || allowAdminSj || allowUploadPdfSj || hasRecordPdfSjDo(r);
    photosGrid.classList.toggle('hidden', !hasAnyPhotos);
    if (hasAnyPhotos) {
      if (allowQcPhotos && (allowAdminSj || allowUploadPdfSj)) {
        photosGrid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-3.5';
      } else if (allowQcPhotos && !allowAdminSj && !allowUploadPdfSj) {
        photosGrid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5';
      } else if (!allowQcPhotos && (allowAdminSj || allowUploadPdfSj)) {
        photosGrid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-3.5';
      }
    }
  }

  ['actionBtnsUnl1', 'actionBtnsUnl2', 'actionBtnsUnl3'].forEach(id => {
    const el = getEl(id);
    if (el) el.classList.toggle('hidden', !allowQcPhotos);
  });
  const btn4 = getEl('actionBtnsUnl4');
  if (btn4) btn4.classList.toggle('hidden', !allowAdminSj);
  const btn5 = getEl('actionBtnsUnl5');
  if (btn5) btn5.classList.toggle('hidden', !allowUploadPdfSj);

  // Sembunyikan tombol simpan jika user tidak punya izin input apapun (Mode View Only)
  const hasAnyInputPermission = allowQcPhotos || allowQcBrandPalet || allowAdminPcsKoli || allowAdminSj || allowUploadPdfSj;
  const btnSubmit = getEl('btnSubmitUnloadingForm');
  if (btnSubmit) {
    btnSubmit.classList.toggle('hidden', !hasAnyInputPermission);
  }

  // Header deskripsi dinamis sesuai role yang aktif
  const descEl = getEl('unloadingFormHeaderDesc');
  if (descEl) {
    if (allowQcPhotos && allowAdminSj && allowQcBrandPalet && allowAdminPcsKoli) {
      descEl.textContent = 'QC: Foto 1 (Sedang Dibongkar) \u2192 Foto 2 & 3 (Finish Unloading QC) + Brand & Pallet \u2022 Admin: Pcs/Qty, Koli, Foto 4 (SJ/PO/DO), File PDF SJ/PO/DO & FU Seller/BD';
    } else if (allowQcPhotos && !allowAdminSj) {
      descEl.textContent = 'Dokumentasi QC Inbound: Input Brand & Total Pallet serta Foto 1 (Start), Foto 2 (Finish), dan Foto 3 (Barang / Pallet)';
    } else if (!allowQcPhotos && (allowAdminSj || allowUploadPdfSj)) {
      descEl.textContent = 'Dokumentasi Admin Inbound: Input Total Pcs/Qty & Total Koli, Upload Foto 4 (SJ / PO / DO), serta Upload File PDF SJ / PO / DO (DB 10)';
    } else if (!hasAnyInputPermission) {
      descEl.textContent = 'Mode Tinjauan (View Only): Tampilan Rincian Data Proses Bongkar Armada Inbound';
    }
  }

  unloadingPhotosState = {
    foto1: r.fotoStartUnloading || "",
    time1: r.waktuStartUnloading || "",
    foto2: r.fotoFinishUnloading || "",
    time2: r.waktuFinishUnloading || "",
    foto3: r.fotoBarangUnloading || "",
    foto4: r.fotoDokumenUnloading || "",
    time4: r.waktuUploadSj || "",
    pdf5: r.pdfSjDoData || "",
    pdf5FileName: r.pdfSjDoFileName || "",
    pdf5FileSize: Number(r.pdfSjDoFileSize) || 0,
    time5: r.waktuUploadPdfSj || ""
  };

  renderUnloadingSlotPreview(1, unloadingPhotosState.foto1, unloadingPhotosState.time1);
  renderUnloadingSlotPreview(2, unloadingPhotosState.foto2, unloadingPhotosState.time2);
  renderUnloadingSlotPreview(3, unloadingPhotosState.foto3, '');
  renderUnloadingSlotPreview(4, unloadingPhotosState.foto4, unloadingPhotosState.time4);
  renderUnloadingPdfSlotPreview(unloadingPhotosState.pdf5, unloadingPhotosState.pdf5FileName, unloadingPhotosState.time5, hasRecordPdfSjDo(r));

  syncUnloadingFormFuSellerBox(r);
}

function closeUnloadingFormView() {
  isUnloadingFormOpen = false;
  selectedUnloadingRecordId = "";
  if (typeof switchTab === 'function') {
    switchTab('unloading');
  } else {
    renderUnloadingSection();
  }
  if (typeof window !== 'undefined') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function renderUnloadingSlotPreview(slotNum, base64Data, timestampStr) {
  const box = getEl(`previewBoxUnl${slotNum}`);
  const img = getEl(`imgPreviewUnl${slotNum}`);
  const timeEl = getEl(`timeTextUnl${slotNum}`);

  if (!box || !img) return;
  if (base64Data && String(base64Data).startsWith('data:image')) {
    img.src = base64Data;
    img.style.cursor = 'zoom-in';
    img.onclick = () => openUnloadingPhotoPreviewModal(slotNum);
    box.classList.remove('hidden');
    if (timeEl) timeEl.textContent = `Timestamp: ${timestampStr || '-'}`;
  } else {
    img.src = '';
    img.onclick = null;
    box.classList.add('hidden');
  }
}

function clearUnloadingPhotoSlot(slotNum) {
  if (slotNum >= 1 && slotNum <= 3 && !canCurrentUserProcessQcUnloading()) {
    alert('Akses Ditolak: Hanya QC Inbound / Koordinator / Superuser yang dapat mengubah Foto 1-3.');
    return;
  }
  if (slotNum === 4 && !canCurrentUserInputAdminSjDo()) {
    alert('Akses Ditolak: Hanya Admin Inbound / Koordinator / Superuser yang dapat mengubah Foto 4.');
    return;
  }
  if (slotNum === 5 && (typeof canCurrentUserUploadPdfSjDo === 'function' ? !canCurrentUserUploadPdfSjDo() : !canCurrentUserInputAdminSjDo())) {
    alert('Akses Ditolak: Anda tidak memiliki izin untuk menghapus File PDF SJ/PO/DO.');
    return;
  }
  if (slotNum === 1) {
    unloadingPhotosState.foto1 = '';
    unloadingPhotosState.time1 = '';
  } else if (slotNum === 2) {
    unloadingPhotosState.foto2 = '';
    unloadingPhotosState.time2 = '';
  } else if (slotNum === 3) {
    unloadingPhotosState.foto3 = '';
  } else if (slotNum === 4) {
    unloadingPhotosState.foto4 = '';
    unloadingPhotosState.time4 = '';
  } else if (slotNum === 5) {
    unloadingPhotosState.pdf5 = '';
    unloadingPhotosState.pdf5FileName = '';
    unloadingPhotosState.pdf5FileSize = 0;
    unloadingPhotosState.time5 = '';
    renderUnloadingPdfSlotPreview('', '', '', false);
    return;
  }
  renderUnloadingSlotPreview(slotNum, '', '');
}
window.clearUnloadingPhotoSlot = clearUnloadingPhotoSlot;

function openUnloadingPhotoPreviewModal(slotNum) {
  const photoKey = `foto${slotNum}`;
  let photoData = unloadingPhotosState[photoKey];
  let timeStr = unloadingPhotosState[`time${slotNum}`] || '';

  const r = selectedUnloadingRecordId ? findRecordByIdRobust(selectedUnloadingRecordId) : null;
  if (!photoData && r) {
    if (slotNum === 1) { photoData = r.fotoStartUnloading; timeStr = r.waktuStartUnloading || ''; }
    else if (slotNum === 2) { photoData = r.fotoFinishUnloading; timeStr = r.waktuFinishUnloading || ''; }
    else if (slotNum === 3) { photoData = r.fotoBarangUnloading; timeStr = ''; }
    else if (slotNum === 4) { photoData = r.fotoSjDo; timeStr = r.waktuUploadSj || ''; }
  }

  if (!photoData || !String(photoData).startsWith('data:image')) {
    if (typeof showCustomAlert === 'function') {
      showCustomAlert(`Belum ada foto yang diunggah pada Slot ${slotNum}.`);
    } else {
      alert(`Belum ada foto yang diunggah pada Slot ${slotNum}.`);
    }
    return;
  }

  const slotTitles = {
    1: '1. Foto Start Unloading QC',
    2: '2. Foto Finish Unloading (Armada Kosong)',
    3: '3. Foto Total Barang / Pallet',
    4: '4. Foto Surat Jalan / PO / DO'
  };
  const slotLabels = {
    1: 'Dokumentasi Mulai Bongkar (QC)',
    2: 'Dokumentasi Selesai Bongkar (QC)',
    3: 'Dokumentasi Fisik Barang & Pallet',
    4: 'Dokumentasi Dokumen Surat Jalan'
  };

  const titleText = slotTitles[slotNum] || `Foto Slot ${slotNum}`;
  const subText = slotLabels[slotNum] || 'Dokumentasi Proses Bongkar';

  const antrian = r ? `#${r.noAntrian}` : '-';
  const nopol = r ? r.noPolisi : '-';
  const supplier = r ? getSupplierDisplayWithSequence(r) : (r ? r.namaSupplier : '-');
  const driver = r ? `${r.namaDriver || '-'} (${r.noHpDriver || '-'})` : '-';
  const officer = (slotNum === 4 ? (r ? r.adminSjOfficer : '-') : (r ? r.qcOfficer : '-')) || (currentUser ? currentUser.name || currentUser.username : '-');

  let modal = document.getElementById('unloadingPhotoPreviewModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'unloadingPhotoPreviewModal';
    modal.className = 'fixed inset-0 z-[125] hidden items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-md';
    modal.onclick = function (e) {
      if (e.target === modal) closeUnloadingPhotoPreviewModal();
    };
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
    <div class="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-[fadeIn_0.18s_ease-out]" onclick="event.stopPropagation()">
      <!-- Header Modal -->
      <div class="px-5 py-4 bg-gradient-to-r from-[#1d236e] via-[#1a3a8f] to-[#0077d8] text-white flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <i class="fa-solid fa-camera-retro text-lg"></i>
          </div>
          <div class="min-w-0">
            <div class="text-[10px] font-extrabold uppercase tracking-wider text-sky-200">${oxyEscapeHtml(subText)}</div>
            <h3 class="text-sm sm:text-base font-extrabold truncate">${oxyEscapeHtml(titleText)} • ${oxyEscapeHtml(antrian)} (${oxyEscapeHtml(nopol)})</h3>
          </div>
        </div>
        <button type="button" onclick="closeUnloadingPhotoPreviewModal()"
          class="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition shrink-0 cursor-pointer">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <!-- Body Modal -->
      <div class="p-4 sm:p-5 space-y-3.5 max-h-[82vh] overflow-y-auto">
        <!-- Info Ringkas Armada & Timestamp -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/90 text-xs">
          <div>
            <span class="text-[10px] font-bold uppercase text-slate-400 block">Armada & Supplier</span>
            <div class="font-extrabold text-slate-800 mt-0.5 flex items-center gap-1.5 flex-wrap">
              <span class="font-mono text-sm">${oxyEscapeHtml(nopol)}</span>
              <span class="font-bold text-[#0077d8] text-xs">(${oxyEscapeHtml(antrian)})</span>
            </div>
            <div class="text-[11px] font-bold text-[#1d236e] mt-0.5 truncate">${oxyEscapeHtml(supplier)}</div>
            <div class="text-[10.5px] text-slate-500 mt-0.5 truncate">Driver: ${oxyEscapeHtml(driver)}</div>
          </div>
          <div>
            <span class="text-[10px] font-bold uppercase text-slate-400 block">Timestamp Foto</span>
            <div class="font-mono font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5 mt-0.5">
              <i class="fa-solid fa-clock text-[10px]"></i>
              <span>${timeStr || 'Foto Tersimpan'}</span>
            </div>
            <div class="text-[11px] text-slate-600 mt-1">
              Petugas: <strong class="text-[#1d236e] uppercase">${oxyEscapeHtml(officer)}</strong>
            </div>
          </div>
        </div>

        <!-- Preview Foto -->
        <div class="rounded-2xl overflow-hidden border-2 border-slate-200 bg-slate-900 relative flex items-center justify-center min-h-[240px] max-h-[420px]">
          <img src="${oxyEscapeHtml(photoData)}" alt="${oxyEscapeHtml(titleText)}" class="w-full h-full max-h-[416px] object-contain cursor-zoom-in"
            onclick="openFullscreenImageFromDataUrl('${oxyEscapeJsAttr(photoData)}')" title="Klik untuk tampilan fullscreen layar penuh" />
          <div class="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded-md backdrop-blur pointer-events-none flex items-center gap-1 opacity-80">
            <i class="fa-solid fa-expand"></i> Fullscreen
          </div>
        </div>
      </div>

      <!-- Footer Modal -->
      <div class="px-5 py-3.5 bg-slate-50 border-t border-slate-200/80 flex items-center justify-between gap-2">
        <button type="button" onclick="closeUnloadingPhotoPreviewModal(); clearUnloadingPhotoSlot(${slotNum});"
          class="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-extrabold transition cursor-pointer flex items-center gap-1.5 shadow-2xs">
          <i class="fa-solid fa-trash-can"></i> Hapus / Ganti Foto
        </button>
        <button type="button" onclick="closeUnloadingPhotoPreviewModal()"
          class="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-extrabold transition cursor-pointer shadow-xs">
          Tutup
        </button>
      </div>
    </div>
  `;

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeUnloadingPhotoPreviewModal() {
  const modal = document.getElementById('unloadingPhotoPreviewModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}
window.openUnloadingPhotoPreviewModal = openUnloadingPhotoPreviewModal;
window.closeUnloadingPhotoPreviewModal = closeUnloadingPhotoPreviewModal;

function renderUnloadingPdfSlotPreview(pdfData, fileName, timestampStr, hasCloudFlag = false) {
  const box = getEl('previewBoxUnl5');
  const nameEl = getEl('fileNameTextUnl5');
  const timeEl = getEl('timeTextUnl5');
  const btnDel = getEl('btnClearPdfSlot5');
  if (!box) return;

  const allowUploadPdfSj = typeof canCurrentUserUploadPdfSjDo === 'function' ? canCurrentUserUploadPdfSjDo() : canCurrentUserInputAdminSjDo();
  if (btnDel) btnDel.classList.toggle('hidden', !allowUploadPdfSj);

  if ((pdfData && String(pdfData).startsWith('data:')) || hasCloudFlag || fileName) {
    box.classList.remove('hidden');
    if (nameEl) nameEl.textContent = fileName || 'Dokumen_SJ_PO_DO.pdf';
    if (timeEl) timeEl.textContent = `Timestamp Upload: ${timestampStr || '-'}`;
  } else {
    box.classList.add('hidden');
    if (nameEl) nameEl.textContent = '-';
    if (timeEl) timeEl.textContent = 'Timestamp Upload: -';
  }
}

function handleUnloadingPdfSlot(event) {
  const file = event && event.target && event.target.files ? event.target.files[0] : null;
  if (!file) return;

  const allowUploadPdfSj = typeof canCurrentUserUploadPdfSjDo === 'function' ? canCurrentUserUploadPdfSjDo() : canCurrentUserInputAdminSjDo();
  if (!allowUploadPdfSj) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin untuk mengupload File PDF SJ/PO/DO!');
    event.target.value = '';
    return;
  }

  const r = selectedUnloadingRecordId ? findRecordByIdRobust(selectedUnloadingRecordId) : null;
  const hasFotoSjReady = Boolean(unloadingPhotosState.foto4 || (r && hasRecordFotoSjDo(r)));
  if (!hasFotoSjReady) {
    alert('Wajib mengupload Foto 4 (SJ / PO / DO) terlebih dahulu sebelum mengupload File PDF SJ / PO / DO!');
    event.target.value = '';
    return;
  }

  const isPdf = file.type === 'application/pdf' || String(file.name || '').toLowerCase().endsWith('.pdf');
  if (!isPdf) {
    alert('Format file tidak valid! Harap pilih dokumen berformat .PDF');
    event.target.value = '';
    return;
  }

  const nowStr = formatDateTimeFull(new Date());
  const reader = new FileReader();
  reader.onload = function (e) {
    unloadingPhotosState.pdf5 = e.target.result;
    unloadingPhotosState.pdf5FileName = file.name || 'Dokumen_SJ_PO_DO.pdf';
    unloadingPhotosState.pdf5FileSize = file.size || 0;
    unloadingPhotosState.time5 = nowStr;
    renderUnloadingPdfSlotPreview(unloadingPhotosState.pdf5, unloadingPhotosState.pdf5FileName, unloadingPhotosState.time5, true);
    event.target.value = '';
  };
  reader.readAsDataURL(file);
}
window.handleUnloadingPdfSlot = handleUnloadingPdfSlot;

let pendingCardPdfUploadRecordId = '';

function triggerUploadPdfSjDoFromCard(recordId) {
  const allowUploadPdfSj = typeof canCurrentUserUploadPdfSjDo === 'function' ? canCurrentUserUploadPdfSjDo() : canCurrentUserInputAdminSjDo();
  if (!allowUploadPdfSj) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin untuk mengupload File PDF SJ/PO/DO!');
    return;
  }
  const r = findRecordByIdRobust(recordId);
  if (!r) {
    alert('Data armada tidak ditemukan!');
    return;
  }
  if (!hasRecordFotoSjDo(r)) {
    alert(`Wajib mengupload Foto 4 (Foto SJ/PO/DO) terlebih dahulu untuk armada #${r.noAntrian} (${r.noPolisi}) sebelum mengupload File PDF SJ/PO/DO!`);
    return;
  }
  pendingCardPdfUploadRecordId = r.id;
  const fileIn = getEl('globalCardPdfSjInput');
  if (fileIn) {
    fileIn.value = '';
    fileIn.click();
  }
}

async function handleCardPdfSjDoFileSelected(event) {
  const file = event && event.target && event.target.files ? event.target.files[0] : null;
  if (!file || !pendingCardPdfUploadRecordId) return;

  const r = findRecordByIdRobust(pendingCardPdfUploadRecordId);
  pendingCardPdfUploadRecordId = '';
  event.target.value = '';
  if (!r) return;

  const allowUploadPdfSj = typeof canCurrentUserUploadPdfSjDo === 'function' ? canCurrentUserUploadPdfSjDo() : canCurrentUserInputAdminSjDo();
  if (!allowUploadPdfSj) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin untuk mengupload File PDF SJ/PO/DO!');
    return;
  }
  if (!hasRecordFotoSjDo(r)) {
    alert('Wajib mengupload Foto 4 (Foto SJ/PO/DO) terlebih dahulu sebelum mengupload File PDF SJ/PO/DO!');
    return;
  }

  const isPdf = file.type === 'application/pdf' || String(file.name || '').toLowerCase().endsWith('.pdf');
  if (!isPdf) {
    alert('Format file tidak valid! Harap pilih file berformat .PDF');
    return;
  }

  const nowStr = formatDateTimeFull(new Date());
  const actorName = currentUser ? currentUser.fullName : 'Admin Inbound';

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  }).catch(() => null);

  if (!dataUrl) {
    alert('Gagal membaca file PDF!');
    return;
  }

  r.pdfSjDoData = dataUrl;
  r.pdfSjDoFileName = file.name || 'Dokumen_SJ_PO_DO.pdf';
  r.pdfSjDoFileSize = file.size || 0;
  r.waktuUploadPdfSj = nowStr;
  r.adminPdfSjOfficer = actorName;
  r.hasPdfSjDo = true;
  r.unloadingStatus = getEffectiveUnloadingStatus(r);
  r.updatedAtMs = Date.now();

  if (typeof saveRecordPdfSjToDB10 === 'function') {
    await saveRecordPdfSjToDB10(r.id, {
      pdfSjDoData: r.pdfSjDoData,
      pdfSjDoFileName: r.pdfSjDoFileName,
      pdfSjDoFileSize: r.pdfSjDoFileSize,
      waktuUploadPdfSj: r.waktuUploadPdfSj,
      adminPdfSjOfficer: r.adminPdfSjOfficer,
      noPolisi: r.noPolisi,
      namaSupplier: r.namaSupplier,
      tanggal: r.tanggal
    });
  }

  await saveRecordToDB(r, { includePhotos: false });

  // Sinkronisasi status Schedule Inbound menjadi Done setelah PDF SJ/PO/DO diupload
  try {
    let schedId = r.scheduleId;
    if (!schedId && typeof window.getScheduleInboundRecords === 'function') {
      const allScheds = window.getScheduleInboundRecords();
      const recSuppNorm = String(r.namaSupplier || '').toUpperCase().replace(/\b(PT|CV|UD|TB|TOKO|PD|CORP|LTD|TBK)\b/g, '').replace(/[^A-Z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
      const matched = (allScheds || []).find(sch => {
        if (!sch) return false;
        if (sch.inbRecordId && sch.inbRecordId === r.id) return true;
        if (String(sch.tanggalKedatangan || '') !== String(r.tanggal || '')) return false;
        const schNorm = String(sch.namaPtSupplier || '').toUpperCase().replace(/\b(PT|CV|UD|TB|TOKO|PD|CORP|LTD|TBK)\b/g, '').replace(/[^A-Z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
        return String(sch.namaPtSupplier || '').trim().toUpperCase() === String(r.namaSupplier || '').trim().toUpperCase() ||
               (schNorm && recSuppNorm && (schNorm === recSuppNorm || schNorm.includes(recSuppNorm) || recSuppNorm.includes(schNorm)));
      });
      if (matched) {
        schedId = matched.id;
        r.scheduleId = matched.id;
      }
    }
    if (schedId && typeof window.updateScheduleInboundStatus === 'function') {
      const isDoneSj = hasRecordPdfSjDo(r) && hasRecordFotoSjDo(r) && r.unloadingStatus.includes('Selesai Lengkap');
      const targetSt = isDoneSj ? 'Done' : (isRecordFinishUnloadingComplete(r) ? 'Selesai Bongkar' : (r.waktuStartUnloading ? 'Sedang Bongkar' : 'Sudah di Gudang'));
      await window.updateScheduleInboundStatus(schedId, targetSt, {
        waktuUploadSj: r.waktuUploadSj,
        waktuUploadPdfSj: r.waktuUploadPdfSj,
        adminSjOfficer: r.adminPdfSjOfficer || r.adminSjOfficer,
        totalPcs: r.totalPcs,
        totalKoli: r.totalKoli,
        hasPdfSjDo: true
      }).catch(() => null);
    }
  } catch (e) {}

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'UPLOAD_PDF_SJ_DO',
      title: 'Upload File PDF SJ/PO/DO (Done SJ/PO/DO)',
      message: `File PDF SJ/PO/DO (${r.pdfSjDoFileName}) berhasil diupload ke DB 10 untuk armada #${r.noAntrian} (${r.noPolisi} - ${r.namaSupplier || '-'}). Status: Done SJ/PO/DO.`,
      icon: 'fa-file-pdf',
      badgeClass: 'bg-emerald-100 text-emerald-800',
      recordId: r.id
    });
  }

  if (typeof showInteractiveActionNotification === 'function') {
    showInteractiveActionNotification({
      type: 'success',
      title: 'File PDF SJ/PO/DO Berhasil Diupload!',
      subtitle: `Antrian #${r.noAntrian} • ${r.noPolisi} (${r.namaSupplier})`,
      badgeText: 'DB 10 PDF SJ/PO/DO SAVED',
      message: `Dokumen PDF "${r.pdfSjDoFileName}" berhasil disimpan ke Cloud DB 10. Status armada kini berubah menjadi Done SJ/PO/DO (${r.unloadingStatus}).`,
      metaItems: [
        { icon: 'fa-file-pdf', label: 'Nama File PDF', value: r.pdfSjDoFileName },
        { icon: 'fa-circle-check', label: 'Status Bongkar', value: 'Done SJ/PO/DO (Selesai Lengkap)' },
        { icon: 'fa-user-check', label: 'Diupload Oleh', value: actorName }
      ]
    });
  }

  renderUnloadingSection();
  if (typeof renderScheduleInboundSection === 'function') renderScheduleInboundSection();
}

// ============================================================================
// REVISI 2: PRATINJAU PDF (SJ / ASN) DALAM MODAL SEBELUM UNDUH (GOOGLE-DRIVE STYLE)
// ============================================================================
let pdfPreviewModalState = {
  isOpen: false,
  title: 'Pratinjau Dokumen PDF',
  subtitle: '',
  fileName: 'Dokumen_SJ_PO_DO.pdf',
  previewUrl: '',
  downloadUrl: '',
  blobUrlToRevoke: '',
  zoom: 100,
  status: 'idle', // 'loading' | 'ready' | 'error'
  errorMessage: '',
  retryFn: null
};
let pdfPreviewKeydownBound = false;

function dataUrlToBlobUrl(dataUrl) {
  try {
    const str = String(dataUrl || '');
    const match = str.match(/^data:([^;,]+)?(;base64)?,(.*)$/i);
    if (!match) return '';
    const mime = match[1] || 'application/pdf';
    const isBase64 = Boolean(match[2]);
    const raw = match[3] || '';
    let bytes;
    if (isBase64) {
      const bin = atob(raw);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    } else {
      const decoded = decodeURIComponent(raw);
      bytes = new Uint8Array(decoded.length);
      for (let i = 0; i < decoded.length; i++) bytes[i] = decoded.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mime });
    return URL.createObjectURL(blob);
  } catch (err) {
    console.warn('[PDF Preview] Gagal membuat Blob URL:', err);
    return '';
  }
}

function revokePdfPreviewBlobUrl() {
  if (pdfPreviewModalState.blobUrlToRevoke) {
    try {
      URL.revokeObjectURL(pdfPreviewModalState.blobUrlToRevoke);
    } catch (e) {}
    pdfPreviewModalState.blobUrlToRevoke = '';
  }
}

function ensurePdfPreviewModalElement() {
  if (typeof document === 'undefined') return null;
  let modal = document.getElementById('pdfDocumentPreviewModal');
  if (modal) return modal;

  modal = document.createElement('div');
  modal.id = 'pdfDocumentPreviewModal';
  modal.className = 'fixed inset-0 bg-slate-950/85 backdrop-blur-sm hidden flex-col z-[96] animate-fadeIn';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Pratinjau Dokumen PDF');
  modal.innerHTML = `
    <!-- Dark Google-Drive Style Toolbar -->
    <div class="bg-slate-900 border-b border-slate-700/80 text-white px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 shrink-0 flex-wrap">
      <div class="flex items-center gap-2.5 min-w-0 flex-1">
        <div class="w-8 h-8 rounded-lg bg-rose-600/90 flex items-center justify-center shrink-0">
          <i class="fa-solid fa-file-pdf text-white text-sm"></i>
        </div>
        <div class="min-w-0">
          <div id="pdfPreviewTitle" class="font-extrabold text-xs sm:text-sm text-white truncate">Pratinjau Dokumen PDF</div>
          <div id="pdfPreviewSubtitle" class="text-[10.5px] text-slate-300 truncate">Surat Jalan / PO / DO</div>
        </div>
      </div>

      <!-- Zoom Controls -->
      <div class="flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-xl px-1.5 py-1 shrink-0">
        <button type="button" onclick="adjustPdfPreviewZoom(-25)" title="Perkecil (-)"
          class="w-7 h-7 rounded-lg hover:bg-slate-700 text-slate-200 flex items-center justify-center text-xs font-bold cursor-pointer transition">
          <i class="fa-solid fa-magnifying-glass-minus"></i>
        </button>
        <select id="pdfPreviewZoomSelect" onchange="setPdfPreviewZoom(Number(this.value))" aria-label="Level Zoom PDF"
          class="bg-slate-900 text-white text-[11px] font-mono font-bold px-2 py-1 rounded-lg border border-slate-700 outline-none cursor-pointer">
          <option value="50">50%</option>
          <option value="75">75%</option>
          <option value="100" selected>100%</option>
          <option value="125">125%</option>
          <option value="150">150%</option>
          <option value="200">200%</option>
        </select>
        <button type="button" onclick="adjustPdfPreviewZoom(25)" title="Perbesar (+)"
          class="w-7 h-7 rounded-lg hover:bg-slate-700 text-slate-200 flex items-center justify-center text-xs font-bold cursor-pointer transition">
          <i class="fa-solid fa-magnifying-glass-plus"></i>
        </button>
        <button type="button" onclick="setPdfPreviewZoom(100)" title="Reset Zoom (0)"
          class="px-2 h-7 rounded-lg hover:bg-slate-700 text-slate-300 text-[10.5px] font-bold cursor-pointer transition hidden sm:inline-flex items-center">
          Reset
        </button>
      </div>

      <!-- Actions: Unduh Sadar, Buka Tab Baru, Tutup -->
      <div class="flex items-center gap-1.5 shrink-0">
        <button type="button" id="btnPdfPreviewDownload" onclick="triggerPdfPreviewDownload()"
          class="h-8 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-xs">
          <i class="fa-solid fa-download"></i>
          <span>Unduh</span>
        </button>
        <a id="btnPdfPreviewOpenTab" href="#" target="_blank" rel="noopener noreferrer"
          class="h-8 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs transition hidden sm:inline-flex items-center gap-1.5"
          title="Buka di Tab Baru">
          <i class="fa-solid fa-arrow-up-right-from-square text-[11px]"></i>
        </a>
        <button type="button" onclick="closePdfDocumentPreviewModal()" title="Tutup Pratinjau (Esc)"
          class="w-8 h-8 rounded-xl bg-slate-800 hover:bg-rose-600 text-slate-200 hover:text-white border border-slate-700 flex items-center justify-center text-base font-bold cursor-pointer transition">
          &times;
        </button>
      </div>
    </div>

    <!-- Scrollable PDF Canvas -->
    <div id="pdfPreviewStage" class="flex-1 overflow-auto bg-slate-800/95 p-3 sm:p-5 flex justify-center items-start custom-scrollbar" onclick="if(event.target===this) closePdfDocumentPreviewModal()"></div>
  `;
  document.body.appendChild(modal);

  if (!pdfPreviewKeydownBound) {
    pdfPreviewKeydownBound = true;
    document.addEventListener('keydown', (e) => {
      if (!pdfPreviewModalState.isOpen) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closePdfDocumentPreviewModal();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        adjustPdfPreviewZoom(25);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        adjustPdfPreviewZoom(-25);
      } else if (e.key === '0') {
        e.preventDefault();
        setPdfPreviewZoom(100);
      }
    });
  }

  return modal;
}

function renderPdfPreviewModalState() {
  const modal = ensurePdfPreviewModalElement();
  if (!modal) return;

  const titleEl = document.getElementById('pdfPreviewTitle');
  const subEl = document.getElementById('pdfPreviewSubtitle');
  const zoomSel = document.getElementById('pdfPreviewZoomSelect');
  const dlBtn = document.getElementById('btnPdfPreviewDownload');
  const openTabEl = document.getElementById('btnPdfPreviewOpenTab');
  const stage = document.getElementById('pdfPreviewStage');

  if (titleEl) titleEl.textContent = pdfPreviewModalState.fileName || pdfPreviewModalState.title || 'Pratinjau Dokumen PDF';
  if (subEl) subEl.textContent = pdfPreviewModalState.subtitle || 'Pratinjau dokumen sebelum mengunduh • Pintasan: + / - / 0 / Esc';
  if (zoomSel) zoomSel.value = String(pdfPreviewModalState.zoom || 100);
  const canDownload = Boolean(pdfPreviewModalState.downloadUrl || pdfPreviewModalState.previewUrl);
  if (dlBtn) dlBtn.disabled = !canDownload;
  if (openTabEl) {
    if (pdfPreviewModalState.previewUrl) {
      openTabEl.href = pdfPreviewModalState.previewUrl;
      openTabEl.classList.remove('pointer-events-none', 'opacity-40');
    } else {
      openTabEl.href = '#';
      openTabEl.classList.add('pointer-events-none', 'opacity-40');
    }
  }

  if (!stage) return;

  if (pdfPreviewModalState.status === 'loading') {
    stage.innerHTML = `
      <div class="my-auto py-16 px-6 rounded-2xl bg-slate-900/90 border border-slate-700 text-center max-w-md w-full space-y-3 shadow-2xl">
        <div class="w-12 h-12 rounded-2xl bg-sky-500/20 border border-sky-400/30 text-sky-300 flex items-center justify-center mx-auto text-xl">
          <i class="fa-solid fa-spinner fa-spin"></i>
        </div>
        <div class="text-sm font-extrabold text-white">Menyiapkan Pratinjau PDF...</div>
        <p class="text-xs text-slate-300">Mohon tunggu sebentar, dokumen sedang dimuat untuk pratinjau aman sebelum diunduh.</p>
      </div>
    `;
    return;
  }

  if (pdfPreviewModalState.status === 'error') {
    stage.innerHTML = `
      <div class="my-auto py-8 px-6 rounded-2xl bg-slate-900 border border-rose-500/40 text-center max-w-md w-full space-y-3 shadow-2xl">
        <div class="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-400/30 text-rose-300 flex items-center justify-center mx-auto text-xl">
          <i class="fa-solid fa-triangle-exclamation"></i>
        </div>
        <div class="text-sm font-extrabold text-white">Pratinjau Dokumen Gagal Dimuat</div>
        <p class="text-xs text-slate-300 leading-relaxed">${opsSafeEscapeHtml(pdfPreviewModalState.errorMessage || 'Berkas PDF tidak dapat ditampilkan saat ini.')}</p>
        <div class="pt-2 flex items-center justify-center gap-2 flex-wrap">
          ${typeof pdfPreviewModalState.retryFn === 'function' ? `
            <button type="button" onclick="retryPdfPreviewLoad()"
              class="px-4 py-2 rounded-xl bg-[#0077d8] hover:bg-sky-500 text-white font-extrabold text-xs transition flex items-center gap-1.5 cursor-pointer">
              <i class="fa-solid fa-rotate-right"></i> Coba Lagi
            </button>
          ` : ''}
          ${canDownload ? `
            <button type="button" onclick="triggerPdfPreviewDownload()"
              class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs transition flex items-center gap-1.5 cursor-pointer">
              <i class="fa-solid fa-download"></i> Unduh Berkas
            </button>
          ` : ''}
          <button type="button" onclick="closePdfDocumentPreviewModal()"
            class="px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-100 font-bold text-xs cursor-pointer">
            Tutup
          </button>
        </div>
      </div>
    `;
    return;
  }

  const zoomPct = Math.min(200, Math.max(50, Number(pdfPreviewModalState.zoom) || 100));
  const widthPx = Math.round(900 * (zoomPct / 100));
  const heightPx = Math.max(680, Math.round(1080 * (zoomPct / 100)));
  const viewerUrl = pdfPreviewModalState.previewUrl.includes('#')
    ? pdfPreviewModalState.previewUrl
    : `${pdfPreviewModalState.previewUrl}#toolbar=0&navpanes=0&zoom=${zoomPct}`;

  stage.innerHTML = `
    <div class="bg-white rounded-xl shadow-2xl border border-slate-700 overflow-hidden shrink-0 transition-all duration-150"
      style="width: min(100%, ${widthPx}px); min-width: ${Math.min(widthPx, 320)}px; height: ${heightPx}px;">
      <iframe id="pdfPreviewIframe" src="${oxyEscapeHtml(viewerUrl)}" title="${opsSafeEscapeHtml(pdfPreviewModalState.fileName || 'Pratinjau PDF')}"
        class="w-full h-full border-0 bg-white"></iframe>
    </div>
  `;
}

function openPdfDocumentPreviewModal(opts = {}) {
  const modal = ensurePdfPreviewModalElement();
  if (!modal) return;
  if (opts.previewUrl && opts.previewUrl !== pdfPreviewModalState.blobUrlToRevoke) {
    revokePdfPreviewBlobUrl();
  }
  pdfPreviewModalState = {
    isOpen: true,
    title: opts.title || 'Pratinjau Dokumen PDF',
    subtitle: opts.subtitle || '',
    fileName: opts.fileName || 'Dokumen_SJ_PO_DO.pdf',
    previewUrl: opts.previewUrl || '',
    downloadUrl: opts.downloadUrl || opts.previewUrl || '',
    blobUrlToRevoke: opts.blobUrlToRevoke || '',
    zoom: Number(opts.zoom) || 100,
    status: opts.status || (opts.previewUrl ? 'ready' : 'loading'),
    errorMessage: opts.errorMessage || '',
    retryFn: typeof opts.retryFn === 'function' ? opts.retryFn : null
  };
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  renderPdfPreviewModalState();
}

function closePdfDocumentPreviewModal() {
  const modal = document.getElementById('pdfDocumentPreviewModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
  pdfPreviewModalState.isOpen = false;
  revokePdfPreviewBlobUrl();
}

function setPdfPreviewZoom(zoomPercent) {
  const clamped = Math.min(200, Math.max(50, Number(zoomPercent) || 100));
  pdfPreviewModalState.zoom = clamped;
  if (pdfPreviewModalState.isOpen && pdfPreviewModalState.status === 'ready') {
    renderPdfPreviewModalState();
  }
}

function adjustPdfPreviewZoom(delta) {
  const steps = [50, 75, 100, 125, 150, 200];
  const current = Number(pdfPreviewModalState.zoom) || 100;
  let idx = steps.findIndex(v => v >= current);
  if (idx === -1) idx = steps.length - 1;
  const nextIdx = Math.min(steps.length - 1, Math.max(0, idx + (delta > 0 ? 1 : -1)));
  setPdfPreviewZoom(steps[nextIdx]);
}

function retryPdfPreviewLoad() {
  if (typeof pdfPreviewModalState.retryFn === 'function') {
    pdfPreviewModalState.retryFn();
  }
}

function triggerPdfPreviewDownload() {
  const url = pdfPreviewModalState.downloadUrl || pdfPreviewModalState.previewUrl;
  const fileName = pdfPreviewModalState.fileName || 'Dokumen_SJ_PO_DO.pdf';
  if (!url) {
    alert('Berkas PDF belum siap untuk diunduh.');
    return;
  }
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (typeof showCustomToast === 'function') {
      showCustomToast(`Berhasil mengunduh ${fileName}`, true);
    }
  } catch (err) {
    console.error('Gagal mengunduh PDF dari pratinjau:', err);
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

async function downloadRecordPdfSjDo(recordId) {
  let r = findRecordByIdRobust(recordId);
  if (!r) {
    alert('Data armada tidak ditemukan!');
    return;
  }
  const isFromFormState = selectedUnloadingRecordId === r.id && unloadingPhotosState.pdf5 && String(unloadingPhotosState.pdf5).startsWith('data:');
  if (!hasRecordPdfSjDo(r) && !isFromFormState) {
    alert('File PDF SJ/PO/DO belum tersedia untuk armada ini!');
    return;
  }

  const cleanPlate = String(r.noPolisi || 'ARMADA').replace(/[^A-Z0-9]/gi, '_');
  const cleanSupp = String(r.namaSupplier || 'SUPPLIER').replace(/[^A-Z0-9]/gi, '_').substring(0, 24);
  const rawName = (isFromFormState ? unloadingPhotosState.pdf5FileName : r.pdfSjDoFileName) || 'Dokumen_SJ_PO_DO.pdf';
  const safeBaseName = String(rawName).replace(/[^a-zA-Z0-9._-]/g, '_');
  const finalFileName = safeBaseName.toLowerCase().endsWith('.pdf')
    ? `SJ_PO_DO_${r.noAntrian || '001'}_${cleanPlate}_${safeBaseName}`
    : `SJ_PO_DO_${r.tanggal || getTodayDateStr()}_${r.noAntrian || '001'}_${cleanPlate}_${cleanSupp}.pdf`;
  const subtitle = `#${r.noAntrian || '-'} • ${r.noPolisi || '-'} • ${r.namaSupplier || '-'}`;

  openPdfDocumentPreviewModal({
    title: `Pratinjau Surat Jalan (${r.noPolisi || '-'})`,
    subtitle,
    fileName: finalFileName,
    status: 'loading',
    retryFn: () => downloadRecordPdfSjDo(recordId)
  });

  try {
    // 1. Jika data PDF lokal/form sudah tersedia, langsung tampilkan lewat Blob URL
    let pdfDataUrl = isFromFormState ? unloadingPhotosState.pdf5 : r.pdfSjDoData;
    if (pdfDataUrl && String(pdfDataUrl).startsWith('data:')) {
      const blobUrl = dataUrlToBlobUrl(pdfDataUrl);
      if (blobUrl) {
        openPdfDocumentPreviewModal({
          title: `Pratinjau Surat Jalan (${r.noPolisi || '-'})`,
          subtitle,
          fileName: finalFileName,
          previewUrl: blobUrl,
          downloadUrl: blobUrl,
          blobUrlToRevoke: blobUrl,
          status: 'ready',
          retryFn: () => downloadRecordPdfSjDo(recordId)
        });
        return;
      }
    }

    // 2. Prioritaskan tautan pratinjau sementara dari backend API (/api/documents/surat-jalan/:id/preview)
    if (typeof fetchNoCache === 'function' || typeof fetch === 'function') {
      try {
        const fetcher = typeof fetchNoCache === 'function' ? fetchNoCache : fetch;
        const apiRes = await fetcher(`/api/documents/surat-jalan/${encodeURIComponent(r.id)}/preview`);
        if (apiRes && apiRes.ok) {
          const apiPayload = await apiRes.json().catch(() => null);
          if (apiPayload && apiPayload.success && apiPayload.data && apiPayload.data.previewUrl) {
            openPdfDocumentPreviewModal({
              title: `Pratinjau Surat Jalan (${r.noPolisi || '-'})`,
              subtitle,
              fileName: apiPayload.data.fileName || finalFileName,
              previewUrl: apiPayload.data.previewUrl,
              downloadUrl: apiPayload.data.downloadUrl || apiPayload.data.previewUrl,
              status: 'ready',
              retryFn: () => downloadRecordPdfSjDo(recordId)
            });
            return;
          }
        }
      } catch (apiErr) {
        console.warn('[PDF Preview] Fallback ke loader PDF lokal:', apiErr);
      }
    }

    // 3. Fallback ke ensureRecordPdfSjLoaded (DB 10) -> Blob URL
    if ((!pdfDataUrl || !String(pdfDataUrl).startsWith('data:')) && typeof ensureRecordPdfSjLoaded === 'function') {
      r = await ensureRecordPdfSjLoaded(r.id) || r;
      pdfDataUrl = r.pdfSjDoData;
    }

    if (pdfDataUrl && String(pdfDataUrl).startsWith('data:')) {
      const blobUrl = dataUrlToBlobUrl(pdfDataUrl);
      if (blobUrl) {
        openPdfDocumentPreviewModal({
          title: `Pratinjau Surat Jalan (${r.noPolisi || '-'})`,
          subtitle,
          fileName: finalFileName,
          previewUrl: blobUrl,
          downloadUrl: blobUrl,
          blobUrlToRevoke: blobUrl,
          status: 'ready',
          retryFn: () => downloadRecordPdfSjDo(recordId)
        });
        return;
      }
    }

    if (r.pdfDriveUrl) {
      openPdfDocumentPreviewModal({
        title: `Pratinjau Surat Jalan (${r.noPolisi || '-'})`,
        subtitle,
        fileName: finalFileName,
        previewUrl: r.pdfDriveUrl,
        downloadUrl: r.pdfDriveUrl,
        status: 'ready',
        retryFn: () => downloadRecordPdfSjDo(recordId)
      });
      return;
    }

    openPdfDocumentPreviewModal({
      title: `Pratinjau Surat Jalan (${r.noPolisi || '-'})`,
      subtitle,
      fileName: finalFileName,
      status: 'error',
      errorMessage: 'File PDF SJ/PO/DO sedang tidak dapat dimuat dari server. Periksa koneksi Anda lalu klik Coba Lagi.',
      retryFn: () => downloadRecordPdfSjDo(recordId)
    });
  } catch (err) {
    console.error('Gagal membuka pratinjau PDF SJ/PO/DO:', err);
    openPdfDocumentPreviewModal({
      title: `Pratinjau Surat Jalan (${r.noPolisi || '-'})`,
      subtitle,
      fileName: finalFileName,
      status: 'error',
      errorMessage: (err && err.message) || 'Terjadi kendala saat menyiapkan pratinjau PDF SJ/PO/DO.',
      retryFn: () => downloadRecordPdfSjDo(recordId)
    });
  }
}

async function confirmDeleteRecordPdfSjDo(recordId) {
  const allowUploadPdfSj = typeof canCurrentUserUploadPdfSjDo === 'function' ? canCurrentUserUploadPdfSjDo() : canCurrentUserInputAdminSjDo();
  if (!allowUploadPdfSj) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin untuk menghapus File PDF SJ/PO/DO!');
    return;
  }
  const r = findRecordByIdRobust(recordId);
  if (!r || !hasRecordPdfSjDo(r)) return;

  const confirmed = await showCustomConfirm({
    title: 'Hapus File PDF SJ/PO/DO',
    message: `Yakin ingin menghapus file PDF SJ/PO/DO (${r.pdfSjDoFileName || 'Dokumen PDF'}) untuk armada #${r.noAntrian} - ${r.noPolisi}?\n\nStatus armada akan kembali menjadi Pending Upload PDF SJ/PO/DO.`,
    confirmText: 'Ya, Hapus PDF',
    cancelText: 'Batal',
    isDanger: true
  });
  if (!confirmed) return;

  r.pdfSjDoData = '';
  r.pdfSjDoFileName = '';
  r.pdfSjDoFileSize = 0;
  r.waktuUploadPdfSj = '';
  r.adminPdfSjOfficer = '';
  r.hasPdfSjDo = false;
  r.unloadingStatus = getEffectiveUnloadingStatus(r);
  r.updatedAtMs = Date.now();

  if (typeof deleteRecordPdfSjFromDB10 === 'function') {
    await deleteRecordPdfSjFromDB10(r.id);
  }
  await saveRecordToDB(r, { includePhotos: false });

  if (r.scheduleId && typeof window.updateScheduleInboundStatus === 'function') {
    const nextSchedSt = isRecordFinishUnloadingComplete(r) ? 'Selesai Bongkar' : (r.waktuStartUnloading ? 'Sedang Bongkar' : 'Sudah di Gudang');
    await window.updateScheduleInboundStatus(r.scheduleId, nextSchedSt, { hasPdfSjDo: false }).catch(() => null);
  }

  if (typeof showCustomToast === 'function') {
    showCustomToast(`File PDF SJ/PO/DO armada #${r.noAntrian} (${r.noPolisi}) telah dihapus.`, true);
  }
  renderUnloadingSection();
  if (typeof renderScheduleInboundSection === 'function') renderScheduleInboundSection();
}

if (typeof window !== 'undefined') {
  window.triggerUploadPdfSjDoFromCard = triggerUploadPdfSjDoFromCard;
  window.handleCardPdfSjDoFileSelected = handleCardPdfSjDoFileSelected;
  window.downloadRecordPdfSjDo = downloadRecordPdfSjDo;
  window.confirmDeleteRecordPdfSjDo = confirmDeleteRecordPdfSjDo;
}

function handleUnloadingGallerySlot(event, slotNum) {
  const file = event.target.files[0];
  if (!file) return;

  if (slotNum >= 1 && slotNum <= 3 && !canCurrentUserProcessQcUnloading()) {
    alert('Akses Ditolak: Hanya QC Inbound / Koordinator / Superuser yang dapat menginput Foto 1-3!');
    event.target.value = '';
    return;
  }
  if (slotNum === 4 && !canCurrentUserInputAdminSjDo()) {
    alert('Akses Ditolak: Hanya Admin Inbound / Koordinator / Superuser yang dapat mengupload Foto 4 (SJ/PO/DO)!');
    event.target.value = '';
    return;
  }

  const nowStr = formatDateTimeFull(new Date());
  const reader = new FileReader();

  reader.onload = function (e) {
    const img = new Image();
    img.onload = function () {
      if (slotNum === 1) {
        unloadingPhotosState.foto1 = applyWatermarkToImage(img, nowStr, 'START UNLOADING QC');
        if (!unloadingPhotosState.time1) unloadingPhotosState.time1 = nowStr;
        renderUnloadingSlotPreview(1, unloadingPhotosState.foto1, unloadingPhotosState.time1);
      } else if (slotNum === 2) {
        unloadingPhotosState.foto2 = applyWatermarkToImage(img, nowStr, 'FINISH UNLOADING QC');
        if (!unloadingPhotosState.time2) unloadingPhotosState.time2 = nowStr;
        renderUnloadingSlotPreview(2, unloadingPhotosState.foto2, unloadingPhotosState.time2);
      } else if (slotNum === 3) {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 900 / (img.width || 800));
        canvas.width = Math.round((img.width || 800) * scale);
        canvas.height = Math.round((img.height || 600) * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        unloadingPhotosState.foto3 = canvas.toDataURL('image/jpeg', 0.80);
        renderUnloadingSlotPreview(3, unloadingPhotosState.foto3, '');
      } else if (slotNum === 4) {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 900 / (img.width || 800));
        canvas.width = Math.round((img.width || 800) * scale);
        canvas.height = Math.round((img.height || 600) * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        unloadingPhotosState.foto4 = canvas.toDataURL('image/jpeg', 0.80);
        if (!unloadingPhotosState.time4) unloadingPhotosState.time4 = nowStr;
        renderUnloadingSlotPreview(4, unloadingPhotosState.foto4, unloadingPhotosState.time4);
      }
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function showUnloadingAlert(msg, isSuccess) {
  const el = getEl('unloadingAlert');
  if (!el) return;
  el.textContent = msg;
  el.className = `p-3.5 rounded-xl text-xs font-bold ${isSuccess ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-rose-100 text-rose-800 border border-rose-300'}`;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 5000);
}

async function handleSaveUnloading(e) {
  e.preventDefault();
  if (!selectedUnloadingRecordId) return;

  const r = findRecordByIdRobust(selectedUnloadingRecordId);
  if (!r) return;

  const allowQcPhotos = canCurrentUserProcessQcUnloading();
  const allowQcBrandPalet = canCurrentUserInputQcBrandPalet();
  const allowAdminPcsKoli = canCurrentUserInputAdminPcsKoli();
  const allowAdminSj = canCurrentUserInputAdminSjDo();

  if (allowQcBrandPalet) {
    const brandVal = getEl('inputUnloadingBrand').value.trim().toUpperCase();
    const paletVal = getEl('inputUnloadingTotalPalet').value.trim();
    if (brandVal) r.namaBrand = brandVal;
    r.totalPalet = paletVal;
  }

  if (allowAdminPcsKoli) {
    r.totalPcs = getEl('inputUnloadingTotalPcs').value.trim();
    r.totalKoli = getEl('inputUnloadingTotalKoli').value.trim();
  }

  if (allowQcPhotos) {
    if (unloadingPhotosState.foto1) {
      r.fotoStartUnloading = unloadingPhotosState.foto1;
      r.waktuStartUnloading = unloadingPhotosState.time1 || r.waktuStartUnloading || formatDateTimeFull(new Date());
      r.hasFotoStart = true;
    }
    if (unloadingPhotosState.foto2) {
      r.fotoFinishUnloading = unloadingPhotosState.foto2;
      r.waktuFinishUnloading = unloadingPhotosState.time2 || r.waktuFinishUnloading || formatDateTimeFull(new Date());
      r.hasFotoFinish = true;
    }
    if (unloadingPhotosState.foto3) {
      r.fotoBarangUnloading = unloadingPhotosState.foto3;
      r.hasFotoBarang = true;
    }
    if (currentUser) r.qcOfficer = currentUser.fullName;
  }

  if (allowAdminSj) {
    if (unloadingPhotosState.foto4) {
      r.fotoDokumenUnloading = unloadingPhotosState.foto4;
      r.hasFotoDokumen = true;
      if (currentUser) r.adminSjOfficer = currentUser.fullName;
      if (!r.waktuUploadSj) r.waktuUploadSj = unloadingPhotosState.time4 || formatDateTimeFull(new Date());
    } else if (r.hasFotoDokumen && !unloadingPhotosState.foto4) {
      r.fotoDokumenUnloading = '';
      r.hasFotoDokumen = false;
      r.waktuUploadSj = '';
    }
  }

  const allowUploadPdfSj = typeof canCurrentUserUploadPdfSjDo === 'function' ? canCurrentUserUploadPdfSjDo() : allowAdminSj;
  if (allowUploadPdfSj) {
    if (unloadingPhotosState.pdf5 && String(unloadingPhotosState.pdf5).startsWith('data:')) {
      if (!hasRecordFotoSjDo(r)) {
        alert('Wajib mengupload Foto 4 (SJ / PO / DO) terlebih dahulu sebelum menyimpan File PDF SJ / PO / DO!');
        return;
      }
      r.pdfSjDoData = unloadingPhotosState.pdf5;
      r.pdfSjDoFileName = unloadingPhotosState.pdf5FileName || r.pdfSjDoFileName || 'Dokumen_SJ_PO_DO.pdf';
      r.pdfSjDoFileSize = Number(unloadingPhotosState.pdf5FileSize || r.pdfSjDoFileSize || 0);
      r.waktuUploadPdfSj = unloadingPhotosState.time5 || r.waktuUploadPdfSj || formatDateTimeFull(new Date());
      r.adminPdfSjOfficer = currentUser ? currentUser.fullName : (r.adminPdfSjOfficer || 'Admin Inbound');
      r.hasPdfSjDo = true;
      if (typeof saveRecordPdfSjToDB10 === 'function') {
        await saveRecordPdfSjToDB10(r.id, {
          pdfSjDoData: r.pdfSjDoData,
          pdfSjDoFileName: r.pdfSjDoFileName,
          pdfSjDoFileSize: r.pdfSjDoFileSize,
          waktuUploadPdfSj: r.waktuUploadPdfSj,
          adminPdfSjOfficer: r.adminPdfSjOfficer,
          noPolisi: r.noPolisi,
          namaSupplier: r.namaSupplier,
          tanggal: r.tanggal
        });
      }
    } else if (r.hasPdfSjDo && !unloadingPhotosState.pdf5 && !unloadingPhotosState.pdf5FileName) {
      r.pdfSjDoData = '';
      r.pdfSjDoFileName = '';
      r.pdfSjDoFileSize = 0;
      r.waktuUploadPdfSj = '';
      r.adminPdfSjOfficer = '';
      r.hasPdfSjDo = false;
      if (typeof deleteRecordPdfSjFromDB10 === 'function') {
        await deleteRecordPdfSjFromDB10(r.id);
      }
    }
  }

  r.unloadingStatus = getEffectiveUnloadingStatus(r);
  r.updatedAtMs = Date.now();

  await saveRecordToDB(r);
  syncUnloadingFormFuSellerBox(r);

  // Sinkronisasi status jadwal inbound (DB 9) sesuai progres operasional bongkar (v1.5.5: Done setelah PDF SJ/PO/DO terupload)
  try {
    let schedId = r.scheduleId;
    if (!schedId && typeof window.getScheduleInboundRecords === 'function') {
      const allScheds = window.getScheduleInboundRecords();
      const recSuppNorm = String(r.namaSupplier || '').toUpperCase().replace(/\b(PT|CV|UD|TB|TOKO|PD|CORP|LTD|TBK)\b/g, '').replace(/[^A-Z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
      const matched = (allScheds || []).find(sch => {
        if (!sch) return false;
        if (sch.inbRecordId && sch.inbRecordId === r.id) return true;
        if (String(sch.tanggalKedatangan || '') !== String(r.tanggal || '')) return false;
        const schNorm = String(sch.namaPtSupplier || '').toUpperCase().replace(/\b(PT|CV|UD|TB|TOKO|PD|CORP|LTD|TBK)\b/g, '').replace(/[^A-Z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
        return String(sch.namaPtSupplier || '').trim().toUpperCase() === String(r.namaSupplier || '').trim().toUpperCase() ||
               (schNorm && recSuppNorm && (schNorm === recSuppNorm || schNorm.includes(recSuppNorm) || recSuppNorm.includes(schNorm)));
      });
      if (matched) {
        schedId = matched.id;
        r.scheduleId = matched.id;
      }
    }

    if (schedId && typeof window.updateScheduleInboundStatus === 'function') {
      if (unloadingPhotosState.foto4 || hasRecordFotoSjDo(r) || r.unloadingStatus.includes('Selesai Lengkap') || r.waktuUploadSj) {
        window.updateScheduleInboundStatus(schedId, 'Done', {
          waktuUploadSj: r.waktuUploadSj,
          waktuUploadPdfSj: r.waktuUploadPdfSj,
          adminSjOfficer: r.adminPdfSjOfficer || r.adminSjOfficer,
          totalPcs: r.totalPcs,
          totalKoli: r.totalKoli,
          hasPdfSjDo: hasRecordPdfSjDo(r)
        }).catch(() => null);
      } else if (unloadingPhotosState.foto2 || r.unloadingStatus === 'Finish Unloading QC' || r.unloadingStatus === 'Selesai Bongkar' || (typeof isRecordFinishUnloadingComplete === 'function' && isRecordFinishUnloadingComplete(r))) {
        window.updateScheduleInboundStatus(schedId, 'Selesai Bongkar', {
          waktuFinishUnloading: r.waktuFinishUnloading,
          qcOfficer: r.qcOfficer,
          totalPalet: r.totalPalet,
          namaBrand: r.namaBrand
        }).catch(() => null);
      } else if (unloadingPhotosState.foto1 || r.unloadingStatus === 'Sedang Dibongkar' || r.unloadingStatus === 'Sedang Bongkar' || r.waktuStartUnloading) {
        window.updateScheduleInboundStatus(schedId, 'Sedang Bongkar', {
          waktuStartUnloading: r.waktuStartUnloading,
          pintuBongkar: r.pintuBongkar,
          qcOfficer: r.qcOfficer
        }).catch(() => null);
      }
    }
  } catch (syncSchedErr) {
    console.warn('[Unloading] Gagal sinkronisasi status schedule di bongkar:', syncSchedErr);
  }

  if (typeof pushSystemNotification === 'function') {
    if (unloadingPhotosState.foto2) {
      pushSystemNotification({
        type: 'FINISH_UNLOADING',
        title: 'Selesai Bongkar (Finish Unloading)',
        message: `Bongkar selesai untuk armada #${r.noAntrian} (${r.noPolisi} - ${r.namaSupplier || '-'}). Status: ${r.unloadingStatus}`,
        icon: 'fa-people-carry-box',
        badgeClass: 'bg-blue-100 text-blue-800',
        recordId: r.id
      });
    }
    if (unloadingPhotosState.foto1) {
      pushSystemNotification({
        type: 'START_UNLOADING',
        title: 'Mulai Bongkar (Start Unloading)',
        message: `Bongkar dimulai untuk armada #${r.noAntrian} (${r.noPolisi} - ${r.namaSupplier || '-'}) di Dermaga ${r.pintuBongkar || '-'}`,
        icon: 'fa-dolly',
        badgeClass: 'bg-amber-100 text-amber-800',
        recordId: r.id
      });
    }
    if (unloadingPhotosState.foto4) {
      pushSystemNotification({
        type: 'UPDATE_SJ_DO',
        title: 'Update Dokumen SJ/PO/DO',
        message: `Foto Dokumen SJ/PO/DO diupload untuk armada #${r.noAntrian} (${r.noPolisi} - ${r.namaSupplier || '-'})`,
        icon: 'fa-clipboard-check',
        badgeClass: 'bg-teal-100 text-teal-800',
        recordId: r.id
      });
    }
    if (unloadingPhotosState.pdf5) {
      pushSystemNotification({
        type: 'UPLOAD_PDF_SJ_DO',
        title: 'Upload File PDF SJ/PO/DO (Done SJ/PO/DO)',
        message: `File PDF SJ/PO/DO (${r.pdfSjDoFileName || 'PDF'}) berhasil diupload ke DB 10 untuk armada #${r.noAntrian} (${r.noPolisi} - ${r.namaSupplier || '-'}).`,
        icon: 'fa-file-pdf',
        badgeClass: 'bg-emerald-100 text-emerald-800',
        recordId: r.id
      });
    }
  }

  showUnloadingAlert(`Progres dokumentasi bongkar untuk armada ${r.noPolisi} berhasil disimpan! Status: ${r.unloadingStatus}`, true);

  if (typeof showInteractiveActionNotification === 'function') {
    const isCompleteAll = r.unloadingStatus.includes('Selesai Lengkap');
    const isFinishQcOnly = r.unloadingStatus === 'Finish Unloading QC';
    showInteractiveActionNotification({
      type: isCompleteAll ? 'success' : (isFinishQcOnly ? 'info' : 'warning'),
      title: isCompleteAll
        ? 'Dokumentasi Bongkar & SJ/PO/DO Lengkap!'
        : (isFinishQcOnly ? 'Finish Unloading QC Berhasil Disimpan!' : 'Progres Dokumentasi Bongkar Diperbarui!'),
      subtitle: `Antrian #${r.noAntrian} • ${r.noPolisi} (${r.namaSupplier})`,
      message: `Data kuantitas dan foto dokumentasi bongkar armada ${r.noPolisi} berhasil disimpan ke Cloud DB. Status saat ini: ${r.unloadingStatus}.`,
      metaItems: [
        { icon: 'fa-clipboard-check', label: 'Status Bongkar', value: r.unloadingStatus },
        { icon: 'fa-tag', label: 'Brand', value: r.namaBrand || '-' },
        { icon: 'fa-boxes-stacked', label: 'Pcs / Koli / Palet', value: `${r.totalPcs || '0'} Pcs • ${r.totalKoli || '0'} Koli • ${r.totalPalet || '0'} Palet` },
        { icon: 'fa-user-check', label: 'Petugas Input', value: currentUser ? `${currentUser.fullName} (${currentUser.role})` : '-' }
      ]
    });
  }

  setTimeout(() => {
    closeUnloadingFormView();
  }, 650);
}

// ============================================================================
// 5. FITUR FOLLOW UP (FU) SELLER/BD, DONE FEEDBACK & ALASAN SLA
// ============================================================================
// v1.5.1: FU Seller/BD mulai tersedia saat QC Start Unloading (paralel dengan bongkar).
function isFuSellerAvailableForRecord(r) {
  if (!r) return false;
  return Boolean(isRecordFinishUnloadingComplete(r) || r.waktuStartUnloading || r.hasFotoStart ||
    (r.fotoStartUnloading && String(r.fotoStartUnloading).startsWith('data:image')) || r.waktuFuSeller);
}

const DEFAULT_FU_SELLER_KATEGORI = [
  'BARANG DAMAGE (BARANG TIDAK LAYAK JUAL)',
  'BARANG NED (EXPIRED <=18 BULAN)',
  'KEMASAN BERBEDA (KEMASAN LAMA/KEMASAN BARU)',
  'KATEGORI LAINNYA'
];
const CUSTOM_FU_KATEGORI_STORAGE_KEY = 'oxy_custom_fu_kategori_v153';

function getStoredCustomFuKategori() {
  try {
    const raw = localStorage.getItem(CUSTOM_FU_KATEGORI_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function saveCustomFuKategori(nama) {
  const clean = String(nama || '').trim().toUpperCase();
  if (!clean || clean === '__NEW_CATEGORY__' || DEFAULT_FU_SELLER_KATEGORI.includes(clean)) return;
  const stored = getStoredCustomFuKategori();
  if (!stored.includes(clean)) {
    stored.push(clean);
    try {
      localStorage.setItem(CUSTOM_FU_KATEGORI_STORAGE_KEY, JSON.stringify(stored));
    } catch (e) {}
  }
}

function buildFuSellerKategoriOptions(selected = '') {
  const custom = getStoredCustomFuKategori();
  const allList = Array.from(new Set([...DEFAULT_FU_SELLER_KATEGORI, ...custom]));
  const sel = String(selected || '').trim().toUpperCase();
  if (sel && !allList.includes(sel) && sel !== '__NEW_CATEGORY__') {
    allList.push(sel);
  }
  return allList.map(v => `<option value="${opsSafeEscapeHtml(v)}" ${v === sel ? 'selected' : ''}>${opsSafeEscapeHtml(v)}</option>`)
    .concat([`<option value="__NEW_CATEGORY__" ${sel === '__NEW_CATEGORY__' ? 'selected' : ''}>+ Tambah Kategori Baru...</option>`])
    .join('');
}

function handleFuKategoriChange(el) {
  const wrap = getEl('fuSellerCustomCategoryWrap');
  const customInput = getEl('inputCustomKolomFuSeller');
  const isNew = el && el.value === '__NEW_CATEGORY__';
  if (wrap) wrap.classList.toggle('hidden', !isNew);
  if (customInput) {
    customInput.required = isNew;
    if (isNew) {
      customInput.value = '';
      customInput.focus();
    }
  }
}
window.handleFuKategoriChange = handleFuKategoriChange;
window.buildFuSellerKategoriOptions = buildFuSellerKategoriOptions;

function getFuSellerSubmissions(r) {
  if (!r) return [];
  if (r.fuSellerCase && Array.isArray(r.fuSellerCase.submissions) && r.fuSellerCase.submissions.length === 0) {
    return [];
  }
  if (typeof normalizeFuSubmissions === 'function') {
    return normalizeFuSubmissions(r.fuSellerCase, r);
  }
  if (Array.isArray(r.fuSellerCase?.submissions) && r.fuSellerCase.submissions.length > 0) {
    const overallDone = Boolean(r.waktuDoneFeedback || r.statusFuSeller === 'Done Feedback' || r.fuSellerCase?.status === 'DONE');
    return r.fuSellerCase.submissions.map(s => ({
      ...s,
      isDone: overallDone || (typeof s.isDone === 'boolean' ? s.isDone : Boolean(s.waktuDoneFeedback || r.waktuDoneFeedback)),
      waktuDoneFeedback: s.waktuDoneFeedback || (r.waktuDoneFeedback ? r.waktuDoneFeedback : ''),
      petugasDoneFeedback: s.petugasDoneFeedback || (r.waktuDoneFeedback ? (r.petugasDoneFeedback || '-') : '-'),
      catatanDoneFeedback: s.catatanDoneFeedback || (r.waktuDoneFeedback ? (r.catatanDoneFeedback || '-') : '')
    }));
  }
  if (r.waktuFuSeller) {
    const isDone = Boolean(r.waktuDoneFeedback || r.statusFuSeller === 'Done Feedback');
    return [{
      waktu: r.waktuFuSeller,
      pengirim: r.petugasFuSeller || '-',
      kolom: r.kolomFuSeller || '-',
      catatan: r.catatanFuSeller || '-',
      foto: [],
      isDone: isDone,
      waktuDoneFeedback: r.waktuDoneFeedback || '',
      petugasDoneFeedback: r.petugasDoneFeedback || '-',
      catatanDoneFeedback: r.catatanDoneFeedback || '-'
    }];
  }
  return [];
}

function renderFuSellerPhotosPreviewUI() {
  const preview = getEl('fuSellerPhotosPreview');
  const counter = getEl('fuSellerPhotosCounter');
  if (!preview) return;
  preview.innerHTML = currentFuPhotoData.map((src, idx) => `
    <div class="relative group rounded-lg overflow-hidden border border-orange-300 bg-slate-900 shadow-xs">
      <img src="${oxyEscapeHtml(src)}" alt="Foto FU #${idx + 1}" class="h-20 w-full object-cover cursor-pointer hover:opacity-90 transition" onclick="openFullscreenImageFromDataUrl(this.src)">
      <button type="button" onclick="removeFuSellerPhoto(${idx})" class="absolute top-1 right-1 w-6 h-6 bg-rose-600 hover:bg-rose-700 text-white rounded-full text-xs font-bold flex items-center justify-center shadow-md transition cursor-pointer" title="Hapus foto ini">
        <i class="fa-solid fa-trash-can text-[10px]"></i>
      </button>
    </div>
  `).join('');
  if (counter) counter.textContent = `${currentFuPhotoData.length} foto dipilih`;
}
window.renderFuSellerPhotosPreviewUI = renderFuSellerPhotosPreviewUI;

function removeFuSellerPhoto(index) {
  if (index >= 0 && index < currentFuPhotoData.length) {
    currentFuPhotoData.splice(index, 1);
    renderFuSellerPhotosPreviewUI();
  }
}
window.removeFuSellerPhoto = removeFuSellerPhoto;

function handleFuSellerPhotosSelected(event) {
  const files = Array.from(event.target.files || []);
  if (!files.length) return;
  let remaining = files.length;
  files.forEach(file => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const maxDim = 900;
          const scale = Math.min(1, maxDim / Math.max(img.width || 800, img.height || 600));
          canvas.width = Math.round((img.width || 800) * scale);
          canvas.height = Math.round((img.height || 600) * scale);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressed = canvas.toDataURL('image/jpeg', 0.78);
          currentFuPhotoData.push(compressed);
        } catch (e) {
          currentFuPhotoData.push(reader.result);
        }
        remaining--;
        if (remaining === 0) {
          renderFuSellerPhotosPreviewUI();
        }
      };
      img.onerror = () => {
        currentFuPhotoData.push(reader.result);
        remaining--;
        if (remaining === 0) {
          renderFuSellerPhotosPreviewUI();
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
  // Reset input agar file yang sama bisa dipilih ulang.
  if (event.target) event.target.value = '';
}
window.handleFuSellerPhotosSelected = handleFuSellerPhotosSelected;

function openFullscreenImageFromDataUrl(dataUrl) {
  if (!dataUrl) return;
  let overlay = document.getElementById('oxyPhotoFullscreenOverlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'oxyPhotoFullscreenOverlay';
    overlay.className = 'fixed inset-0 bg-slate-950/85 backdrop-blur-md z-[160] flex items-center justify-center p-4 cursor-pointer animate-fadeIn';
    overlay.onclick = (e) => {
      if (e.target === overlay || e.target.closest('#oxyFullscreenCloseBtn')) {
        overlay.classList.add('hidden');
        overlay.classList.remove('flex');
      }
    };
    document.body.appendChild(overlay);
  }
  overlay.innerHTML = `
    <div class="relative max-w-4xl max-h-[90vh] flex flex-col items-center">
      <button type="button" id="oxyFullscreenCloseBtn"
        class="absolute -top-10 right-0 sm:top-3 sm:right-3 z-10 w-9 h-9 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center text-lg font-bold transition shadow-lg cursor-pointer">
        <i class="fa-solid fa-xmark"></i>
      </button>
      <img src="${oxyEscapeHtml(dataUrl)}" alt="Preview Foto Fullscreen"
        class="max-w-full max-h-[85vh] object-contain rounded-2xl shadow-2xl border border-white/20 select-none" />
    </div>
  `;
  overlay.classList.remove('hidden');
  overlay.classList.add('flex');
}

function openFullscreenImage(recordId, type) {
  const r = findRecordByIdRobust(recordId);
  if (!r) return;
  const photo = type === 'masuk' ? r.fotoMasuk : (type === 'keluar' ? r.fotoKeluar : (r[type] || ''));
  if (photo) openFullscreenImageFromDataUrl(photo);
}

function buildFuSellerAndSlaActionHtml(r) {
  const slaAntrian = typeof calculateSlaAntrianStatus === 'function' ? calculateSlaAntrianStatus(r) : { isLate: false };
  const slaBongkar = typeof calculateSlaBongkarStatus === 'function' ? calculateSlaBongkarStatus(r) : { isDelay: false };
  const slaFu = typeof calculateSlaFuSellerStatus === 'function' ? calculateSlaFuSellerStatus(r) : { hasFu: false };
  const canReason = typeof canCurrentUserInputSlaReason === 'function' && canCurrentUserInputSlaReason();
  const canTriggerFu = typeof canCurrentUserTriggerFuSeller === 'function' && canCurrentUserTriggerFuSeller();
  const canDoneFu = typeof canCurrentUserCompleteFuSeller === 'function' && canCurrentUserCompleteFuSeller();
  const fuAvailable = isFuSellerAvailableForRecord(r);

  let html = `<div class="mt-2.5 pt-2.5 border-t border-slate-100 space-y-2">`;

  if (slaAntrian.isLate || slaBongkar.isDelay) {
    html += `<div class="space-y-1">`;
    if (slaAntrian.isLate) {
      html += `
        <div class="flex items-center justify-between gap-2 bg-rose-50 border border-rose-200 px-2.5 py-1.5 rounded-lg text-[11px]">
          <div class="min-w-0">
            <span class="font-extrabold text-rose-700"><i class="fa-solid fa-triangle-exclamation mr-1"></i>SLA Antrian LATE (${slaAntrian.durationText}):</span>
            <span class="text-slate-700 block truncate">${r.alasanLateAntrian ? `Alasan: "${oxyEscapeHtml(r.alasanLateAntrian)}" (${oxyEscapeHtml(r.petugasAlasanAntrian || '-')})` : '<em class="text-rose-600 font-semibold">Wajib isi alasan Late!</em>'}</span>
          </div>
          ${canReason ? `
            <button type="button" onclick="openSlaReasonModal('${oxyEscapeJsAttr(r.id)}', 'ANTRIAN')" class="shrink-0 bg-rose-600 hover:bg-rose-700 text-white font-bold px-2.5 py-1 rounded-lg text-[10px]">
              <i class="fa-solid fa-pen mr-1"></i>${r.alasanLateAntrian ? 'Edit Alasan' : 'Isi Alasan'}
            </button>
          ` : ''}
        </div>
      `;
    }
    if (slaBongkar.isDelay) {
      html += `
        <div class="flex items-center justify-between gap-2 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg text-[11px]">
          <div class="min-w-0">
            <span class="font-extrabold text-amber-800"><i class="fa-solid fa-clock-rotate-left mr-1"></i>SLA Bongkar DELAY (${slaBongkar.durationText}):</span>
            <span class="text-slate-700 block truncate">${r.alasanDelayBongkar ? `Alasan: "${oxyEscapeHtml(r.alasanDelayBongkar)}" (${oxyEscapeHtml(r.petugasAlasanBongkar || '-')})` : '<em class="text-amber-700 font-semibold">Wajib isi alasan Delay!</em>'}</span>
          </div>
          ${canReason ? `
            <button type="button" onclick="openSlaReasonModal('${oxyEscapeJsAttr(r.id)}', 'BONGKAR')" class="shrink-0 bg-amber-600 hover:bg-amber-700 text-white font-bold px-2.5 py-1 rounded-lg text-[10px]">
              <i class="fa-solid fa-pen mr-1"></i>${r.alasanDelayBongkar ? 'Edit Alasan' : 'Isi Alasan'}
            </button>
          ` : ''}
        </div>
      `;
    }
    html += `</div>`;
  }

  if (fuAvailable) {
    const submissions = getFuSellerSubmissions(r);
    const hasAnySubmission = submissions.length > 0;
    const allDone = hasAnySubmission && submissions.every(s => Boolean(s.isDone));
    const isDoneFu = allDone && Boolean(r.waktuDoneFeedback);

    const submissionHistory = hasAnySubmission ? `
      <div class="bg-white/95 border border-slate-200 rounded-xl p-2.5 space-y-2 mt-1">
        <div class="flex items-center justify-between border-b border-slate-100 pb-1.5 flex-wrap gap-1">
          <span class="text-[10px] font-extrabold text-slate-700 uppercase flex items-center gap-1.5">
            <i class="fa-solid fa-list-check text-orange-600"></i> Riwayat Kiriman FU (${submissions.length} Kasus)
          </span>
          <span class="text-[9px] font-bold text-slate-500">
            <span class="text-emerald-700 font-extrabold">${submissions.filter(s => s.isDone).length} Selesai</span> &bull; 
            <span class="text-amber-700 font-extrabold">${submissions.filter(s => !s.isDone).length} Gantung</span>
          </span>
        </div>
        <div class="space-y-2">
        ${submissions.map((s, idx) => {
          const subDone = Boolean(s.isDone);
          const tCode = s.ticketCode || ('#TKT-' + String(idx + 1).padStart(3, '0'));
          const tId = s.ticketId || s.id || ('TKT-' + (idx + 1));
          const canOpenDisc = typeof canCurrentUserViewFeedbackInbound === 'function' ? canCurrentUserViewFeedbackInbound() : true;
          if (!subDone) {
            return `
            <div class="p-2 rounded-lg border bg-orange-50/40 border-orange-200 text-[11px] flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="font-mono font-extrabold text-[10.5px] px-2 py-0.5 rounded bg-orange-600 text-white">
                  ${opsSafeEscapeHtml(tCode)}
                </span>
                <span class="bg-amber-100 text-amber-800 text-[9.5px] font-extrabold px-1.5 py-0.5 rounded flex items-center gap-1">
                  <i class="fa-solid fa-clock"></i> Follow Up
                </span>
              </div>
              <div class="flex items-center gap-1 flex-wrap">
                ${canOpenDisc ? `
                  <button type="button" onclick="openFeedbackInboundForRecord('${r.id}', '${opsSafeEscapeHtml(tId)}')"
                    class="bg-[#1d236e] hover:bg-[#0077d8] text-white text-[10px] font-extrabold px-2.5 py-1 rounded-lg shadow-2xs flex items-center gap-1 cursor-pointer transition">
                    <i class="fa-solid fa-comments"></i> Buka Ruang Diskusi
                  </button>
                ` : ''}
                ${canDoneFu ? `
                  <button type="button" onclick="handleCompleteIndividualFu('${oxyEscapeJsAttr(r.id)}', ${idx})"
                    class="bg-emerald-600 hover:bg-emerald-700 text-white text-[9.5px] font-extrabold px-2 py-1 rounded-lg shadow-2xs flex items-center gap-1 cursor-pointer transition">
                    <i class="fa-solid fa-check"></i> Done FU
                  </button>
                ` : ''}
              </div>
            </div>`;
          }
          const msgCount = Array.isArray(s.messages) ? s.messages.length : 1;
          return `
          <div class="p-2 rounded-lg border bg-emerald-50/50 border-emerald-200 text-[11px] space-y-1">
            <div class="flex items-center justify-between gap-1.5 flex-wrap">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="font-mono font-extrabold text-[10px] px-1.5 py-0.5 rounded bg-emerald-700 text-white">
                  ${opsSafeEscapeHtml(tCode)}
                </span>
                <span class="font-bold text-slate-800">${opsSafeEscapeHtml(s.kolom || s.kategoriKendala || '-')}</span>
                ${s.skuKode ? `<span class="font-mono text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-[#1d236e] border border-indigo-200">SKU: ${opsSafeEscapeHtml(s.skuKode)}</span>` : ''}
              </div>
              <div class="flex items-center gap-1 flex-wrap">
                <button type="button" onclick="openFeedbackInboundForRecord('${r.id}', '${opsSafeEscapeHtml(tId)}')"
                  class="bg-[#1d236e] hover:bg-[#0077d8] text-white text-[9px] font-extrabold px-2 py-0.5 rounded shadow-2xs flex items-center gap-1 cursor-pointer transition">
                  <i class="fa-solid fa-comments"></i> Chat (${msgCount})
                </button>
                <span class="bg-emerald-100 text-emerald-800 text-[9px] font-extrabold px-1.5 py-0.5 rounded flex items-center gap-1">
                  <i class="fa-solid fa-circle-check"></i> Done Feedback
                </span>
                <button type="button" onclick="handleDeleteIndividualFu('${oxyEscapeJsAttr(r.id)}', ${idx})"
                  class="text-rose-600 hover:text-rose-800 hover:bg-rose-100 p-1 rounded text-[10px] transition cursor-pointer"
                  title="Hapus ${opsSafeEscapeHtml(tCode)}">
                  <i class="fa-solid fa-trash-can"></i>
                </button>
              </div>
            </div>

            <div class="text-[10px] text-slate-600 bg-white/70 p-1.5 rounded border border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-1 font-mono">
              <div>
                <span class="text-slate-400 block text-[9px]">Start FU:</span>
                <strong class="text-orange-700">${opsSafeEscapeHtml(s.waktu || '-')}</strong>
                <span class="text-slate-500 font-sans">(${opsSafeEscapeHtml(s.pengirim || '-')})</span>
              </div>
              <div>
                <span class="text-slate-400 block text-[9px]">Done Feedback:</span>
                <strong class="text-emerald-700">${opsSafeEscapeHtml(s.waktuDoneFeedback || '-')}</strong>
                <span class="text-slate-500 font-sans">(${opsSafeEscapeHtml(s.petugasDoneFeedback || '-')})</span>
              </div>
            </div>

            <div class="text-[10px] text-slate-700">
              <span class="font-bold text-slate-500">Catatan Kendala:</span> ${opsSafeEscapeHtml(s.catatan || '-')}
            </div>

            ${s.catatanDoneFeedback ? `
              <div class="text-[10px] text-emerald-800 bg-emerald-100/50 p-1 rounded border border-emerald-200">
                <span class="font-bold">Hasil Feedback:</span> ${opsSafeEscapeHtml(s.catatanDoneFeedback)}
              </div>
            ` : ''}

            ${Array.isArray(s.foto) && s.foto.length ? `
              <div class="flex flex-wrap gap-1 mt-1 pt-1 border-t border-slate-100">
                ${s.foto.map(f => `<img src="${oxyEscapeHtml(f)}" alt="Foto FU" class="h-12 w-12 rounded border border-orange-200 object-cover cursor-pointer hover:opacity-90" onclick="openFullscreenImageFromDataUrl(this.src)">`).join('')}
              </div>
            ` : (s.hasFoto ? `
              <div class="mt-1 pt-1 border-t border-slate-100">
                <button type="button" onclick="loadAndShowFuSubmissionPhotos('${oxyEscapeJsAttr(r.id)}', this)" class="text-[10px] text-orange-700 bg-orange-100/80 hover:bg-orange-200 px-2 py-0.5 rounded flex items-center gap-1 cursor-pointer font-bold transition">
                  <i class="fa-solid fa-image"></i> Lihat Bukti Foto (${s.fotoCount || 1} Foto)
                </button>
              </div>
            ` : '')}
          </div>`;
        }).join('')}
        </div>
      </div>` : '';

    html += `
      <div class="p-2.5 rounded-xl border ${isDoneFu ? 'bg-emerald-50/70 border-emerald-200' : 'bg-orange-50 border-orange-300'} text-[11px] space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <span class="font-extrabold uppercase ${isDoneFu ? 'text-emerald-800' : 'text-orange-800'}">
            <i class="fa-solid ${isDoneFu ? 'fa-circle-check text-emerald-600' : 'fa-headset text-orange-600'} mr-1"></i>
            ${isDoneFu ? 'Done Feedback Seller/BD (Semua Selesai)' : (hasAnySubmission ? 'Waiting Feedback Seller/BD' : 'FU Seller/BD Dapat Dimulai')}
          </span>
          <span class="font-mono font-bold px-2 py-0.5 rounded bg-white border text-[10px]">${slaFu.durationText || '00:00:00'}</span>
        </div>
        ${isDoneFu ? `
        <div class="text-slate-700">
          <strong>Kasus Terakhir:</strong> ${opsSafeEscapeHtml(r.kolomFuSeller || '-')} &bull; <strong>Catatan:</strong> ${opsSafeEscapeHtml(r.catatanFuSeller || '-')}
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[10px] font-mono text-slate-600 bg-white/80 p-1.5 rounded-lg border border-slate-200/70">
          <div><span class="text-slate-400 block">Timestamp FU Pertama:</span><strong class="text-orange-700">${r.waktuFuSeller || '-'}</strong></div>
          <div><span class="text-slate-400 block">Timestamp Done Terakhir:</span><strong class="text-emerald-700">${r.waktuDoneFeedback || '-'}</strong></div>
        </div>` : ''}
        ${submissionHistory}
        ${isDoneFu && r.catatanDoneFeedback ? `<div class="text-[10px] text-emerald-800"><strong>Hasil Feedback Terakhir:</strong> ${opsSafeEscapeHtml(r.catatanDoneFeedback)} (${opsSafeEscapeHtml(r.petugasDoneFeedback || '-')})</div>` : ''}
        <div class="flex items-center justify-end gap-1.5 pt-1 flex-wrap">
          ${hasAnySubmission ? `
            <button type="button" onclick="openFeedbackInboundForRecord('${oxyEscapeJsAttr(r.id)}')" class="bg-[#1d236e] hover:bg-[#0077d8] text-white font-extrabold px-2.5 py-1 rounded-lg text-[10px] shadow-2xs flex items-center gap-1 cursor-pointer transition">
              <i class="fa-solid fa-comments"></i> Buka Ruang Diskusi Group Chat
            </button>
          ` : ''}
          ${hasAnySubmission && (canTriggerFu || canDoneFu) ? `
            <button type="button" onclick="handleDeleteAllFu('${oxyEscapeJsAttr(r.id)}')" class="bg-rose-600 hover:bg-rose-700 text-white font-extrabold px-2.5 py-1 rounded-lg text-[10px] shadow-2xs flex items-center gap-1 cursor-pointer transition" title="Hapus seluruh riwayat FU armada ini">
              <i class="fa-solid fa-trash-can"></i> Hapus Seluruh FU
            </button>
          ` : ''}
          ${canTriggerFu ? `
            <button type="button" onclick="openFuSellerModal('${oxyEscapeJsAttr(r.id)}')" class="bg-orange-600 hover:bg-orange-700 text-white border border-orange-200 font-extrabold px-2.5 py-1 rounded-lg text-[10px] cursor-pointer shadow-2xs">
              <i class="fa-solid fa-plus mr-1"></i>${hasAnySubmission ? 'Buat Ticket Berikutnya' : 'Buat Ticket FU Seller/BD'}
            </button>
          ` : ''}
          ${(!isDoneFu && canDoneFu && hasAnySubmission) ? `
            <button type="button" onclick="handleCompleteFuSeller('${oxyEscapeJsAttr(r.id)}')" class="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-3 py-1 rounded-lg text-[10px] shadow-2xs flex items-center gap-1 cursor-pointer">
              <i class="fa-solid fa-check-double"></i> Selesai Seluruh FU (Done Sekaligus)
            </button>
          ` : ''}
        </div>
      </div>
    `;
  }

  html += `</div>`;
  return html;
}

function getEligibleFuArmadaRecords() {
  const records = (typeof allRecords !== 'undefined' && Array.isArray(allRecords)) ? allRecords : [];
  return records.filter(r => r && r.status !== 'Tolak' && isFuSellerAvailableForRecord(r));
}

function populateFuModalArmadaOptions(lockedRecord = null) {
  const sel = getEl('inputArmadaFuSeller');
  if (!sel) return;
  const eligible = getEligibleFuArmadaRecords().slice();
  if (lockedRecord && lockedRecord.id && !eligible.some(item => String(item.id) === String(lockedRecord.id))) {
    eligible.unshift(lockedRecord);
  }
  sel.innerHTML = `<option value="">-- Pilih Armada yang Mengalami Kendala --</option>` +
    eligible.map(item => {
      const supp = typeof getSupplierDisplayWithSequence === 'function' ? getSupplierDisplayWithSequence(item) : (item.namaSupplier || '-');
      return `<option value="${opsSafeEscapeHtml(item.id)}">#${opsSafeEscapeHtml(item.noAntrian || '-')} - ${opsSafeEscapeHtml(item.noPolisi || '-')} (${opsSafeEscapeHtml(supp)})</option>`;
    }).join('');
}

function handleFuModalArmadaChange(recordId) {
  const r = findRecordByIdRobust(recordId);
  const recIdEl = getEl('fuSellerRecordId');
  const bannerEl = getEl('fuSellerArmadaBanner');
  const existingTimeEl = getEl('fuSellerExistingTime');
  const plateInfoEl = getEl('fuSellerPlateInfo');

  if (!r) {
    if (recIdEl) recIdEl.value = '';
    if (bannerEl) bannerEl.classList.add('hidden');
    if (existingTimeEl) existingTimeEl.textContent = '-';
    if (plateInfoEl) plateInfoEl.textContent = '-';
    return;
  }

  if (recIdEl) recIdEl.value = r.id;
  if (bannerEl) bannerEl.classList.remove('hidden');

  const suppDisplay = typeof getSupplierDisplayWithSequence === 'function' ? getSupplierDisplayWithSequence(r) : (r.namaSupplier || '-');
  if (plateInfoEl) {
    plateInfoEl.textContent = `${r.noAntrian ? '#' + r.noAntrian + ' - ' : ''}${r.noPolisi} (${suppDisplay})`;
  }
  if (getEl('fuSellerBannerAntrian')) getEl('fuSellerBannerAntrian').textContent = `#${r.noAntrian || '-'}`;
  if (getEl('fuSellerBannerNopol')) getEl('fuSellerBannerNopol').textContent = r.noPolisi || '-';
  if (getEl('fuSellerBannerTipe')) getEl('fuSellerBannerTipe').textContent = r.tipeKendaraan || '-';
  if (getEl('fuSellerBannerSupplier')) getEl('fuSellerBannerSupplier').textContent = suppDisplay;
  if (getEl('fuSellerBannerBrand')) getEl('fuSellerBannerBrand').textContent = r.namaBrand || '-';
  if (getEl('fuSellerBannerGateIn')) getEl('fuSellerBannerGateIn').textContent = r.waktuMasuk || '-';
  if (existingTimeEl) existingTimeEl.textContent = r.waktuFuSeller || 'Akan direkam otomatis pada tiket pertama';

  const selEl = getEl('inputKolomFuSeller');
  if (selEl) {
    const curVal = r.kolomFuSeller || DEFAULT_FU_SELLER_KATEGORI[0];
    selEl.innerHTML = buildFuSellerKategoriOptions(curVal);
    selEl.value = curVal;
    handleFuKategoriChange(selEl);
  }

  if (typeof ensureRecordFuSellerLoaded === 'function') {
    ensureRecordFuSellerLoaded(r.id).catch(() => null);
  }
}

function openFuSellerModal(recordId = null, options = {}) {
  const canCreateTicket = (typeof canCurrentUserCreateFuTicket === 'function' && canCurrentUserCreateFuTicket()) || canCurrentUserTriggerFuSeller();
  if (!canCreateTicket) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin untuk membuat Ticket Kendala / FU Seller!');
    return;
  }

  const allowSelect = !recordId || Boolean(options && options.allowArmadaSelect);
  let lockedRecord = null;
  if (!allowSelect) {
    lockedRecord = findRecordByIdRobust(recordId);
    if (!lockedRecord) {
      alert('Pilih armada terlebih dahulu!');
      return;
    }
    if (!isFuSellerAvailableForRecord(lockedRecord)) {
      alert('FU Seller/BD baru tersedia setelah QC Start Unloading.');
      return;
    }
  } else {
    const eligible = getEligibleFuArmadaRecords();
    if (eligible.length === 0) {
      alert('Belum ada armada yang memulai proses bongkar (Start Unloading QC). Silakan mulai bongkar armada terlebih dahulu di menu Proses Bongkar.');
      return;
    }
  }

  const m = getEl('fuSellerModal');
  currentFuPhotoData = [];
  const preview = getEl('fuSellerPhotosPreview');
  if (preview) preview.innerHTML = '';
  const counter = getEl('fuSellerPhotosCounter');
  if (counter) counter.textContent = '0 foto dipilih';
  const fileInput = getEl('fuSellerPhotosInput');
  if (fileInput) fileInput.value = '';
  const cameraInput = getEl('fuSellerCameraInput');
  if (cameraInput) cameraInput.value = '';
  const skuInput = getEl('inputSkuKodeFuSeller');
  if (skuInput) skuInput.value = '';
  const skuDescInput = getEl('inputSkuDeskripsiFuSeller');
  if (skuDescInput) skuDescInput.value = '';
  const skuDrop = getEl('fuSellerSkuSuggestDropdown');
  if (skuDrop) {
    skuDrop.innerHTML = '';
    skuDrop.classList.add('hidden');
  }
  const catatanEl = getEl('inputCatatanFuSeller');
  if (catatanEl) catatanEl.value = '';

  const selEl = getEl('inputKolomFuSeller');
  if (selEl) {
    const defaultVal = DEFAULT_FU_SELLER_KATEGORI[0];
    selEl.innerHTML = buildFuSellerKategoriOptions(defaultVal);
    selEl.value = defaultVal;
    handleFuKategoriChange(selEl);
  }

  const armadaSelectEl = getEl('inputArmadaFuSeller');
  if (!allowSelect && lockedRecord) {
    populateFuModalArmadaOptions(lockedRecord);
    if (armadaSelectEl) {
      armadaSelectEl.value = lockedRecord.id;
      armadaSelectEl.disabled = true;
      armadaSelectEl.classList.add('bg-slate-100', 'text-slate-600', 'cursor-not-allowed');
      armadaSelectEl.classList.remove('bg-white');
    }
    handleFuModalArmadaChange(lockedRecord.id);
  } else {
    populateFuModalArmadaOptions(null);
    if (armadaSelectEl) {
      armadaSelectEl.value = '';
      armadaSelectEl.disabled = false;
      armadaSelectEl.classList.remove('bg-slate-100', 'text-slate-600', 'cursor-not-allowed');
      armadaSelectEl.classList.add('bg-white');
    }
    handleFuModalArmadaChange('');
  }

  if (m) {
    m.classList.remove('hidden');
    m.classList.add('flex');
  }
}

window.populateFuModalArmadaOptions = populateFuModalArmadaOptions;
window.handleFuModalArmadaChange = handleFuModalArmadaChange;
window.openFuSellerModal = openFuSellerModal;

async function loadAndShowFuSubmissionPhotos(recordId, btnEl) {
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i> Memuat Foto...';
  }
  if (typeof ensureRecordFuSellerLoaded === 'function') {
    await ensureRecordFuSellerLoaded(recordId);
  }
  const r = findRecordByIdRobust(recordId);
  if (r && typeof syncUnloadingFormFuSellerBox === 'function') {
    syncUnloadingFormFuSellerBox(r);
  }
}
window.loadAndShowFuSubmissionPhotos = loadAndShowFuSubmissionPhotos;

function closeFuSellerModal() {
  const m = getEl('fuSellerModal');
  if (m) {
    m.classList.add('hidden');
    m.classList.remove('flex');
  }
}

async function handleSaveFuSellerSubmit(e) {
  e.preventDefault();
  const recordId = (getEl('fuSellerRecordId')?.value || getEl('inputArmadaFuSeller')?.value || '').trim();
  const r = findRecordByIdRobust(recordId);
  if (!r) {
    alert('Silakan pilih Armada Inbound terlebih dahulu!');
    getEl('inputArmadaFuSeller')?.focus();
    return;
  }

  let kolom = (getEl('inputKolomFuSeller')?.value || '').trim().toUpperCase();
  if (kolom === '__NEW_CATEGORY__') {
    const custom = (getEl('inputCustomKolomFuSeller')?.value || '').trim().toUpperCase();
    if (!custom) {
      alert('Silakan ketik nama kategori kendala baru!');
      getEl('inputCustomKolomFuSeller')?.focus();
      return;
    }
    kolom = custom;
    saveCustomFuKategori(kolom);
  }

  const catatan = (getEl('inputCatatanFuSeller')?.value || '').trim().toUpperCase();
  if (!kolom || !catatan) {
    alert('Kategori kendala dan detail catatan FU Seller/BD wajib diisi!');
    return;
  }

  const skuKode = (getEl('inputSkuKodeFuSeller')?.value || '').trim().toUpperCase();
  const skuDeskripsi = (getEl('inputSkuDeskripsiFuSeller')?.value || '').trim();

  const nowStr = formatDateTimeFull(new Date());
  if (!r.fuSellerCase || typeof r.fuSellerCase !== 'object') {
    r.fuSellerCase = { status: 'PENDING', submissions: [], firstFuAt: '', doneAt: '', doneBy: '', doneNote: '' };
  }
  const fuCase = r.fuSellerCase;
  const existingSubs = getFuSellerSubmissions(r);
  fuCase.submissions = existingSubs.slice();
  const nextNum = fuCase.submissions.length + 1;
  const newTicketId = 'TKT-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
  const newTicketCode = '#TKT-' + String(nextNum).padStart(3, '0');
  const actorUsername = currentUser ? currentUser.username : 'qc';
  const actorName = currentUser ? currentUser.fullName : 'Petugas';
  const actorRole = currentUser ? currentUser.role : 'QC Inbound';

  const msgId = 'MSG-' + Date.now() + '-INIT';
  const initText = `[${newTicketCode} DIBUKA - ${kolom}]${skuKode ? ' (SKU: ' + skuKode + (skuDeskripsi ? ' - ' + skuDeskripsi : '') + ')' : ''}\n${catatan}`;
  const initialMsg = {
    id: msgId,
    messageId: msgId,
    ticketId: newTicketId,
    recordId: r.id,
    senderUsername: actorUsername,
    senderName: actorName,
    senderRole: actorRole,
    text: initText,
    messageText: initText,
    photos: currentFuPhotoData.slice(),
    createdAt: nowStr,
    createdAtMs: Date.now(),
    isSystemEvent: false
  };

  const newSub = {
    id: newTicketId,
    ticketId: newTicketId,
    ticketCode: newTicketCode,
    recordId: r.id,
    waktu: nowStr,
    createdAt: nowStr,
    pengirim: actorName,
    createdBy: actorUsername,
    createdByName: actorName,
    createdByRole: actorRole,
    kolom,
    kategoriKendala: kolom,
    skuKode,
    skuDeskripsi,
    catatan,
    catatanAwal: catatan,
    foto: currentFuPhotoData.slice(),
    fotoCount: currentFuPhotoData.length,
    hasFoto: currentFuPhotoData.length > 0,
    status: 'OPEN',
    isDone: false,
    waktuDoneFeedback: '',
    closedAt: '',
    petugasDoneFeedback: '',
    closedByName: '',
    closedByRole: '',
    catatanDoneFeedback: '',
    messages: [initialMsg]
  };

  fuCase.submissions.push(newSub);
  if (!fuCase.firstFuAt) fuCase.firstFuAt = fuCase.submissions[0].waktu || nowStr;
  r.waktuFuSeller = fuCase.submissions[0].waktu || fuCase.firstFuAt || nowStr;
  r.kolomFuSeller = kolom;
  r.catatanFuSeller = catatan;
  r.petugasFuSeller = actorName;
  r.statusFuSeller = 'Waiting Feedback';
  r.waktuDoneFeedback = ''; // masih ada ticket yang terbuka (Waiting Feedback)
  fuCase.status = 'PENDING';
  fuCase.doneAt = '';
  r.updatedAtMs = Date.now();

  try {
    await saveRecordToDB(r, { includePhotos: false });
    if (typeof saveFuTicketToDB11 === 'function') {
      saveFuTicketToDB11(r.id, newSub).catch(() => null);
    }
    if (typeof saveFuChatMessageToDB11 === 'function') {
      saveFuChatMessageToDB11(r.id, newTicketId, initialMsg).catch(() => null);
    }
  } catch (err) {
    alert('Gagal menyimpan Ticket FU Seller/BD: ' + (err.message || 'kesalahan jaringan'));
    return;
  }

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'FU_SELLER',
      title: `Ticket ${newTicketCode} Dibuka (${r.noPolisi || '-'})`,
      message: `Ticket kendala ${newTicketCode} [${kolom}] pada armada ${r.namaSupplier || '-'} dikirim ke ruang diskusi Feedback Inbound`,
      icon: 'fa-paper-plane',
      badgeClass: 'bg-purple-100 text-purple-800',
      recordId: r.id
    });
  }

  currentFuPhotoData = [];
  closeFuSellerModal();
  syncUnloadingFormFuSellerBox(r);
  if (typeof updateFeedbackInboundBadgeUI === 'function') updateFeedbackInboundBadgeUI();
  if (typeof renderFeedbackInboundSection === 'function' && activeTabName === 'feedbackinbound') renderFeedbackInboundSection();
  if (typeof refreshOpenFeedbackChatModalIfMatch === 'function') refreshOpenFeedbackChatModalIfMatch(r.id, newTicketId);
  if (typeof renderMonitoringTable === 'function') renderMonitoringTable();
  if (typeof renderUnloadingSection === 'function') renderUnloadingSection();
  alert(`Ticket ${newTicketCode} berhasil dibuat (${fuCase.submissions.length} Ticket pada armada ini).\nTimestamp FU pertama: ${r.waktuFuSeller}`);
}

async function handleCompleteIndividualFu(recordId, subIndex) {
  const targetId = recordId || selectedUnloadingRecordId;
  const r = findRecordByIdRobust(targetId);
  if (!r) return;

  const canClose = (typeof canCurrentUserCloseFuTicket === 'function' && canCurrentUserCloseFuTicket()) || canCurrentUserCompleteFuSeller();
  if (!canClose) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin untuk menutup Ticket / menyelesaikan FU Seller/BD (Done Feedback)!');
    return;
  }

  const submissions = getFuSellerSubmissions(r);
  const targetSub = submissions[subIndex];
  if (!targetSub) return;
  if (targetSub.isDone) {
    alert('Ticket FU ini sudah diselesaikan sebelumnya.');
    return;
  }

  const tCode = targetSub.ticketCode || ('#TKT-' + String(subIndex + 1).padStart(3, '0'));
  const feedbackNote = await showCustomPrompt({
    title: `Done Feedback ${tCode} (${r.noPolisi})`,
    message: `Konfirmasi penyelesaian untuk ${tCode} [${targetSub.kolom || '-'}].\nMasukkan ringkasan feedback/solusi dari Seller/BD (Opsional):`,
    defaultValue: 'FEEDBACK SELLER DITERIMA / SOLUSI DISEPAKATI',
    confirmText: 'Simpan Done Ticket',
    cancelText: 'Batal'
  });
  if (feedbackNote === null) return;

  const doneAt = formatDateTimeFull(new Date());
  const cleanNote = String(feedbackNote || 'DONE FEEDBACK').trim().toUpperCase();
  const officerName = currentUser ? currentUser.fullName : 'Admin Inbound';
  const officerRole = currentUser ? currentUser.role : 'Admin Inbound';
  const officerUsername = currentUser ? currentUser.username : 'admin';

  targetSub.isDone = true;
  targetSub.status = 'DONE';
  targetSub.waktuDoneFeedback = doneAt;
  targetSub.closedAt = doneAt;
  targetSub.petugasDoneFeedback = officerName;
  targetSub.closedByName = officerName;
  targetSub.closedByRole = officerRole;
  targetSub.catatanDoneFeedback = cleanNote;

  const closeMsgId = 'MSG-' + Date.now() + '-CLOSE';
  const closeText = `[${tCode} CLOSED / DONE FEEDBACK] Solusi: ${cleanNote}`;
  const closeEventMsg = {
    id: closeMsgId,
    messageId: closeMsgId,
    ticketId: targetSub.ticketId || targetSub.id || ('TKT-' + (subIndex + 1)),
    recordId: r.id,
    senderUsername: officerUsername,
    senderName: officerName,
    senderRole: officerRole,
    text: closeText,
    messageText: closeText,
    photos: [],
    createdAt: doneAt,
    createdAtMs: Date.now(),
    isSystemEvent: true
  };
  if (!Array.isArray(targetSub.messages)) targetSub.messages = [];
  targetSub.messages.push(closeEventMsg);

  if (!r.fuSellerCase || typeof r.fuSellerCase !== 'object') {
    r.fuSellerCase = { status: 'PENDING', submissions: submissions, firstFuAt: r.waktuFuSeller || '', doneAt: '', doneBy: '', doneNote: '' };
  } else {
    r.fuSellerCase.submissions = submissions;
  }

  const allDone = submissions.length > 0 && submissions.every(s => Boolean(s.isDone));
  if (allDone) {
    const latestDoneAt = submissions.map(s => s.waktuDoneFeedback || s.closedAt).filter(Boolean).sort().pop() || doneAt;
    r.waktuDoneFeedback = latestDoneAt;
    r.statusFuSeller = 'Done Feedback';
    r.fuSellerCase.status = 'DONE';
    r.fuSellerCase.doneAt = latestDoneAt;
    r.fuSellerCase.doneBy = officerName;
    r.fuSellerCase.doneNote = cleanNote;
    r.catatanDoneFeedback = cleanNote;
    r.petugasDoneFeedback = officerName;
  } else {
    r.waktuDoneFeedback = '';
    r.statusFuSeller = 'Waiting Feedback';
    r.fuSellerCase.status = 'PENDING';
    r.fuSellerCase.doneAt = '';
  }
  r.updatedAtMs = Date.now();

  try {
    await saveRecordToDB(r, { includePhotos: false });
    if (typeof saveFuTicketToDB11 === 'function') {
      saveFuTicketToDB11(r.id, targetSub).catch(() => null);
    }
    if (typeof saveFuChatMessageToDB11 === 'function') {
      saveFuChatMessageToDB11(r.id, closeEventMsg.ticketId, closeEventMsg).catch(() => null);
    }
  } catch (err) {
    alert('Gagal menyimpan Done FU: ' + (err.message || 'kesalahan jaringan'));
    return;
  }

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'FU_DONE',
      title: `Ticket ${tCode} Selesai`,
      message: `${tCode} (${targetSub.kolom || '-'}) untuk armada ${r.noPolisi || '-'} telah diselesaikan`,
      icon: 'fa-check',
      badgeClass: 'bg-emerald-100 text-emerald-800',
      recordId: r.id
    });
  }

  syncUnloadingFormFuSellerBox(r);
  if (typeof updateFeedbackInboundBadgeUI === 'function') updateFeedbackInboundBadgeUI();
  if (typeof renderFeedbackInboundSection === 'function' && activeTabName === 'feedbackinbound') renderFeedbackInboundSection();
  if (typeof refreshOpenFeedbackChatModalIfMatch === 'function') refreshOpenFeedbackChatModalIfMatch(r.id, targetSub.ticketId || targetSub.id);
  if (typeof renderMonitoringTable === 'function') renderMonitoringTable();
  if (typeof renderUnloadingSection === 'function') renderUnloadingSection();
  alert(`Ticket ${tCode} Berhasil Diselesaikan!\nTimestamp Done: ${targetSub.waktuDoneFeedback}${allDone ? '\n\nSeluruh Ticket armada ini telah selesai (Closed).' : '\n(Masih ada Ticket lain yang menunggu feedback).'}`);
}
window.handleCompleteIndividualFu = handleCompleteIndividualFu;

async function handleDeleteIndividualFu(recordId, subIndex) {
  const targetId = recordId || selectedUnloadingRecordId;
  const r = findRecordByIdRobust(targetId);
  if (!r) return;

  if (!canCurrentUserTriggerFuSeller() && !canCurrentUserCompleteFuSeller()) {
    alert('Akses Ditolak: Anda tidak memiliki izin untuk mengelola FU Seller/BD.');
    return;
  }

  const submissions = getFuSellerSubmissions(r);
  const targetSub = submissions[subIndex];
  if (!targetSub) return;

  const confirmed = await showCustomConfirm({
    title: `Hapus Kiriman FU #${subIndex + 1}`,
    message: `Yakin ingin menghapus kiriman FU #${subIndex + 1} (${targetSub.kolom || '-'}) tanggal ${targetSub.waktu || '-'}?\nData riwayat FU ini akan dihapus secara permanen.`,
    confirmText: 'Ya, Hapus FU',
    cancelText: 'Batal',
    isDanger: true
  });
  if (!confirmed) return;

  submissions.splice(subIndex, 1);

  if (submissions.length === 0) {
    r.waktuFuSeller = '';
    r.waktuDoneFeedback = '';
    r.kolomFuSeller = '';
    r.catatanFuSeller = '';
    r.petugasFuSeller = '';
    r.petugasDoneFeedback = '';
    r.catatanDoneFeedback = '';
    r.statusFuSeller = '';
    r.fuSellerCase = null;
    if (typeof deleteRecordFuSellerFromDB11 === 'function') {
      await deleteRecordFuSellerFromDB11(r.id);
    }
  } else {
    r.waktuFuSeller = submissions[0].waktu || '';
    r.petugasFuSeller = submissions[0].pengirim || 'Petugas';
    const allDone = submissions.every(s => Boolean(s.isDone));
    const latestDoneAt = allDone ? (submissions.map(s => s.waktuDoneFeedback).filter(Boolean).sort().pop() || '') : '';
    r.fuSellerCase = {
      status: allDone ? 'DONE' : 'PENDING',
      submissions: submissions,
      firstFuAt: r.waktuFuSeller,
      doneAt: latestDoneAt,
      doneBy: allDone ? (submissions[submissions.length - 1].petugasDoneFeedback || '') : '',
      doneNote: allDone ? (submissions[submissions.length - 1].catatanDoneFeedback || '') : '',
      updatedAtMs: Date.now()
    };

    const lastSub = submissions[submissions.length - 1];
    r.kolomFuSeller = lastSub.kolom || '';
    r.catatanFuSeller = lastSub.catatan || '';

    if (allDone) {
      r.waktuDoneFeedback = latestDoneAt;
      r.statusFuSeller = 'Done Feedback';
    } else {
      r.waktuDoneFeedback = '';
      r.statusFuSeller = 'Waiting Feedback';
    }

    if (typeof saveRecordFuSellerToDB11 === 'function') {
      await saveRecordFuSellerToDB11(r.id, r);
    }
  }
  r.updatedAtMs = Date.now();

  try {
    await saveRecordToDB(r, { includePhotos: false });
  } catch (err) {
    alert('Gagal menghapus FU: ' + (err.message || 'kesalahan jaringan'));
    return;
  }

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'FU_DELETE',
      title: 'Kiriman FU Dihapus',
      message: `Satu kiriman FU untuk armada ${r.noPolisi || '-'} telah dihapus. Sisa riwayat: ${submissions.length} FU.`,
      icon: 'fa-trash-can',
      badgeClass: 'bg-rose-100 text-rose-800',
      recordId: r.id
    });
  }

  syncUnloadingFormFuSellerBox(r);
  if (typeof updateFeedbackInboundBadgeUI === 'function') updateFeedbackInboundBadgeUI();
  if (typeof renderFeedbackInboundSection === 'function' && activeTabName === 'feedbackinbound') renderFeedbackInboundSection();
  if (typeof refreshOpenFeedbackChatModalIfMatch === 'function') refreshOpenFeedbackChatModalIfMatch(r.id);
  if (typeof renderMonitoringTable === 'function') renderMonitoringTable();
  if (typeof renderUnloadingSection === 'function') renderUnloadingSection();
  alert(`Kiriman FU berhasil dihapus! Sisa riwayat FU: ${submissions.length} kiriman.`);
}
window.handleDeleteIndividualFu = handleDeleteIndividualFu;

async function handleDeleteAllFu(recordId) {
  const targetId = recordId || selectedUnloadingRecordId;
  const r = findRecordByIdRobust(targetId);
  if (!r) return;

  if (!canCurrentUserTriggerFuSeller() && !canCurrentUserCompleteFuSeller()) {
    alert('Akses Ditolak: Anda tidak memiliki izin untuk mengelola FU Seller/BD.');
    return;
  }

  const subs = getFuSellerSubmissions(r);
  if (subs.length === 0 && !r.waktuFuSeller && !r.statusFuSeller && !r.fuSellerCase) {
    alert('Armada ini tidak memiliki riwayat kiriman FU Seller/BD.');
    return;
  }

  const confirmed = await showCustomConfirm({
    title: `Hapus Seluruh FU Seller (${r.noPolisi || '-'})`,
    message: `Yakin ingin menghapus SELURUH riwayat FU Seller/BD armada ${r.noPolisi || '-'} (${subs.length} kiriman)?\nSemua riwayat kendala, feedback, dan foto akan dihapus permanen dari Database.`,
    confirmText: 'Ya, Hapus Seluruh FU',
    cancelText: 'Batal',
    isDanger: true
  });
  if (!confirmed) return;

  r.waktuFuSeller = '';
  r.waktuDoneFeedback = '';
  r.kolomFuSeller = '';
  r.catatanFuSeller = '';
  r.petugasFuSeller = '';
  r.petugasDoneFeedback = '';
  r.catatanDoneFeedback = '';
  r.statusFuSeller = '';
  r.fuSellerCase = null;
  r.updatedAtMs = Date.now();

  try {
    if (typeof deleteRecordFuSellerFromDB11 === 'function') {
      await deleteRecordFuSellerFromDB11(r.id);
    }
    await saveRecordToDB(r, { includePhotos: false });
  } catch (err) {
    alert('Gagal menghapus seluruh FU: ' + (err.message || 'kesalahan jaringan'));
    return;
  }

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'FU_DELETE',
      title: 'Seluruh FU Dihapus',
      message: `Seluruh riwayat FU untuk armada ${r.noPolisi || '-'} telah dihapus permanen dari database.`,
      icon: 'fa-trash-can',
      badgeClass: 'bg-rose-100 text-rose-800',
      recordId: r.id
    });
  }

  syncUnloadingFormFuSellerBox(r);
  if (typeof updateFeedbackInboundBadgeUI === 'function') updateFeedbackInboundBadgeUI();
  if (typeof renderFeedbackInboundSection === 'function' && activeTabName === 'feedbackinbound') renderFeedbackInboundSection();
  if (typeof refreshOpenFeedbackChatModalIfMatch === 'function') refreshOpenFeedbackChatModalIfMatch(r.id);
  if (typeof renderMonitoringTable === 'function') renderMonitoringTable();
  if (typeof renderUnloadingSection === 'function') renderUnloadingSection();
  alert(`Seluruh data riwayat FU Seller/BD armada ${r.noPolisi || '-'} berhasil dihapus permanen.`);
}
window.handleDeleteAllFu = handleDeleteAllFu;

async function handleCompleteFuSeller(recordId) {
  const targetId = recordId || selectedUnloadingRecordId;
  const r = findRecordByIdRobust(targetId);
  if (!r) return;

  if (!canCurrentUserCompleteFuSeller()) {
    alert('Akses Ditolak: Hanya Admin Inbound, Koordinator, atau Superuser yang dapat menyelesaikan FU Seller/BD (Done Feedback)!');
    return;
  }
  const submissions = getFuSellerSubmissions(r);
  if (!r.waktuFuSeller && submissions.length === 0) {
    alert('Armada ini belum memiliki pencatatan Timestamp FU Seller/BD!');
    return;
  }
  if (r.waktuDoneFeedback && r.statusFuSeller === 'Done Feedback') {
    alert('Follow Up Seller/BD sudah selesai (seluruh kiriman telah Done Feedback).');
    return;
  }

  const feedbackNote = await showCustomPrompt({
    title: `Selesai Seluruh FU Seller/BD (${r.noPolisi})`,
    message: `Konfirmasi Selesai untuk SEMUA kiriman FU armada ${r.noPolisi}.\nMasukkan ringkasan feedback/solusi dari Seller/BD (Opsional):`,
    defaultValue: r.catatanDoneFeedback || 'SUDAH KONFIRMASI / FEEDBACK SELLER DITERIMA',
    confirmText: 'Simpan Done Feedback',
    cancelText: 'Batal'
  });
  if (feedbackNote === null) return;

  const doneAt = formatDateTimeFull(new Date());
  const cleanNote = String(feedbackNote || 'DONE FEEDBACK').trim().toUpperCase();
  const officerName = currentUser ? currentUser.fullName : 'Admin Inbound';

  const subs = getFuSellerSubmissions(r);
  subs.forEach(s => {
    s.isDone = true;
    s.waktuDoneFeedback = s.waktuDoneFeedback || doneAt;
    s.petugasDoneFeedback = (!s.petugasDoneFeedback || s.petugasDoneFeedback === '-') ? officerName : s.petugasDoneFeedback;
    s.catatanDoneFeedback = (!s.catatanDoneFeedback || s.catatanDoneFeedback === '-') ? cleanNote : s.catatanDoneFeedback;
  });

  if (!r.fuSellerCase || typeof r.fuSellerCase !== 'object') {
    r.fuSellerCase = {
      status: 'DONE',
      submissions: subs,
      firstFuAt: r.waktuFuSeller || doneAt,
      doneAt: doneAt,
      doneBy: officerName,
      doneNote: cleanNote
    };
  } else {
    r.fuSellerCase.submissions = subs;
    r.fuSellerCase.status = 'DONE';
    r.fuSellerCase.doneAt = doneAt;
    r.fuSellerCase.doneBy = officerName;
    r.fuSellerCase.doneNote = cleanNote;
  }

  r.waktuDoneFeedback = doneAt;
  r.catatanDoneFeedback = cleanNote;
  r.petugasDoneFeedback = officerName;
  r.statusFuSeller = 'Done Feedback';
  r.updatedAtMs = Date.now();

  try {
    await saveRecordToDB(r, { includePhotos: false });
  } catch (err) {
    alert('Gagal menyimpan Done Feedback: ' + (err.message || 'kesalahan jaringan'));
    return;
  }

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'FU_DONE',
      title: 'Kasus FU Selesai (Closed)',
      message: `Seluruh follow-up kasus ${r.namaSupplier || '-'} (${r.noPolisi || '-'}) telah diselesaikan / closed`,
      icon: 'fa-check-double',
      badgeClass: 'bg-emerald-100 text-emerald-800',
      recordId: r.id
    });
  }

  syncUnloadingFormFuSellerBox(r);
  if (typeof updateFeedbackInboundBadgeUI === 'function') updateFeedbackInboundBadgeUI();
  if (typeof renderFeedbackInboundSection === 'function' && activeTabName === 'feedbackinbound') renderFeedbackInboundSection();
  if (typeof refreshOpenFeedbackChatModalIfMatch === 'function') refreshOpenFeedbackChatModalIfMatch(r.id);
  if (typeof renderMonitoringTable === 'function') renderMonitoringTable();
  if (typeof renderUnloadingSection === 'function') renderUnloadingSection();
  alert(`Follow Up Seller/BD Selesai!\nTimestamp Done Feedback terakhir tercatat: ${r.waktuDoneFeedback}`);
}
window.handleCompleteFuSeller = handleCompleteFuSeller;

function syncUnloadingFormFuSellerBox(record) {
  const wrap = getEl('unloadingFormFuSellerSection');
  if (!wrap || !record) return;
  const slaAnt = typeof calculateSlaAntrianStatus === 'function' ? calculateSlaAntrianStatus(record) : { isLate: false };
  const slaBng = typeof calculateSlaBongkarStatus === 'function' ? calculateSlaBongkarStatus(record) : { isDelay: false };

  wrap.classList.toggle('hidden', !isFuSellerAvailableForRecord(record) && !slaAnt.isLate && !slaBng.isDelay);
  wrap.innerHTML = buildFuSellerAndSlaActionHtml(record);
}

function openSlaReasonModal(recordId, reasonType = 'ANTRIAN') {
  const r = findRecordByIdRobust(recordId);
  if (!r) return;
  if (!canCurrentUserInputSlaReason()) {
    alert('Akses Ditolak: Hanya Role Admin, Koordinator, atau Superuser yang dapat mengisi alasan Late/Delay SLA!');
    return;
  }

  getEl('slaReasonRecordId').value = r.id;
  getEl('slaReasonType').value = reasonType;
  getEl('slaReasonPlateInfo').textContent = `${r.noPolisi} (${getSupplierDisplayWithSequence(r)})`;

  const titleEl = getEl('slaReasonModalTitle');
  const labelEl = getEl('slaReasonInputLabel');
  const inputEl = getEl('inputSlaReasonText');

  if (reasonType === 'BONGKAR') {
    titleEl.innerHTML = `<i class="fa-solid fa-clock-rotate-left text-amber-600"></i> Input Alasan Delay SLA Bongkar (&gt; 4 Jam)`;
    labelEl.textContent = 'Alasan Mengapa Proses Bongkar Delay (> 4 Jam) - Free Text';
    inputEl.value = r.alasanDelayBongkar || '';
  } else {
    titleEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation text-rose-600"></i> Input Alasan Late SLA Antrian (&gt; 2 Jam)`;
    labelEl.textContent = 'Alasan Mengapa Antrian Bongkar Late (> 2 Jam) - Free Text';
    inputEl.value = r.alasanLateAntrian || '';
  }

  const m = getEl('slaReasonModal');
  if (m) {
    m.classList.remove('hidden');
    m.classList.add('flex');
  }
}

function closeSlaReasonModal() {
  const m = getEl('slaReasonModal');
  if (m) {
    m.classList.add('hidden');
    m.classList.remove('flex');
  }
}

async function handleSaveSlaReasonSubmit(e) {
  e.preventDefault();
  if (!canCurrentUserInputSlaReason()) return;

  const recordId = getEl('slaReasonRecordId').value;
  const reasonType = getEl('slaReasonType').value;
  const textVal = getEl('inputSlaReasonText').value.trim().toUpperCase();

  if (!textVal) {
    alert('Alasan wajib diisi (Free Text)!');
    return;
  }

  const r = findRecordByIdRobust(recordId);
  if (!r) return;

  const nowStr = formatDateTimeFull(new Date());
  const actorName = currentUser ? currentUser.fullName : 'Admin/Koordinator';

  if (reasonType === 'BONGKAR') {
    r.alasanDelayBongkar = textVal;
    r.petugasAlasanBongkar = actorName;
    r.waktuInputAlasanBongkar = nowStr;
  } else {
    r.alasanLateAntrian = textVal;
    r.petugasAlasanAntrian = actorName;
    r.waktuInputAlasanAntrian = nowStr;
  }

  await saveRecordToDB(r, { includePhotos: false });
  closeSlaReasonModal();
  if (selectedUnloadingRecordId === r.id) {
    syncUnloadingFormFuSellerBox(r);
  }
}

// ============================================================================
// 8. MENU FEEDBACK INBOUND: MULTI-TICKET & GROUP CHAT LINTAS DIVISI (v1.5.7)
// ============================================================================
let activeFeedbackChatRecordId = '';
let activeFeedbackChatTicketId = '';
let currentFeedbackChatPhotos = [];

function handleFuSellerSkuLookupInput(val) {
  const code = String(val || '').trim().toUpperCase();
  const descEl = getEl('inputSkuDeskripsiFuSeller');
  if (!code) {
    if (descEl) descEl.value = '';
    return;
  }
  const skuList = (typeof masterSkuRecords !== 'undefined' && Array.isArray(masterSkuRecords))
    ? masterSkuRecords
    : (typeof window !== 'undefined' && Array.isArray(window.masterSkuRecords) ? window.masterSkuRecords : []);
  const found = skuList.find(item => item && String(item.kodeSku || '').trim().toUpperCase() === code);
  if (found && descEl) {
    descEl.value = `${found.skuDeskripsi || ''}${found.skuVarian ? ' (' + found.skuVarian + ')' : ''}`.trim();
  }
}

function getFeedbackRoleBadgeHtml(roleName) {
  const roleStr = String(roleName || 'Staf Operasional').trim();
  const rLow = roleStr.toLowerCase();
  let cls = 'bg-slate-100 text-slate-700 border-slate-200';
  let icon = 'fa-user';
  if (rLow === 'superuser') {
    cls = 'bg-rose-100 text-rose-800 border-rose-300';
    icon = 'fa-user-shield';
  } else if (rLow.includes('koordinator') || rLow.includes('coordinator')) {
    cls = 'bg-purple-100 text-purple-800 border-purple-300';
    icon = 'fa-user-tie';
  } else if (rLow.includes('leader')) {
    cls = 'bg-indigo-100 text-indigo-800 border-indigo-300';
    icon = 'fa-user-check';
  } else if (rLow.includes('qc')) {
    cls = 'bg-amber-100 text-amber-900 border-amber-300';
    icon = 'fa-clipboard-check';
  } else if (rLow.includes('bd') || rLow.includes('partnership')) {
    cls = 'bg-cyan-100 text-cyan-900 border-cyan-300';
    icon = 'fa-handshake';
  } else if (rLow.includes('seller')) {
    cls = 'bg-emerald-100 text-emerald-800 border-emerald-300';
    icon = 'fa-store';
  } else if (rLow.includes('admin')) {
    cls = 'bg-sky-100 text-sky-800 border-sky-300';
    icon = 'fa-user-pen';
  }
  return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[9px] font-extrabold uppercase tracking-wider ${cls}"><i class="fa-solid ${icon} text-[8px]"></i>${opsSafeEscapeHtml(roleStr)}</span>`;
}

function updateFeedbackInboundBadgeUI() {
  const records = (typeof allRecords !== 'undefined' && Array.isArray(allRecords)) ? allRecords : [];
  let waitingVehicles = 0;
  let openTicketsTotal = 0;
  let totalCases = 0;
  records.forEach(r => {
    if (!r || r.status === 'Tolak') return;
    const subs = getFuSellerSubmissions(r);
    if (!r.waktuFuSeller && subs.length === 0) return;
    totalCases++;
    const slaFu = typeof calculateSlaFuSellerStatus === 'function'
      ? calculateSlaFuSellerStatus(r)
      : { code: r.waktuDoneFeedback ? 'DONE_FEEDBACK' : 'WAITING_FEEDBACK', openTickets: subs.filter(s => !s.isDone).length };
    if (slaFu.code === 'WAITING_FEEDBACK') {
      waitingVehicles++;
      openTicketsTotal += (slaFu.openTickets || 1);
    }
  });
  const navBadge = getEl('navBadgeFeedbackInbound');
  if (navBadge) {
    if (waitingVehicles > 0) {
      navBadge.textContent = `${waitingVehicles} Open`;
      navBadge.className = 'ml-auto px-2 py-0.5 text-[10px] font-extrabold rounded-full bg-orange-100 text-orange-800 border border-orange-300 animate-pulse';
    } else {
      navBadge.textContent = '';
      navBadge.className = 'hidden';
    }
  }
  const db11Badge = getEl('cloudDb11CountBadge');
  if (db11Badge) {
    db11Badge.textContent = `${totalCases} Kasus (${openTicketsTotal} Open)`;
  }
}

function getFeedbackInboundRecordsFiltered() {
  const records = (typeof allRecords !== 'undefined' && Array.isArray(allRecords)) ? allRecords : [];
  const statusEl = getEl('filterFeedbackStatus');
  if (statusEl && !statusEl.dataset.userTouched && !statusEl.value) {
    statusEl.value = 'WAITING';
  }
  const statusFilter = (statusEl?.value || 'WAITING').toUpperCase();
  const katFilter = (getEl('filterFeedbackKategori')?.value || 'ALL').toUpperCase();
  const dateMode = (getEl('filterFeedbackDateMode')?.value || 'ALL').toUpperCase();
  const customDate = (getEl('filterFeedbackCustomDate')?.value || '').trim();
  const q = (getEl('searchFeedbackInboundInput')?.value || '').trim().toLowerCase();
  const todayStr = typeof getTodayDateStr === 'function' ? getTodayDateStr() : '';

  const customWrap = getEl('filterFeedbackCustomDateWrap');
  if (customWrap) {
    customWrap.classList.toggle('hidden', dateMode !== 'CUSTOM_DATE');
  }

  return records.filter(r => {
    if (!r || r.status === 'Tolak') return false;
    const subs = getFuSellerSubmissions(r);
    if (!r.waktuFuSeller && subs.length === 0) return false;

    const slaFu = typeof calculateSlaFuSellerStatus === 'function'
      ? calculateSlaFuSellerStatus(r)
      : { code: r.waktuDoneFeedback ? 'DONE_FEEDBACK' : 'WAITING_FEEDBACK' };

    if (statusFilter === 'WAITING' && slaFu.code !== 'WAITING_FEEDBACK') return false;
    if (statusFilter === 'DONE' && slaFu.code !== 'DONE_FEEDBACK') return false;

    if (dateMode === 'TODAY') {
      const recDate = String(r.tanggal || (r.waktuMasuk ? r.waktuMasuk.split(' ')[0] : '')).trim();
      if (recDate !== todayStr && slaFu.code !== 'WAITING_FEEDBACK') return false;
    } else if (dateMode === 'CUSTOM_DATE' && customDate) {
      const recDate = String(r.tanggal || (r.waktuMasuk ? r.waktuMasuk.split(' ')[0] : '')).trim();
      if (recDate !== customDate) return false;
    }

    if (katFilter !== 'ALL') {
      const matchKat = String(r.kolomFuSeller || '').toUpperCase() === katFilter ||
        subs.some(s => String(s.kolom || s.kategoriKendala || '').toUpperCase() === katFilter);
      if (!matchKat) return false;
    }

    if (q) {
      const suppSeq = typeof getSupplierDisplayWithSequence === 'function' ? getSupplierDisplayWithSequence(r) : (r.namaSupplier || '');
      const ticketBlob = subs.map((s, idx) => {
        const tCode = s.ticketCode || ('#TKT-' + String(idx + 1).padStart(3, '0'));
        const msgs = Array.isArray(s.messages) ? s.messages.map(m => `${m.senderName || ''} ${m.senderRole || ''} ${m.text || m.messageText || ''}`).join(' ') : '';
        return `${tCode} ${s.ticketId || ''} ${s.kolom || ''} ${s.skuKode || ''} ${s.skuDeskripsi || ''} ${s.catatan || ''} ${s.catatanDoneFeedback || ''} ${msgs}`;
      }).join(' ');
      const hay = `${r.noAntrian || ''} ${r.noPolisi || ''} ${r.tipeKendaraan || ''} ${r.namaSupplier || ''} ${suppSeq} ${r.namaBrand || ''} ${r.kolomFuSeller || ''} ${r.catatanFuSeller || ''} ${ticketBlob}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  }).sort((a, b) => {
    const slaA = typeof calculateSlaFuSellerStatus === 'function' ? calculateSlaFuSellerStatus(a) : { code: 'DONE_FEEDBACK' };
    const slaB = typeof calculateSlaFuSellerStatus === 'function' ? calculateSlaFuSellerStatus(b) : { code: 'DONE_FEEDBACK' };
    if (slaA.code === 'WAITING_FEEDBACK' && slaB.code !== 'WAITING_FEEDBACK') return -1;
    if (slaA.code !== 'WAITING_FEEDBACK' && slaB.code === 'WAITING_FEEDBACK') return 1;
    return Number(b.updatedAtMs || 0) - Number(a.updatedAtMs || 0);
  });
}

function resetFeedbackInboundFilters() {
  const statusEl = getEl('filterFeedbackStatus');
  if (statusEl) {
    statusEl.value = 'WAITING';
    delete statusEl.dataset.userTouched;
  }
  if (getEl('filterFeedbackKategori')) getEl('filterFeedbackKategori').value = 'ALL';
  if (getEl('filterFeedbackDateMode')) getEl('filterFeedbackDateMode').value = 'ALL';
  if (getEl('filterFeedbackCustomDate')) getEl('filterFeedbackCustomDate').value = typeof getTodayDateStr === 'function' ? getTodayDateStr() : '';
  if (getEl('filterFeedbackCustomDateWrap')) getEl('filterFeedbackCustomDateWrap').classList.add('hidden');
  if (getEl('searchFeedbackInboundInput')) getEl('searchFeedbackInboundInput').value = '';
  renderFeedbackInboundSection();
}

function populateFeedbackNewTicketRecordOptions() {
  const sel = getEl('feedbackQuickNewTicketRecordSelect');
  if (!sel) return;
  const eligible = getEligibleFuArmadaRecords();
  const curVal = sel.value;
  sel.innerHTML = `<option value="">-- Pilih Armada Inbound (Untuk Buat Ticket Baru) --</option>` +
    eligible.map(r => {
      const supp = typeof getSupplierDisplayWithSequence === 'function' ? getSupplierDisplayWithSequence(r) : (r.namaSupplier || '-');
      return `<option value="${opsSafeEscapeHtml(r.id)}" ${r.id === curVal ? 'selected' : ''}>#${opsSafeEscapeHtml(r.noAntrian || '-')} - ${opsSafeEscapeHtml(r.noPolisi || '-')} (${opsSafeEscapeHtml(supp)})</option>`;
    }).join('');
}

function openNewTicketFromFeedbackInbound() {
  const canCreate = (typeof canCurrentUserCreateFuTicket === 'function' && canCurrentUserCreateFuTicket()) || canCurrentUserTriggerFuSeller();
  if (!canCreate) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin untuk membuat Ticket Kendala Baru!');
    return;
  }
  openFuSellerModal(null, { allowArmadaSelect: true });
}

function getShortFeedbackCategoryLabel(rawCat) {
  const s = String(rawCat || '').trim().toUpperCase();
  if (!s) return 'Kendala';
  if (s.includes('DAMAGE')) return 'Damage';
  if (s.includes('NED') || s.includes('EXPIRED')) return 'NED';
  if (s.includes('KEMASAN')) return 'Kemasan';
  if (s.includes('LAINNYA')) return 'Lainnya';
  return s.length > 18 ? s.slice(0, 18) + '…' : s;
}

function getFeedbackAvatarMeta(senderName, senderRole) {
  const cleanName = String(senderName || 'P').trim();
  const parts = cleanName.split(/\s+/).filter(Boolean);
  const initials = parts.length >= 2
    ? (parts[0][0] + parts[1][0]).toUpperCase()
    : cleanName.slice(0, 2).toUpperCase();
  const rLow = String(senderRole || '').toLowerCase();
  let bg = 'bg-[#1d236e] text-white';
  if (rLow === 'superuser') bg = 'bg-rose-600 text-white';
  else if (rLow.includes('koordinator') || rLow.includes('coordinator')) bg = 'bg-purple-700 text-white';
  else if (rLow.includes('leader')) bg = 'bg-indigo-700 text-white';
  else if (rLow.includes('qc')) bg = 'bg-amber-600 text-white';
  else if (rLow.includes('bd') || rLow.includes('partnership')) bg = 'bg-cyan-700 text-white';
  else if (rLow.includes('seller')) bg = 'bg-emerald-700 text-white';
  else if (rLow.includes('admin')) bg = 'bg-[#0077d8] text-white';
  return { initials: initials || 'ST', bg };
}

function renderFeedbackInboundSection() {
  updateFeedbackInboundBadgeUI();
  populateFeedbackNewTicketRecordOptions();

  const statusEl = getEl('filterFeedbackStatus');
  if (statusEl && !statusEl.dataset.userTouched && !statusEl.value) {
    statusEl.value = 'WAITING';
  }

  const katSelect = getEl('filterFeedbackKategori');
  if (katSelect && katSelect.options.length <= 1) {
    const custom = getStoredCustomFuKategori();
    const allKat = Array.from(new Set([...DEFAULT_FU_SELLER_KATEGORI, ...custom]));
    const curKat = katSelect.value || 'ALL';
    katSelect.innerHTML = `<option value="ALL">Semua Kategori Kendala</option>` +
      allKat.map(k => `<option value="${opsSafeEscapeHtml(k)}" ${k === curKat ? 'selected' : ''}>${opsSafeEscapeHtml(k)}</option>`).join('');
  }

  const filtered = getFeedbackInboundRecordsFiltered();
  const countBadge = getEl('feedbackInboundCountBadge');
  if (countBadge) {
    countBadge.textContent = `${filtered.length} Armada`;
  }

  const container = getEl('feedbackInboundCardList');
  if (!container) return;

  if (filtered.length === 0) {
    const curStatus = (statusEl?.value || 'WAITING').toUpperCase();
    const emptyMsg = curStatus === 'WAITING'
      ? 'Tidak ada armada dengan status Waiting Feedback saat ini. Ubah filter status ke "Semua Status Feedback" untuk melihat riwayat.'
      : 'Belum ada data tiket kendala yang sesuai dengan filter pencarian.';
    container.className = 'flex flex-col flex-1';
    container.innerHTML = `
      <div class="w-full h-full flex-1 min-h-[380px] py-16 px-4 flex flex-col items-center justify-center text-center bg-[#f8fbff] rounded-2xl border-2 border-dashed border-[#d0e2f5]">
        <div class="w-16 h-16 rounded-2xl bg-[#e0f2fe] text-[#0077d8] flex items-center justify-center text-3xl mb-3 shadow-2xs">
          <i class="fa-solid fa-comments"></i>
        </div>
        <h3 class="font-extrabold text-sm sm:text-base text-[#1d236e]">Tidak Ada Armada Ditampilkan</h3>
        <p class="text-xs text-slate-500 mt-1 max-w-md mx-auto">${emptyMsg}</p>
      </div>
    `;
    return;
  }

  container.className = 'grid grid-cols-1 xl:grid-cols-2 gap-3.5 content-start flex-1';
  const canCreateTicket = (typeof canCurrentUserCreateFuTicket === 'function' && canCurrentUserCreateFuTicket()) || canCurrentUserTriggerFuSeller();

  container.innerHTML = filtered.map(r => {
    const subs = getFuSellerSubmissions(r);
    const slaFu = typeof calculateSlaFuSellerStatus === 'function'
      ? calculateSlaFuSellerStatus(r)
      : { code: r.waktuDoneFeedback ? 'DONE_FEEDBACK' : 'WAITING_FEEDBACK', durationText: '00:00:00', isRunning: !r.waktuDoneFeedback, totalTickets: subs.length || 1, openTickets: subs.filter(s => !s.isDone).length, doneTickets: subs.filter(s => s.isDone).length };
    const isWaiting = slaFu.code === 'WAITING_FEEDBACK';
    const suppSeq = typeof getSupplierDisplayWithSequence === 'function' ? getSupplierDisplayWithSequence(r) : (r.namaSupplier || '-');
    const safeId = oxyEscapeJsAttr(r.id || '');
    const gateInShort = (r.waktuMasuk || '-').split(' ')[1] || r.waktuMasuk || '-';

    // Ringkasan muatan / SJ-PO untuk Baris 2
    const cargoParts = [];
    if (r.totalPcs) cargoParts.push(`${opsSafeEscapeHtml(r.totalPcs)} Pcs`);
    if (r.totalKoli) cargoParts.push(`${opsSafeEscapeHtml(r.totalKoli)} Koli`);
    if (r.totalPalet) cargoParts.push(`${opsSafeEscapeHtml(r.totalPalet)} Palet`);
    const docRef = r.noSuratJalan || r.nomorPoAsn || r.noPo || '';
    const cargoSummaryHtml = cargoParts.length > 0
      ? cargoParts.map(p => `<span class="px-2 py-0.5 rounded-md bg-[#f8fafc] border border-[#d0e2f5] font-mono font-bold text-[10.5px] text-slate-700">${p}</span>`).join('')
      : (docRef
        ? `<span class="px-2 py-0.5 rounded-md bg-[#f0f7ff] border border-[#bae6fd] font-mono font-bold text-[10.5px] text-[#1d236e]"><i class="fa-solid fa-file-lines mr-1 text-[#0077d8]"></i>${opsSafeEscapeHtml(docRef)}</span>`
        : `<span class="text-[10.5px] font-mono text-slate-400">Tgl: ${opsSafeEscapeHtml(r.tanggal || '-')}</span>`);

    // Chip tiket kendala untuk Baris 3
    const ticketChipsHtml = subs.map((s, idx) => {
      const tCode = s.ticketCode || ('#TKT-' + String(idx + 1).padStart(3, '0'));
      const tId = oxyEscapeJsAttr(s.ticketId || s.id || ('TKT-' + (idx + 1)));
      const sDone = Boolean(s.isDone || s.status === 'DONE');
      const mCount = Array.isArray(s.messages) ? s.messages.length : 1;
      const shortCat = getShortFeedbackCategoryLabel(s.kolom || s.kategoriKendala);
      return `
        <button type="button" onclick="event.stopPropagation(); openFeedbackInboundForRecord('${safeId}', '${tId}')"
          class="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10.5px] font-bold transition cursor-pointer ${
            sDone
              ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
              : 'bg-orange-50 hover:bg-orange-100 text-orange-900 border-orange-300'
          }" title="${opsSafeEscapeHtml(tCode)} - ${opsSafeEscapeHtml(s.kolom || s.kategoriKendala || '-')}">
          <span class="font-mono font-extrabold ${sDone ? 'text-emerald-700' : 'text-orange-700'}">${opsSafeEscapeHtml(tCode)}</span>
          <span class="text-[10px]">[${opsSafeEscapeHtml(shortCat)}]</span>
          <span class="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[9.5px] font-extrabold ${sDone ? 'bg-emerald-200/80 text-emerald-900' : 'bg-orange-200/80 text-orange-950'}">
            <i class="fa-regular fa-comment-dots"></i>${mCount}
          </span>
        </button>
      `;
    }).join('');

    return `
      <div onclick="openFeedbackInboundForRecord('${safeId}')"
        class="oxy-interactive-card rounded-2xl bg-white border ${isWaiting ? 'border-orange-300 hover:border-orange-500' : 'border-[#d0e2f5] hover:border-[#0077d8]'} p-3.5 shadow-2xs hover:shadow-md transition-all duration-150 flex flex-col gap-2.5 cursor-pointer">
        
        <!-- BARIS 1: Header Status & Identitas Kendaraan -->
        <div class="flex items-center justify-between gap-2 flex-wrap pb-2 border-b border-slate-100">
          <div class="flex items-center gap-1.5 flex-wrap min-w-0">
            <span class="bg-[#141952] text-white font-mono font-extrabold text-[11px] px-2 py-0.5 rounded-md shrink-0">#${opsSafeEscapeHtml(r.noAntrian || '-')}</span>
            <span class="font-mono font-extrabold text-sm text-slate-900">${opsSafeEscapeHtml(r.noPolisi || '-')}</span>
            <span class="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-[#1d236e] border border-[#d0e2f5]">${opsSafeEscapeHtml(r.tipeKendaraan || '-')}</span>
            <span class="inline-flex items-center gap-1 font-mono text-[10.5px] text-slate-500 ml-0.5">
              <i class="fa-regular fa-clock text-[#0077d8] text-[10px]"></i>${opsSafeEscapeHtml(gateInShort)}
            </span>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide ${
              isWaiting
                ? 'bg-orange-100 text-orange-800 border border-orange-300 animate-pulse'
                : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
            }">
              <i class="fa-solid ${isWaiting ? 'fa-clock' : 'fa-circle-check'} mr-1"></i>${isWaiting ? 'Waiting Feedback' : 'Done Feedback'}
            </span>
            <span class="font-mono font-extrabold text-[11px] px-2 py-0.5 rounded-md ${isWaiting ? 'bg-orange-600 text-white' : 'bg-emerald-700 text-white'}" ${slaFu.isRunning ? `data-live-fuseller-timer="${opsSafeEscapeHtml(r.id)}"` : ''}>
              ${slaFu.durationText}
            </span>
          </div>
        </div>

        <!-- BARIS 2: Logistik & Volume Muatan -->
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-1.5 min-w-0 flex-1">
            <span class="font-extrabold text-xs sm:text-[13px] text-[#0077d8] uppercase truncate">${opsSafeEscapeHtml(suppSeq)}</span>
            <span class="text-slate-300 shrink-0">&bull;</span>
            <span class="text-xs font-bold text-slate-700 truncate">${opsSafeEscapeHtml(r.namaBrand || '-')}</span>
          </div>
          <div class="flex items-center gap-1 flex-wrap shrink-0">
            ${cargoSummaryHtml}
          </div>
        </div>

        <!-- BARIS 3: Status Tiket Kendala & Aksi Cepat -->
        <div class="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-slate-100" onclick="event.stopPropagation()">
          <div class="flex items-center gap-1.5 flex-wrap min-w-0 flex-1">
            ${ticketChipsHtml}
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" onclick="openFeedbackInboundForRecord('${safeId}')"
              class="py-1.5 px-3 rounded-xl bg-[#1d236e] hover:bg-[#0077d8] text-white font-extrabold text-[11px] transition flex items-center gap-1.5 cursor-pointer shadow-2xs">
              <i class="fa-solid fa-comments"></i>
              <span>Buka Diskusi Chat</span>
            </button>
            ${canCreateTicket ? `
              <button type="button" onclick="openFuSellerModal('${safeId}')"
                class="py-1.5 px-2.5 rounded-xl bg-orange-50 hover:bg-orange-600 text-orange-700 hover:text-white border border-orange-200 font-extrabold text-[11px] transition flex items-center gap-1 cursor-pointer"
                title="Tambah Tiket Kendala Baru pada Armada Ini">
                <i class="fa-solid fa-plus"></i>
                <span>Buat Tiket</span>
              </button>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

async function openFeedbackInboundForRecord(recordId, preferredTicketId = '') {
  const r = findRecordByIdRobust(recordId);
  if (!r) return;
  activeFeedbackChatRecordId = r.id;

  const modal = getEl('feedbackInboundChatModal');
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  // Render initial state immediately before async server hydration
  const subsInit = getFuSellerSubmissions(r);
  if (preferredTicketId) {
    activeFeedbackChatTicketId = preferredTicketId;
  } else if (subsInit.length > 0) {
    const firstOpen = subsInit.find(s => !s.isDone);
    activeFeedbackChatTicketId = (firstOpen && (firstOpen.ticketId || firstOpen.id)) || subsInit[0].ticketId || subsInit[0].id || 'TKT-1';
  } else {
    activeFeedbackChatTicketId = '';
  }
  currentFeedbackChatPhotos = [];
  renderFeedbackInboundChatModal();

  try {
    if (typeof ensureRecordFuSellerLoaded === 'function') {
      await ensureRecordFuSellerLoaded(r.id);
    }
    if (typeof fetchRecordFuTicketsAndMessagesFromDB11 === 'function') {
      await fetchRecordFuTicketsAndMessagesFromDB11(r.id);
    }
  } catch (e) {}

  const subsAfter = getFuSellerSubmissions(r);
  if (!activeFeedbackChatTicketId && subsAfter.length > 0) {
    const firstOpen = subsAfter.find(s => !s.isDone);
    activeFeedbackChatTicketId = (firstOpen && (firstOpen.ticketId || firstOpen.id)) || subsAfter[0].ticketId || subsAfter[0].id || 'TKT-1';
  }
  renderFeedbackInboundChatModal();
}

function closeFeedbackInboundChatModal() {
  const modal = getEl('feedbackInboundChatModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
  activeFeedbackChatRecordId = '';
  activeFeedbackChatTicketId = '';
  currentFeedbackChatPhotos = [];
}

function refreshOpenFeedbackChatModalIfMatch(recordId, selectTicketId = '') {
  if (!activeFeedbackChatRecordId || String(activeFeedbackChatRecordId) !== String(recordId)) return;
  const modal = getEl('feedbackInboundChatModal');
  if (!modal || modal.classList.contains('hidden')) return;
  if (selectTicketId) activeFeedbackChatTicketId = selectTicketId;
  renderFeedbackInboundChatModal();
}

function selectFeedbackInboundTicket(recordId, ticketId) {
  activeFeedbackChatRecordId = recordId;
  activeFeedbackChatTicketId = ticketId;
  currentFeedbackChatPhotos = [];
  renderFeedbackInboundChatModal();
}

function renderFeedbackInboundChatModal() {
  const r = findRecordByIdRobust(activeFeedbackChatRecordId);
  if (!r) {
    closeFeedbackInboundChatModal();
    return;
  }

  const subs = getFuSellerSubmissions(r);
  const slaFu = typeof calculateSlaFuSellerStatus === 'function'
    ? calculateSlaFuSellerStatus(r)
    : { code: r.waktuDoneFeedback ? 'DONE_FEEDBACK' : 'WAITING_FEEDBACK', durationText: '00:00:00', isRunning: !r.waktuDoneFeedback, openTickets: subs.filter(s => !s.isDone).length, doneTickets: subs.filter(s => s.isDone).length, totalTickets: subs.length };

  const suppSeq = typeof getSupplierDisplayWithSequence === 'function' ? getSupplierDisplayWithSequence(r) : (r.namaSupplier || '-');
  const titleEl = getEl('feedbackChatVehicleTitle');
  if (titleEl) {
    titleEl.innerHTML = `#${opsSafeEscapeHtml(r.noAntrian || '-')} &bull; ${opsSafeEscapeHtml(r.noPolisi || '-')} <span class="text-xs font-bold text-indigo-200">(${opsSafeEscapeHtml(suppSeq)})</span>`;
  }
  const subEl = getEl('feedbackChatVehicleSub');
  if (subEl) {
    subEl.innerHTML = `Brand: <strong>${opsSafeEscapeHtml(r.namaBrand || '-')}</strong> &bull; ${slaFu.openTickets} Open / ${slaFu.doneTickets} Done &bull; SLA: <span class="font-mono font-extrabold" ${slaFu.isRunning ? `data-live-fuseller-timer="${opsSafeEscapeHtml(r.id)}"` : ''}>${slaFu.durationText}</span> &bull; Sinkronisasi Realtime`;
  }

  const countPillEl = getEl('feedbackChatTicketCountPill');
  if (countPillEl) {
    countPillEl.textContent = `${subs.length} Tiket`;
  }

  const btnNewTicketModal = getEl('btnFeedbackModalNewTicket');
  const canCreateTicket = (typeof canCurrentUserCreateFuTicket === 'function' && canCurrentUserCreateFuTicket()) || canCurrentUserTriggerFuSeller();
  if (btnNewTicketModal) {
    btnNewTicketModal.classList.toggle('hidden', !canCreateTicket);
    btnNewTicketModal.onclick = () => openFuSellerModal(r.id);
  }

  const ticketListEl = getEl('feedbackChatTicketList');
  const activeHeaderEl = getEl('feedbackActiveTicketHeader');
  const messagesEl = getEl('feedbackChatMessagesContainer');
  const inputFormEl = getEl('feedbackChatInputForm');

  if (subs.length === 0) {
    if (ticketListEl) ticketListEl.innerHTML = `<div class="p-4 text-xs text-slate-400 text-center">Belum ada tiket.</div>`;
    if (activeHeaderEl) activeHeaderEl.innerHTML = '';
    if (messagesEl) messagesEl.innerHTML = `<div class="p-8 text-center text-xs text-slate-400">Belum ada tiket kendala untuk armada ini.</div>`;
    if (inputFormEl) inputFormEl.classList.add('hidden');
    return;
  }

  let activeIdx = subs.findIndex((s, i) => {
    const tid = s.ticketId || s.id || ('TKT-' + (i + 1));
    return String(tid) === String(activeFeedbackChatTicketId);
  });
  if (activeIdx === -1) {
    activeIdx = 0;
    activeFeedbackChatTicketId = subs[0].ticketId || subs[0].id || 'TKT-1';
  }
  const activeSub = subs[activeIdx];
  const activeTCode = activeSub.ticketCode || ('#TKT-' + String(activeIdx + 1).padStart(3, '0'));
  const activeTId = activeSub.ticketId || activeSub.id || ('TKT-' + (activeIdx + 1));
  const isTicketDone = isFeedbackTicketLocked(activeSub, r);

  if (ticketListEl) {
    ticketListEl.innerHTML = subs.map((s, idx) => {
      const tCode = s.ticketCode || ('#TKT-' + String(idx + 1).padStart(3, '0'));
      const tId = s.ticketId || s.id || ('TKT-' + (idx + 1));
      const isSelected = idx === activeIdx;
      const sDone = Boolean(s.isDone || s.status === 'DONE');
      const msgsArr = Array.isArray(s.messages) ? s.messages : [];
      const mCount = msgsArr.length || 1;
      const lastMsg = msgsArr.length > 0 ? msgsArr[msgsArr.length - 1] : null;
      const lastPreview = lastMsg
        ? `${lastMsg.senderName ? lastMsg.senderName + ': ' : ''}${lastMsg.text || lastMsg.messageText || '[Lampiran Foto]'}`
        : (s.catatan || s.catatanAwal || 'Belum ada pesan');
      const lastTimeRaw = (lastMsg && lastMsg.createdAt) || s.waktu || '-';
      const lastTimeShort = String(lastTimeRaw).includes(' ') ? String(lastTimeRaw).split(' ')[1].slice(0, 5) : String(lastTimeRaw).slice(0, 10);

      return `
        <button type="button" onclick="selectFeedbackInboundTicket('${opsSafeEscapeHtml(r.id)}', '${opsSafeEscapeHtml(tId)}')"
          class="w-full text-left p-2.5 rounded-xl border transition flex flex-col gap-1 cursor-pointer relative overflow-hidden ${
            isSelected
              ? 'bg-[#f0f7ff] border-[#0077d8] shadow-xs ring-1 ring-[#0077d8]/20'
              : 'bg-white hover:bg-[#f8fafc] border-slate-200'
          }">
          ${isSelected ? '<span class="absolute left-0 top-0 bottom-0 w-1 bg-[#0077d8]"></span>' : ''}
          <div class="flex items-center justify-between gap-1.5">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="font-mono font-extrabold text-xs ${isSelected ? 'text-[#141952]' : (sDone ? 'text-emerald-700' : 'text-orange-700')}">${opsSafeEscapeHtml(tCode)}</span>
              <span class="px-1.5 py-0.2 rounded text-[9px] font-extrabold uppercase ${
                sDone
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  : 'bg-orange-100 text-orange-800 border border-orange-200'
              }">${sDone ? 'DONE' : 'OPEN'}</span>
            </div>
            <span class="font-mono text-[9.5px] text-slate-400 shrink-0">${opsSafeEscapeHtml(lastTimeShort)}</span>
          </div>
          <div class="text-[11px] font-bold truncate ${isSelected ? 'text-[#1d236e]' : 'text-slate-800'}">${opsSafeEscapeHtml(s.kolom || s.kategoriKendala || '-')}</div>
          ${s.skuKode ? `<div class="font-mono text-[9.5px] truncate text-[#0077d8]">SKU: ${opsSafeEscapeHtml(s.skuKode)}</div>` : ''}
          <div class="flex items-center justify-between gap-2 mt-0.5">
            <span class="text-[10.5px] text-slate-500 truncate flex-1">${opsSafeEscapeHtml(lastPreview)}</span>
            <span class="px-1.5 py-0.2 rounded-full text-[9.5px] font-bold shrink-0 ${isSelected ? 'bg-[#0077d8] text-white' : 'bg-slate-100 text-slate-600'}">
              ${mCount}
            </span>
          </div>
        </button>
      `;
    }).join('');
  }

  const canCloseTicket = (typeof canCurrentUserCloseFuTicket === 'function' && canCurrentUserCloseFuTicket()) || canCurrentUserCompleteFuSeller();
  const canDeleteTicket = (typeof canCurrentUserDeleteFuTicket === 'function' && canCurrentUserDeleteFuTicket()) || canCurrentUserTriggerFuSeller();
  const canReplyChat = typeof canCurrentUserReplyFeedbackChat === 'function' ? canCurrentUserReplyFeedbackChat() : true;

  if (activeHeaderEl) {
    activeHeaderEl.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div class="space-y-0.5 min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="font-mono font-extrabold text-xs px-2 py-0.5 rounded-lg ${isTicketDone ? 'bg-emerald-700 text-white' : 'bg-orange-600 text-white'}">${opsSafeEscapeHtml(activeTCode)}</span>
            <span class="font-extrabold text-xs sm:text-sm text-[#141952]">${opsSafeEscapeHtml(activeSub.kolom || activeSub.kategoriKendala || '-')}</span>
            <span class="px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase ${isTicketDone ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-orange-100 text-orange-800 border border-orange-300'}">
              ${isTicketDone ? '<i class="fa-solid fa-lock mr-1 text-[8.5px]"></i>DONE FEEDBACK / TICKET CLOSED' : '● OPEN'}
            </span>
          </div>
          <div class="text-[11px] text-slate-600 flex items-center gap-2 flex-wrap">
            <span>Dibuka: <strong class="font-mono text-slate-800">${opsSafeEscapeHtml(activeSub.waktu || '-')}</strong> oleh <strong>${opsSafeEscapeHtml(activeSub.createdByName || activeSub.pengirim || '-')}</strong></span>
            ${activeSub.skuKode ? `<span class="px-1.5 py-0.5 rounded bg-[#f0f7ff] text-[#1d236e] border border-[#bae6fd] font-mono text-[10px] font-bold">SKU: ${opsSafeEscapeHtml(activeSub.skuKode)}${activeSub.skuDeskripsi ? ' - ' + opsSafeEscapeHtml(activeSub.skuDeskripsi) : ''}</span>` : ''}
            ${isTicketDone ? `<span class="text-emerald-700 font-semibold">&bull; Selesai: <strong class="font-mono">${opsSafeEscapeHtml(activeSub.waktuDoneFeedback || activeSub.closedAt || '-')}</strong> (${opsSafeEscapeHtml(activeSub.petugasDoneFeedback || activeSub.closedByName || '-')})</span>` : ''}
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          ${(!isTicketDone && canCloseTicket) ? `
            <button type="button" onclick="handleCompleteIndividualFu('${opsSafeEscapeHtml(r.id)}', ${activeIdx})"
              class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[11px] transition flex items-center gap-1 shadow-2xs cursor-pointer">
              <i class="fa-solid fa-circle-check"></i>
              <span>Done Feedback</span>
            </button>
          ` : ''}
          ${canDeleteTicket ? `
            <button type="button" onclick="handleDeleteIndividualFu('${opsSafeEscapeHtml(r.id)}', ${activeIdx})"
              class="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 font-extrabold text-[11px] transition flex items-center gap-1 cursor-pointer"
              title="Hapus ${opsSafeEscapeHtml(activeTCode)}">
              <i class="fa-solid fa-trash-can"></i>
              <span class="hidden sm:inline">Hapus</span>
            </button>
          ` : ''}
        </div>
      </div>
    `;
  }

  const fallbackMsgId = 'MSG-INIT-' + activeIdx;
  const fallbackInitText = activeSub.catatan || activeSub.catatanAwal || '-';
  const messages = Array.isArray(activeSub.messages) && activeSub.messages.length > 0
    ? activeSub.messages
    : [{
        id: fallbackMsgId,
        messageId: fallbackMsgId,
        ticketId: activeTId,
        recordId: r.id,
        senderUsername: activeSub.createdBy || 'qc',
        senderName: activeSub.createdByName || activeSub.pengirim || 'Petugas Inbound',
        senderRole: activeSub.createdByRole || 'QC Inbound',
        text: fallbackInitText,
        messageText: fallbackInitText,
        photos: Array.isArray(activeSub.foto) ? activeSub.foto : [],
        createdAt: activeSub.waktu || '-',
        isSystemEvent: false
      }];

  if (messagesEl) {
    messagesEl.innerHTML = messages.map(msg => {
      if (msg.isSystemEvent) {
        return `
          <div class="flex justify-center my-2">
            <div class="px-3 py-1 rounded-full bg-white border border-emerald-200 text-emerald-800 text-[10.5px] font-bold flex items-center gap-1.5 shadow-2xs">
              <i class="fa-solid fa-circle-check text-emerald-600"></i>
              <span>${opsSafeEscapeHtml(msg.text || msg.messageText || '')}</span>
              <span class="font-mono text-[9.5px] text-emerald-600">(${opsSafeEscapeHtml(msg.createdAt || '')} &bull; ${opsSafeEscapeHtml(msg.senderName || '')})</span>
            </div>
          </div>
        `;
      }
      const isSelf = Boolean(
        currentUser && (
          (msg.senderUsername && String(msg.senderUsername).toLowerCase() === String(currentUser.username || '').toLowerCase()) ||
          (!msg.senderUsername && msg.senderName && String(msg.senderName).toLowerCase() === String(currentUser.fullName || '').toLowerCase())
        )
      );
      const photosArr = Array.isArray(msg.photos) ? msg.photos : [];
      const avatar = getFeedbackAvatarMeta(msg.senderName, msg.senderRole);
      const timeDisplay = String(msg.createdAt || '-');
      const shortTime = timeDisplay.includes(' ') ? timeDisplay.split(' ')[1].slice(0, 5) : timeDisplay;

      return `
        <div class="flex items-end gap-2 ${isSelf ? 'justify-end' : 'justify-start'}">
          ${!isSelf ? `
            <div class="w-8 h-8 rounded-full ${avatar.bg} flex items-center justify-center text-[11px] font-extrabold shrink-0 shadow-2xs" title="${opsSafeEscapeHtml(msg.senderName || 'Petugas')}">
              ${opsSafeEscapeHtml(avatar.initials)}
            </div>
          ` : ''}
          <div class="max-w-[82%] sm:max-w-[72%] flex flex-col ${isSelf ? 'items-end' : 'items-start'}">
            <div class="flex items-center gap-1.5 mb-1 px-1 flex-wrap ${isSelf ? 'justify-end' : 'justify-start'}">
              <span class="font-bold text-[11px] text-slate-700">${opsSafeEscapeHtml(msg.senderName || 'Petugas')}</span>
              ${getFeedbackRoleBadgeHtml(msg.senderRole || 'Staf')}
            </div>
            <div class="px-3.5 py-2.5 rounded-2xl shadow-2xs text-xs leading-relaxed whitespace-pre-line ${
              isSelf
                ? 'bg-[#1d236e] text-white rounded-br-sm'
                : 'bg-white border border-[#d0e2f5] text-slate-800 rounded-bl-sm'
            }">
              <div>${opsSafeEscapeHtml(msg.text || msg.messageText || '')}</div>
              ${photosArr.length > 0 ? `
                <div class="flex flex-wrap gap-1.5 mt-2 pt-2 border-t ${isSelf ? 'border-white/20' : 'border-slate-100'}">
                  ${photosArr.map(src => `
                    <img src="${oxyEscapeHtml(src)}" alt="Lampiran Chat"
                      onclick="openFullscreenImageFromDataUrl(this.src)"
                      class="h-20 w-20 object-cover rounded-xl border ${isSelf ? 'border-white/30' : 'border-slate-200'} cursor-pointer hover:opacity-90 transition shadow-xs" />
                  `).join('')}
                </div>
              ` : ''}
              <div class="flex items-center justify-end gap-1 mt-1 text-[9.5px] font-mono ${isSelf ? 'text-sky-200' : 'text-slate-400'}">
                <span title="${opsSafeEscapeHtml(timeDisplay)}">${opsSafeEscapeHtml(shortTime)}</span>
                ${isSelf ? '<i class="fa-solid fa-check-double text-[9.5px] text-sky-300"></i>' : ''}
              </div>
            </div>
          </div>
          ${isSelf ? `
            <div class="w-8 h-8 rounded-full ${avatar.bg} flex items-center justify-center text-[11px] font-extrabold shrink-0 shadow-2xs" title="${opsSafeEscapeHtml(msg.senderName || 'Anda')}">
              ${opsSafeEscapeHtml(avatar.initials)}
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
    messagesEl.scrollTop = messagesEl.scrollHeight;
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        messagesEl.scrollTop = messagesEl.scrollHeight;
      });
    }
    setTimeout(() => {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }, 30);
  }

  const lockedBannerEl = getEl('feedbackChatLockedBanner');
  const lockedTitleEl = getEl('feedbackChatLockedTitle');
  const lockedMetaEl = getEl('feedbackChatLockedMeta');
  const msgInputEl = getEl('feedbackChatMessageInput');
  const photoInputEl = getEl('feedbackChatPhotoInput');
  const photoLabelEl = getEl('feedbackChatPhotoLabel');
  const submitBtnEl = getEl('feedbackChatSubmitBtn');

  if (lockedBannerEl) {
    if (isTicketDone) {
      const closedTime = activeSub.waktuDoneFeedback || activeSub.closedAt || r.waktuDoneFeedback || '-';
      const closedActor = activeSub.petugasDoneFeedback || activeSub.closedByName || activeSub.closedBy || r.petugasDoneFeedback || '-';
      if (lockedTitleEl) {
        lockedTitleEl.textContent = 'Tiket sudah ditutup — balasan tidak dapat dikirim';
      }
      if (lockedMetaEl) {
        lockedMetaEl.innerHTML = `Ditutup pada <strong class="font-mono">${opsSafeEscapeHtml(closedTime)}</strong> oleh <strong>${opsSafeEscapeHtml(closedActor)}</strong> &bull; Riwayat percakapan dan lampiran lama tetap dapat dibaca.`;
      }
      lockedBannerEl.classList.remove('hidden');
    } else {
      lockedBannerEl.classList.add('hidden');
    }
  }

  if (inputFormEl) {
    inputFormEl.classList.toggle('hidden', !canReplyChat);
  }
  if (msgInputEl) {
    msgInputEl.disabled = isTicketDone || !canReplyChat;
    msgInputEl.placeholder = isTicketDone
      ? 'Tiket sudah ditutup — balasan tidak dapat dikirim'
      : 'Ketik pesan diskusi atau keputusan penanganan kendala...';
    msgInputEl.classList.toggle('bg-slate-100', isTicketDone);
    msgInputEl.classList.toggle('text-slate-400', isTicketDone);
    msgInputEl.classList.toggle('cursor-not-allowed', isTicketDone);
    if (isTicketDone) {
      msgInputEl.value = '';
      msgInputEl.style.height = 'auto';
    }
  }
  if (photoInputEl) {
    photoInputEl.disabled = isTicketDone || !canReplyChat;
  }
  if (photoLabelEl) {
    photoLabelEl.classList.toggle('opacity-50', isTicketDone);
    photoLabelEl.classList.toggle('pointer-events-none', isTicketDone);
    photoLabelEl.classList.toggle('cursor-not-allowed', isTicketDone);
    photoLabelEl.title = isTicketDone ? 'Tiket terkunci — tidak dapat melampirkan foto' : 'Lampirkan Foto Bukti';
  }
  if (submitBtnEl) {
    submitBtnEl.disabled = isTicketDone || !canReplyChat;
    if (isTicketDone) {
      submitBtnEl.className = 'h-10 px-4 rounded-xl bg-slate-300 text-slate-600 font-extrabold text-xs transition flex items-center gap-1.5 cursor-not-allowed shrink-0';
      submitBtnEl.innerHTML = '<i class="fa-solid fa-lock"></i><span>Terkunci</span>';
    } else {
      submitBtnEl.className = 'h-10 px-4 rounded-xl bg-[#0077d8] hover:bg-[#1d236e] text-white font-extrabold text-xs transition flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs';
      submitBtnEl.innerHTML = '<i class="fa-solid fa-paper-plane"></i><span>Kirim</span>';
    }
  }
  if (isTicketDone && currentFeedbackChatPhotos.length > 0) {
    currentFeedbackChatPhotos = [];
  }
  renderFeedbackChatPendingPhotosUI();
}

function isFeedbackTicketLocked(sub, record = null) {
  if (!sub && !record) return false;
  const subStatus = String((sub && sub.status) || '').trim().toUpperCase();
  const hdrStatus = String((record && record.fuSellerCase && record.fuSellerCase.status) || '').trim().toUpperCase();
  return Boolean(
    (sub && (
      sub.isDone ||
      subStatus === 'DONE' ||
      subStatus === 'CLOSED' ||
      subStatus === 'DONE_FEEDBACK' ||
      subStatus === 'TICKET_CLOSED'
    )) ||
    hdrStatus === 'DONE' ||
    hdrStatus === 'CLOSED' ||
    hdrStatus === 'DONE_FEEDBACK' ||
    hdrStatus === 'TICKET_CLOSED'
  );
}

function renderFeedbackChatPendingPhotosUI() {
  const wrap = getEl('feedbackChatPhotoPreviewWrap');
  if (!wrap) return;
  if (!currentFeedbackChatPhotos.length) {
    wrap.innerHTML = '';
    wrap.classList.add('hidden');
    return;
  }
  wrap.classList.remove('hidden');
  wrap.innerHTML = currentFeedbackChatPhotos.map((src, idx) => `
    <div class="relative w-14 h-14 rounded-xl overflow-hidden border border-indigo-200 bg-slate-900 shrink-0">
      <img src="${oxyEscapeHtml(src)}" alt="Lampiran #${idx + 1}" class="w-full h-full object-cover cursor-pointer" onclick="openFullscreenImageFromDataUrl(this.src)" />
      <button type="button" onclick="removeFeedbackChatPendingPhoto(${idx})"
        class="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center text-[9px] font-bold cursor-pointer">
        <i class="fa-solid fa-xmark"></i>
      </button>
    </div>
  `).join('');
}

function removeFeedbackChatPendingPhoto(idx) {
  if (idx >= 0 && idx < currentFeedbackChatPhotos.length) {
    currentFeedbackChatPhotos.splice(idx, 1);
    renderFeedbackChatPendingPhotosUI();
  }
}

function handleFeedbackChatPhotoSelected(event) {
  const r = findRecordByIdRobust(activeFeedbackChatRecordId);
  if (r) {
    const subs = getFuSellerSubmissions(r);
    const activeSub = subs.find((s, i) => String(s.ticketId || s.id || ('TKT-' + (i + 1))) === String(activeFeedbackChatTicketId)) || subs[0];
    if (isFeedbackTicketLocked(activeSub, r)) {
      if (event && event.target) event.target.value = '';
      if (typeof showCustomToast === 'function') {
        showCustomToast('Tiket sudah ditutup — balasan dan lampiran tidak dapat dikirim.', false);
      }
      return;
    }
  }
  const files = Array.from(event.target.files || []);
  if (!files.length) return;
  let remaining = files.length;
  files.forEach(file => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const maxDim = 900;
          const scale = Math.min(1, maxDim / Math.max(img.width || 800, img.height || 600));
          canvas.width = Math.round((img.width || 800) * scale);
          canvas.height = Math.round((img.height || 600) * scale);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          currentFeedbackChatPhotos.push(canvas.toDataURL('image/jpeg', 0.78));
        } catch (e) {
          currentFeedbackChatPhotos.push(reader.result);
        }
        remaining--;
        if (remaining === 0) renderFeedbackChatPendingPhotosUI();
      };
      img.onerror = () => {
        currentFeedbackChatPhotos.push(reader.result);
        remaining--;
        if (remaining === 0) renderFeedbackChatPendingPhotosUI();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
  if (event.target) event.target.value = '';
}

async function handleSendFeedbackChatMessage(event) {
  if (event) event.preventDefault();
  if (typeof canCurrentUserReplyFeedbackChat === 'function' && !canCurrentUserReplyFeedbackChat()) {
    alert('Akses Ditolak: Role Anda tidak memiliki izin untuk mengirim pesan di Group Chat Feedback Inbound!');
    return;
  }

  const r = findRecordByIdRobust(activeFeedbackChatRecordId);
  if (!r) return;
  const subs = getFuSellerSubmissions(r);
  if (!subs.length) return;

  let activeIdx = subs.findIndex((s, i) => String(s.ticketId || s.id || ('TKT-' + (i + 1))) === String(activeFeedbackChatTicketId));
  if (activeIdx === -1) activeIdx = 0;
  const targetSub = subs[activeIdx];
  if (isFeedbackTicketLocked(targetSub, r)) {
    currentFeedbackChatPhotos = [];
    renderFeedbackInboundChatModal();
    if (typeof showCustomToast === 'function') {
      showCustomToast('Tiket sudah ditutup — balasan tidak dapat dikirim.', false);
    } else {
      alert('Tiket sudah ditutup — balasan tidak dapat dikirim.');
    }
    return;
  }
  const msgInput = getEl('feedbackChatMessageInput');
  const textVal = (msgInput ? msgInput.value : '').trim();

  if (!textVal && currentFeedbackChatPhotos.length === 0) {
    if (msgInput) msgInput.focus();
    return;
  }

  const nowStr = formatDateTimeFull(new Date());
  const tId = targetSub.ticketId || targetSub.id || ('TKT-' + (activeIdx + 1));
  const tCode = targetSub.ticketCode || ('#TKT-' + String(activeIdx + 1).padStart(3, '0'));
  const senderUsername = currentUser ? currentUser.username : 'user';
  const senderName = currentUser ? currentUser.fullName : 'Petugas';
  const senderRole = currentUser ? currentUser.role : 'Staf Operasional';

  const msgId = 'MSG-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
  const msgBody = textVal || '[Lampiran Foto Bukti]';
  const newMsg = {
    id: msgId,
    messageId: msgId,
    ticketId: tId,
    recordId: r.id,
    senderUsername,
    senderName,
    senderRole,
    text: msgBody,
    messageText: msgBody,
    photos: currentFeedbackChatPhotos.slice(),
    createdAt: nowStr,
    createdAtMs: Date.now(),
    isSystemEvent: false
  };

  if (!Array.isArray(targetSub.messages)) targetSub.messages = [];
  targetSub.messages.push(newMsg);
  if (currentFeedbackChatPhotos.length > 0) {
    if (!Array.isArray(targetSub.foto)) targetSub.foto = [];
    currentFeedbackChatPhotos.forEach(p => targetSub.foto.push(p));
    targetSub.fotoCount = targetSub.foto.length;
    targetSub.hasFoto = true;
  }

  if (!r.fuSellerCase || typeof r.fuSellerCase !== 'object') {
    r.fuSellerCase = { status: r.waktuDoneFeedback ? 'DONE' : 'PENDING', submissions: subs, firstFuAt: r.waktuFuSeller || nowStr };
  } else {
    r.fuSellerCase.submissions = subs;
  }
  r.updatedAtMs = Date.now();

  if (msgInput) {
    msgInput.value = '';
    msgInput.style.height = 'auto';
  }
  currentFeedbackChatPhotos = [];
  renderFeedbackChatPendingPhotosUI();
  renderFeedbackInboundChatModal();

  try {
    await saveRecordToDB(r, { includePhotos: false });
    if (typeof saveFuTicketToDB11 === 'function') {
      saveFuTicketToDB11(r.id, targetSub).catch(() => null);
    }
    if (typeof saveFuChatMessageToDB11 === 'function') {
      const db11Res = await saveFuChatMessageToDB11(r.id, tId, newMsg).catch(() => null);
      if (db11Res && db11Res.locked) {
        targetSub.messages = (targetSub.messages || []).filter(m => String(m.messageId || m.id) !== String(msgId));
        targetSub.isDone = true;
        targetSub.status = 'DONE';
        renderFeedbackInboundChatModal();
        const lockMsg = db11Res.message || 'Tiket sudah ditutup — balasan tidak dapat dikirim.';
        if (typeof showCustomToast === 'function') {
          showCustomToast(lockMsg, false);
        } else {
          alert(lockMsg);
        }
        return;
      }
    }
  } catch (err) {
    console.warn('[Feedback Chat] Gagal sinkron pesan ke server:', err);
  }

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'FU_CHAT',
      title: `Pesan Baru ${tCode} (${r.noPolisi || '-'})`,
      message: `${senderName} (${senderRole}): ${textVal ? textVal.slice(0, 70) : 'Mengirim foto bukti'}`,
      icon: 'fa-comments',
      badgeClass: 'bg-indigo-100 text-indigo-800',
      recordId: r.id
    });
  }

  if (activeTabName === 'feedbackinbound') {
    renderFeedbackInboundSection();
  }
}

if (typeof window !== 'undefined') {
  window.handleFuSellerSkuLookupInput = handleFuSellerSkuLookupInput;
  window.getFeedbackRoleBadgeHtml = getFeedbackRoleBadgeHtml;
  window.updateFeedbackInboundBadgeUI = updateFeedbackInboundBadgeUI;
  window.getFeedbackInboundRecordsFiltered = getFeedbackInboundRecordsFiltered;
  window.resetFeedbackInboundFilters = resetFeedbackInboundFilters;
  window.openNewTicketFromFeedbackInbound = openNewTicketFromFeedbackInbound;
  window.renderFeedbackInboundSection = renderFeedbackInboundSection;
  window.openFeedbackInboundForRecord = openFeedbackInboundForRecord;
  window.closeFeedbackInboundChatModal = closeFeedbackInboundChatModal;
  window.refreshOpenFeedbackChatModalIfMatch = refreshOpenFeedbackChatModalIfMatch;
  window.selectFeedbackInboundTicket = selectFeedbackInboundTicket;
  window.renderFeedbackInboundChatModal = renderFeedbackInboundChatModal;
  window.handleFeedbackChatPhotoSelected = handleFeedbackChatPhotoSelected;
  window.removeFeedbackChatPendingPhoto = removeFeedbackChatPendingPhoto;
  window.handleSendFeedbackChatMessage = handleSendFeedbackChatMessage;
  window.isFeedbackTicketLocked = isFeedbackTicketLocked;
  window.openPdfDocumentPreviewModal = openPdfDocumentPreviewModal;
  window.closePdfDocumentPreviewModal = closePdfDocumentPreviewModal;
  window.setPdfPreviewZoom = setPdfPreviewZoom;
  window.adjustPdfPreviewZoom = adjustPdfPreviewZoom;
  window.retryPdfPreviewLoad = retryPdfPreviewLoad;
  window.triggerPdfPreviewDownload = triggerPdfPreviewDownload;
  window.downloadRecordPdfSjDo = downloadRecordPdfSjDo;
}

if (typeof window !== 'undefined') {
  window.populateSecurityScheduleDropdown = populateSecurityScheduleDropdown;
  window.handleSupplierScheduleSelect = handleSupplierScheduleSelect;
  window.handleCustomSupplierInput = handleCustomSupplierInput;
  window.getTodayScheduleInboundList = getTodayScheduleInboundList;
  window.openInboundInputModal = openInboundInputModal;
  window.closeInboundInputModal = closeInboundInputModal;
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && window.innerWidth >= 1024) {
        const viewEl = getEl('viewInputSecurity');
        if (viewEl && !viewEl.classList.contains('hidden')) {
          closeInboundInputModal();
        }
      }
    });
  }
}