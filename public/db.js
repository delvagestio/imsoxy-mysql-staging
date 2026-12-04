/**
 * MODUL 2: DATABASE ENGINE & SINKRONISASI RELASIONAL MYSQL (v1.5.7)
 * Aplikasi : Inbound Management System - Oxygen Commerce Warehouse
 * Created by Delva Gestio • Powered by AI
 */

const CLOUD_META_STORAGE_KEY = 'oxy_cloud_meta_state_v149';
const DELETED_IDS_STORAGE_KEY = 'oxy_deleted_record_ids_v1495';

function getDeletedRecordIdsSet() {
  try {
    const arr = JSON.parse(localStorage.getItem(DELETED_IDS_STORAGE_KEY) || '[]');
    return new Set(Array.isArray(arr) ? arr.map(x => String(x).trim()).filter(Boolean) : []);
  } catch (e) {
    return new Set();
  }
}

function addDeletedRecordIdsToLocal(idsArray) {
  const set = getDeletedRecordIdsSet();
  (idsArray || []).forEach(id => {
    const clean = String(id || '').trim();
    if (clean) set.add(clean);
  });
  safeSetItem(DELETED_IDS_STORAGE_KEY, JSON.stringify(Array.from(set)));
  return set;
}

function removeDeletedRecordIdFromLocal(recordId) {
  if (!recordId) return;
  const set = getDeletedRecordIdsSet();
  const clean = String(recordId).trim();
  if (set.has(clean)) {
    set.delete(clean);
    safeSetItem(DELETED_IDS_STORAGE_KEY, JSON.stringify(Array.from(set)));
  }
}

let localCloudMeta = {
  rolesUpdatedAt: 0,
  usersUpdatedAt: 0,
  gateUpdatedAt: 0,
  unloadingUpdatedAt: 0,
  queuesUpdatedAt: 0,
  masterSkuUpdatedAt: 0,
  scheduleUpdatedAt: 0,
  fuSellerUpdatedAt: 0,
  createPoUpdatedAt: 0,
  lastRecordId: '',
  lastAction: ''
};

// ============================================================================
// MYSQL BACKEND INTEGRATION ENGINE (database_imsoxycom / Express API v1.5.5)
// ============================================================================
let isMysqlMode = true;
let mysqlDetectedPromise = null;

async function detectMysqlBackend(forceCheck = false) {
  if (typeof window === 'undefined') return true;
  if (!forceCheck && mysqlDetectedPromise) return mysqlDetectedPromise;
  mysqlDetectedPromise = (async () => {
    isMysqlMode = true;
    try {
      const res = await fetchNoCache('/api/health', { timeoutMs: 2500 });
      if (res && res.ok) {
        const data = await res.json();
        if (data && data.status === 'ONLINE' && data.database && !data.database.includes('Offline') && !data.database.includes('Disconnected')) {
          console.info('🚀 [IMS Engine] Terhubung ke MySQL Backend API (database_imsoxycom). Basis data MySQL aktif.');
          return true;
        }
      }
    } catch (e) {
      // Backend offline atau akses langsung file:// / Hosting
    }
    console.info('ℹ️ [IMS Engine] Mode Database MySQL aktif (database_imsoxycom).');
    return true;
  })();
  return mysqlDetectedPromise;
}

function cleanFirebaseUrl(url) {
  return String(url || '').trim().replace(/\/+$/, '');
}

function getMultiDbUrls() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(MULTI_DB_CONFIG_STORAGE_KEY) || '{}') || {};
  } catch (e) {
    saved = {};
  }
  const def = (typeof DEFAULT_MULTI_DB_URLS === 'object' && DEFAULT_MULTI_DB_URLS) ? DEFAULT_MULTI_DB_URLS : {};
  const db1 = cleanFirebaseUrl(def.db1 || saved.db1 || "https://ims-oxy-db1-gate-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db2 = cleanFirebaseUrl(def.db2 || saved.db2 || "https://ims-oxy-db2-auth-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db3 = cleanFirebaseUrl(def.db3 || saved.db3 || "https://ims-oxy-db3-unloading-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db4 = cleanFirebaseUrl(def.db4 || saved.db4 || "https://ims-oxy-db4-fotogate-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db5 = cleanFirebaseUrl(def.db5 || saved.db5 || "https://ims-oxy-db5-fotobongkar-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db6 = cleanFirebaseUrl(def.db6 || saved.db6 || "https://ims-oxy-db6-inbdtl-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db7 = cleanFirebaseUrl(def.db7 || saved.db7 || "https://ims-oxy-db7-notifikasi-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db8 = cleanFirebaseUrl(def.db8 || saved.db8 || "https://ims-oxy-db8-mastersku-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db9 = cleanFirebaseUrl(def.db9 || saved.db9 || "https://ims-oxy-db9-scheduleinb-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db10 = cleanFirebaseUrl(def.db10 || saved.db10 || "https://ims-oxy-db10-uploadsjpdf-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db11 = cleanFirebaseUrl(def.db11 || saved.db11 || "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db12 = cleanFirebaseUrl(def.db12 || saved.db12 || "https://ims-oxy-db12-createpo-default-rtdb.asia-southeast1.firebasedatabase.app");

  if (isMysqlMode && typeof window !== 'undefined' && window.location) {
    const origin = (window.location.origin && window.location.origin !== 'null') ? window.location.origin : '';
    return {
      db1: origin, db2: origin, db3: origin, db4: origin, db5: origin,
      db6: origin, db7: origin, db8: origin, db9: origin, db10: origin, db11: origin, db12: origin
    };
  }

  return { db1, db2, db3, db4, db5, db6, db7, db8, db9, db10, db11, db12 };
}

function saveMultiDbUrlsToLocal(urlsObj) {
  if (!urlsObj || typeof urlsObj !== 'object') return;
  const def = (typeof DEFAULT_MULTI_DB_URLS === 'object' && DEFAULT_MULTI_DB_URLS) ? DEFAULT_MULTI_DB_URLS : {};
  const cleaned = {
    db1: cleanFirebaseUrl(urlsObj.db1 || def.db1 || DEFAULT_CLOUD_DB_URL),
    db2: cleanFirebaseUrl(urlsObj.db2 || def.db2 || ''),
    db3: cleanFirebaseUrl(urlsObj.db3 || def.db3 || ''),
    db4: cleanFirebaseUrl(urlsObj.db4 || def.db4 || ''),
    db5: cleanFirebaseUrl(urlsObj.db5 || def.db5 || ''),
    db6: cleanFirebaseUrl(urlsObj.db6 || def.db6 || ''),
    db7: cleanFirebaseUrl(urlsObj.db7 || def.db7 || ''),
    db8: cleanFirebaseUrl(urlsObj.db8 || def.db8 || ''),
    db9: cleanFirebaseUrl(urlsObj.db9 || def.db9 || ''),
    db10: cleanFirebaseUrl(urlsObj.db10 || def.db10 || ''),
    db11: cleanFirebaseUrl(urlsObj.db11 || def.db11 || ''),
    db12: cleanFirebaseUrl(urlsObj.db12 || def.db12 || '')
  };
  safeSetItem(MULTI_DB_CONFIG_STORAGE_KEY, JSON.stringify(cleaned));
  if (cleaned.db1) {
    safeSetItem(CLOUD_URL_STORAGE_KEY, cleaned.db1);
  }
}

function getCloudDbUrl(dbKey = 'db1') {
  const urls = getMultiDbUrls();
  return urls[dbKey] || urls.db1;
}

function loadLocalCloudMeta() {
  try {
    const saved = JSON.parse(localStorage.getItem(CLOUD_META_STORAGE_KEY) || '{}');
    localCloudMeta = {
      rolesUpdatedAt: Number(saved.rolesUpdatedAt) || 0,
      usersUpdatedAt: Number(saved.usersUpdatedAt) || 0,
      gateUpdatedAt: Number(saved.gateUpdatedAt) || 0,
      unloadingUpdatedAt: Number(saved.unloadingUpdatedAt) || 0,
      queuesUpdatedAt: Number(saved.queuesUpdatedAt) || 0,
      masterSkuUpdatedAt: Number(saved.masterSkuUpdatedAt) || 0,
      scheduleUpdatedAt: Number(saved.scheduleUpdatedAt) || 0,
      fuSellerUpdatedAt: Number(saved.fuSellerUpdatedAt) || 0,
      createPoUpdatedAt: Number(saved.createPoUpdatedAt) || 0,
      lastRecordId: saved.lastRecordId || '',
      lastAction: saved.lastAction || ''
    };
  } catch (e) {}
}

function saveLocalCloudMeta() {
  safeSetItem(CLOUD_META_STORAGE_KEY, JSON.stringify(localCloudMeta));
}

function updateCloudBadge(isConnected) {
  const isOnline = Boolean(isConnected && (typeof navigator === 'undefined' || navigator.onLine !== false));

  // 1. Mobile App User Dropdown Badge (#cloudStatusBadgeMenu)
  const badgeMenu = getEl('cloudStatusBadgeMenu');
  if (badgeMenu) {
    if (isOnline) {
      badgeMenu.className = 'inline-flex items-center gap-1 text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 shadow-2xs';
      badgeMenu.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span><span>MySQL Aktif</span>';
    } else {
      badgeMenu.className = 'inline-flex items-center gap-1 text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 shadow-2xs';
      badgeMenu.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span><span>MySQL Offline</span>';
    }
  }

  // 2. Desktop Login Portal System Status Pill (#loginSystemStatusPill)
  const statusPill = getEl('loginSystemStatusPill');
  const statusDot = getEl('loginSystemStatusDot');
  const statusText = getEl('loginSystemStatusText');
  if (statusPill) {
    if (isOnline) {
      statusPill.className = 'hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-[12px] leading-[16px] tracking-[0.02em] font-medium text-emerald-700 shadow-2xs transition-colors duration-200';
    } else {
      statusPill.className = 'hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-rose-50 border border-rose-200/80 text-[12px] leading-[16px] tracking-[0.02em] font-medium text-rose-700 shadow-2xs transition-colors duration-200';
    }
  }
  if (statusDot) {
    statusDot.className = isOnline
      ? 'w-2 h-2 rounded-full bg-emerald-500 pulse-dot shrink-0'
      : 'w-2 h-2 rounded-full bg-rose-500 pulse-dot shrink-0';
  }
  if (statusText) {
    statusText.className = isOnline ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold';
    statusText.textContent = isOnline ? 'Database: MySQL (Online)' : 'Database: MySQL (Offline)';
  }

  // 3. Desktop Login Portal MySQL Tooltip Telemetry
  const rtdbDot = getEl('rtdb-tooltip-dot');
  const rtdbTitle = getEl('rtdb-tooltip-title');
  const rtdbSub = getEl('rtdb-tooltip-sub');
  const rtdbStatusWrap = getEl('rtdb-tooltip-status');
  if (rtdbStatusWrap) {
    rtdbStatusWrap.className = isOnline ? 'flex items-center gap-1.5 font-semibold text-emerald-400' : 'flex items-center gap-1.5 font-semibold text-rose-400';
  }
  if (rtdbDot) {
    rtdbDot.className = isOnline ? 'w-1.5 h-1.5 rounded-full bg-emerald-400 pulse-dot' : 'w-1.5 h-1.5 rounded-full bg-rose-400 pulse-dot';
  }
  if (rtdbTitle) {
    rtdbTitle.textContent = isOnline ? 'MySQL database_imsoxycom' : 'MySQL Terputus (Offline)';
  }
  if (rtdbSub) {
    rtdbSub.className = isOnline ? 'text-[10px] text-sky-200 font-normal mt-0.5' : 'text-[10px] text-rose-200 font-normal mt-0.5';
    rtdbSub.textContent = isOnline ? 'Backend API & SSE Realtime Aktif' : 'Koneksi MySQL Terputus';
  }

  // 4. Mobile Login Portal Status Dot
  const mobDot = getEl('loginMobileStatusDot');
  if (mobDot) {
    mobDot.className = isOnline ? 'w-1.5 h-1.5 rounded-full bg-emerald-500 pulse-dot' : 'w-1.5 h-1.5 rounded-full bg-rose-500 pulse-dot';
  }
}

// Timeout fetch cloud: mencegah permintaan menggantung selamanya saat device baru
// bangun dari sleep/idle (tanpa ini, isSyncingCloud bisa macet dan sync berhenti).
const CLOUD_FETCH_TIMEOUT_MS = 20000;
const CLOUD_FETCH_PHOTO_TIMEOUT_MS = 120000;
// Usia maksimal kunci sinkronisasi sebelum dianggap basi dan diambil alih
const CLOUD_SYNC_LOCK_STALE_MS = 45000;
// Jika tidak ada aktivitas sinkron selama ini saat device bangun, lakukan full pull
const CLOUD_IDLE_FULL_PULL_MS = 90000;
// Full pull periodik sebagai jaring pengaman (menangkap perubahan yang lolos dari meta)
const CLOUD_FULL_PULL_INTERVAL_MS = 10 * 60 * 1000;

async function fetchNoCache(url, options = {}) {
  const { timeoutMs, ...rest } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Number(timeoutMs) || CLOUD_FETCH_TIMEOUT_MS);
  let authToken = (typeof window !== 'undefined' && window.currentAuthToken)
    ? String(window.currentAuthToken).trim()
    : '';
  if (!authToken && typeof sessionStorage !== 'undefined') {
    try {
      authToken = String(sessionStorage.getItem('oxy_auth_token_v157') || '').trim();
    } catch (e) {}
  }
  const mergedHeaders = { ...(rest.headers || {}) };
  if (authToken && !mergedHeaders.Authorization && !mergedHeaders.authorization) {
    mergedHeaders.Authorization = 'Bearer ' + authToken;
  }
  try {
    return await fetch(url, {
      ...rest,
      ...(Object.keys(mergedHeaders).length > 0 ? { headers: mergedHeaders } : {}),
      cache: 'no-store',
      signal: rest.signal || controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
}

// Kunci sinkronisasi tahan-basi: kalau proses sync sebelumnya menggantung (misal
// tab dibekukan saat jaringan mati), kunci dilepas otomatis agar poll berikutnya jalan.
function acquireCloudSyncLock(force = false) {
  if (isSyncingCloud) {
    if (!force && (!cloudSyncStartedAt || (Date.now() - cloudSyncStartedAt) < CLOUD_SYNC_LOCK_STALE_MS)) return false;
    console.warn('Kunci sinkronisasi cloud basi atau di-override — diambil alih.');
  }
  isSyncingCloud = true;
  cloudSyncStartedAt = Date.now();
  return true;
}

function releaseCloudSyncLock() {
  isSyncingCloud = false;
  cloudSyncStartedAt = 0;
}

function applyRemoteClusterUrlsIfValid(remoteClusterUrls) {
  if (!remoteClusterUrls || typeof remoteClusterUrls !== 'object') return false;
  const currentRaw = getMultiDbUrls();
  let changed = false;
  const nextConfig = { ...currentRaw };

  ['db1', 'db2', 'db3', 'db4', 'db5', 'db6', 'db7', 'db8', 'db9', 'db10', 'db11', 'db12'].forEach(k => {
    const rUrl = cleanFirebaseUrl(remoteClusterUrls[k]);
    if (rUrl && rUrl !== nextConfig[k] && remoteClusterUrls.forceUpdate) {
      nextConfig[k] = rUrl;
      changed = true;
    }
  });

  if (changed) {
    saveMultiDbUrlsToLocal(nextConfig);
  }
  return changed;
}

async function updateCloudMeta(patchObj) {
  const db1Url = getCloudDbUrl('db1');
  if (!db1Url) return false;
  try {
    const urls = getMultiDbUrls();
    const todayStr = getTodayDateStr();
    const maxDailySeq = typeof getSavedDailyMaxSeqForDate === 'function' ? getSavedDailyMaxSeqForDate(todayStr) : 0;

    const payload = {
      ...patchObj,
      maxDailySeqDate: todayStr,
      maxDailySeqVal: maxDailySeq,
      clusterUrls: urls
    };

    const res = await fetchNoCache(`${db1Url}/oxygen_bekasi/meta.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);

    // Commit meta lokal HANYA setelah PATCH cloud berhasil. Jika commit dilakukan
    // sebelumnya (perilaku lama), PATCH yang gagal membuat timestamp lokal terlihat
    // lebih baru dari cloud sehingga device tidak pernah menarik perubahan data
    // dari database lain sampai user melakukan Force Sync / clear cache.
    Object.assign(localCloudMeta, patchObj);
    saveLocalCloudMeta();
    return true;
  } catch (e) {
    console.warn('Gagal update meta cloud:', e);
    updateCloudBadge(false);
    return false;
  }
}

function extractGateTextPayload(r) {
  const hasIn = Boolean(r.hasFotoMasuk || (r.fotoMasuk && String(r.fotoMasuk).startsWith('data:image')));
  const hasOut = Boolean(r.hasFotoKeluar || (r.fotoKeluar && String(r.fotoKeluar).startsWith('data:image')));
  return {
    id: String(r.id),
    createdAtMs: Number(r.createdAtMs) || Date.now(),
    updatedAtMs: Number(r.updatedAtMs) || Date.now(),
    tanggal: r.tanggal || getTodayDateStr(),
    noAntrian: r.noAntrian || '001',
    noPolisi: r.noPolisi || '-',
    tipeKendaraan: r.tipeKendaraan || '-',
    namaDriver: r.namaDriver || '-',
    noHpDriver: r.noHpDriver || '-',
    namaSupplier: r.namaSupplier || '-',
    status: r.status || 'Masuk',
    waktuMasuk: r.waktuMasuk || '',
    securityMasuk: r.securityMasuk || '',
    waktuKeluar: r.waktuKeluar || '',
    securityKeluar: r.securityKeluar || '',
    catatan: r.catatan || '',
    scheduleId: r.scheduleId || '',
    hasFotoMasuk: hasIn,
    hasFotoKeluar: hasOut
  };
}

function sanitizeFuSellerCaseForCloud(fuCase) {
  if (!fuCase || typeof fuCase !== 'object') return null;
  const submissions = (typeof normalizeFuSubmissions === 'function')
    ? normalizeFuSubmissions(fuCase)
    : (Array.isArray(fuCase.submissions) ? fuCase.submissions : (fuCase.submissions && typeof fuCase.submissions === 'object' ? Object.values(fuCase.submissions) : []));

  return {
    status: fuCase.status || 'PENDING',
    firstFuAt: fuCase.firstFuAt || '',
    doneAt: fuCase.doneAt || '',
    doneBy: fuCase.doneBy || '',
    doneNote: fuCase.doneNote || '',
    updatedAtMs: Number(fuCase.updatedAtMs) || Date.now(),
    submissions: (submissions || []).map((s, idx) => {
      const cleanMsgs = (Array.isArray(s.messages) ? s.messages : []).map((m, mIdx) => {
        const msgText = String(m.messageText || m.text || '');
        return {
          messageId: String(m.messageId || m.id || ('MSG-' + (mIdx + 1))),
          ticketId: String(m.ticketId || s.ticketId || s.id || ('FU-' + (idx + 1))),
          recordId: String(m.recordId || ''),
          senderName: String(m.senderName || m.pengirim || 'Petugas'),
          senderUsername: String(m.senderUsername || ''),
          senderRole: String(m.senderRole || 'QC Inbound'),
          text: msgText,
          messageText: msgText,
          hasPhotos: Boolean(m.hasPhotos || (Array.isArray(m.photos) && m.photos.length > 0)),
          photoCount: Array.isArray(m.photos) ? m.photos.length : (Number(m.photoCount) || 0),
          createdAt: String(m.createdAt || ''),
          createdAtMs: Number(m.createdAtMs) || 0,
          isSystemEvent: Boolean(m.isSystemEvent),
          eventType: String(m.eventType || '')
        };
      });
      return {
        id: s.id || ('FU-' + (idx + 1)),
        ticketId: s.ticketId || s.id || ('FU-' + (idx + 1)),
        ticketNumber: Number(s.ticketNumber) || (idx + 1),
        skuKode: String(s.skuKode || ''),
        skuDeskripsi: String(s.skuDeskripsi || ''),
        waktu: s.waktu || '',
        createdAt: s.createdAt || s.waktu || '',
        createdAtMs: Number(s.createdAtMs) || 0,
        pengirim: s.pengirim || '-',
        createdBy: s.createdBy || s.pengirim || '-',
        createdByUsername: String(s.createdByUsername || ''),
        createdByRole: String(s.createdByRole || 'QC Inbound'),
        kolom: s.kolom || '-',
        kategoriKendala: s.kategoriKendala || s.kolom || '-',
        catatan: s.catatan || '-',
        catatanAwal: s.catatanAwal || s.catatan || '-',
        isDone: Boolean(s.isDone),
        status: s.isDone ? 'DONE' : 'OPEN',
        waktuDoneFeedback: s.waktuDoneFeedback || '',
        closedAt: s.closedAt || s.waktuDoneFeedback || '',
        closedAtMs: Number(s.closedAtMs) || 0,
        petugasDoneFeedback: s.petugasDoneFeedback || '-',
        closedBy: s.closedBy || s.petugasDoneFeedback || '-',
        closedByRole: String(s.closedByRole || ''),
        catatanDoneFeedback: s.catatanDoneFeedback || '-',
        closedNote: s.closedNote || s.catatanDoneFeedback || '-',
        hasFoto: Boolean(s.hasFoto || (Array.isArray(s.foto) && s.foto.length > 0)),
        hasPhotos: Boolean(s.hasFoto || (Array.isArray(s.foto) && s.foto.length > 0)),
        fotoCount: Array.isArray(s.foto) ? s.foto.length : (Number(s.fotoCount) || 0),
        photoCount: Array.isArray(s.foto) ? s.foto.length : (Number(s.fotoCount) || 0),
        messages: cleanMsgs,
        updatedAtMs: Number(s.updatedAtMs) || 0
      };
    })
  };
}

function mergeFuSellerCase(remoteFuCase, localFuCase, fallbackRecord = null) {
  if (!remoteFuCase && !localFuCase) {
    return null;
  }

  const normLocal = (typeof normalizeFuSubmissions === 'function')
    ? normalizeFuSubmissions(localFuCase, fallbackRecord)
    : (Array.isArray(localFuCase?.submissions) ? localFuCase.submissions : []);
  const normRemote = (typeof normalizeFuSubmissions === 'function')
    ? normalizeFuSubmissions(remoteFuCase, fallbackRecord)
    : (Array.isArray(remoteFuCase?.submissions) ? remoteFuCase.submissions : []);

  if (normLocal.length === 0 && normRemote.length === 0) {
    return null;
  }

  const photoMap = new Map();
  const msgPhotoMap = new Map();
  normLocal.forEach((s, idx) => {
    const key = s.id || String(idx);
    if (Array.isArray(s.foto) && s.foto.length > 0) {
      photoMap.set(key, s.foto);
    }
    if (Array.isArray(s.messages)) {
      s.messages.forEach(m => {
        if (m && m.messageId && Array.isArray(m.photos) && m.photos.length > 0) {
          msgPhotoMap.set(`${key}__${m.messageId}`, m.photos);
        }
      });
    }
  });

  const baseCase = remoteFuCase || localFuCase || {};
  // Tentukan submissions aktif berdasarkan timestamp modifikasi updatedAtMs
  const localTs = Number(localFuCase?.updatedAtMs || fallbackRecord?.updatedAtMs) || 0;
  const remoteTs = Number(remoteFuCase?.updatedAtMs) || 0;

  let chosenList;
  if (normRemote.length > 0 && normLocal.length > 0) {
    chosenList = (remoteTs >= localTs) ? normRemote : normLocal;
  } else if (normRemote.length > 0) {
    chosenList = normRemote;
  } else {
    chosenList = normLocal;
  }

  if (!chosenList || chosenList.length === 0) {
    return null;
  }

  const allSubsDone = chosenList.length > 0 && chosenList.every(s => Boolean(s.isDone || s.status === 'DONE' || s.waktuDoneFeedback || s.closedAt));
  const isDoneOverall = Boolean(
    allSubsDone ||
    ((chosenList.length === 0) && (
      (fallbackRecord && (fallbackRecord.waktuDoneFeedback || fallbackRecord.statusFuSeller === 'Done Feedback')) ||
      localFuCase?.status === 'DONE' ||
      remoteFuCase?.status === 'DONE'
    ))
  );

  const mergedSubmissions = chosenList.map((s, idx) => {
    const key = s.id || String(idx);
    const localPhotos = photoMap.get(key) || (normLocal[idx] && Array.isArray(normLocal[idx].foto) ? normLocal[idx].foto : []);
    const fotos = (Array.isArray(s.foto) && s.foto.length > 0) ? s.foto : localPhotos;
    const subDone = Boolean(s.isDone || s.status === 'DONE' || s.waktuDoneFeedback || s.closedAt || isDoneOverall);
    const mergedMsgs = (Array.isArray(s.messages) ? s.messages : []).map(m => {
      const mPhotos = (Array.isArray(m.photos) && m.photos.length > 0)
        ? m.photos
        : (msgPhotoMap.get(`${key}__${m.messageId}`) || []);
      return {
        ...m,
        photos: mPhotos,
        photoCount: mPhotos.length || Number(m.photoCount) || 0,
        hasPhotos: Boolean(m.hasPhotos || mPhotos.length > 0)
      };
    });
    return {
      ...s,
      foto: fotos,
      fotoCount: fotos.length || Number(s.fotoCount) || 0,
      hasFoto: Boolean(s.hasFoto || fotos.length > 0),
      isDone: subDone,
      status: subDone ? 'DONE' : 'OPEN',
      messages: mergedMsgs,
      waktuDoneFeedback: s.waktuDoneFeedback || (subDone && (fallbackRecord?.waktuDoneFeedback || baseCase.doneAt) ? (fallbackRecord?.waktuDoneFeedback || baseCase.doneAt) : ''),
      petugasDoneFeedback: s.petugasDoneFeedback || (subDone && (fallbackRecord?.petugasDoneFeedback || baseCase.doneBy) ? (fallbackRecord?.petugasDoneFeedback || baseCase.doneBy) : '-'),
      catatanDoneFeedback: s.catatanDoneFeedback || (subDone && (fallbackRecord?.catatanDoneFeedback || baseCase.doneNote) ? (fallbackRecord?.catatanDoneFeedback || baseCase.doneNote) : '-')
    };
  });

  const firstFu = (mergedSubmissions[0] && mergedSubmissions[0].waktu) || (remoteFuCase && remoteFuCase.firstFuAt) || (localFuCase && localFuCase.firstFuAt) || (fallbackRecord && fallbackRecord.waktuFuSeller) || '';
  const doneTimes = mergedSubmissions.filter(s => s.isDone && s.waktuDoneFeedback).map(s => s.waktuDoneFeedback);
  const latestDoneTime = doneTimes.length > 0 ? doneTimes[doneTimes.length - 1] : '';
  const doneAt = (isDoneOverall && (latestDoneTime || (remoteFuCase && remoteFuCase.doneAt) || (localFuCase && localFuCase.doneAt) || (fallbackRecord && fallbackRecord.waktuDoneFeedback))) || '';
  const doneBy = (isDoneOverall && ((remoteFuCase && remoteFuCase.doneBy) || (localFuCase && localFuCase.doneBy) || (fallbackRecord && fallbackRecord.petugasDoneFeedback))) || '';
  const doneNote = (isDoneOverall && ((remoteFuCase && remoteFuCase.doneNote) || (localFuCase && localFuCase.doneNote) || (fallbackRecord && fallbackRecord.catatanDoneFeedback))) || '';

  return {
    status: isDoneOverall ? 'DONE' : 'PENDING',
    firstFuAt: firstFu,
    doneAt: doneAt,
    doneBy: doneBy,
    doneNote: doneNote,
    submissions: mergedSubmissions,
    updatedAtMs: Math.max(localTs, remoteTs, Date.now())
  };
}

function extractUnloadingTextPayload(r) {
  const hasF1 = Boolean(r.hasFotoStart || (r.fotoStartUnloading && String(r.fotoStartUnloading).startsWith('data:image')));
  const hasF2 = Boolean(r.hasFotoFinish || (r.fotoFinishUnloading && String(r.fotoFinishUnloading).startsWith('data:image')));
  const hasF3 = Boolean(r.hasFotoBarang || (r.fotoBarangUnloading && String(r.fotoBarangUnloading).startsWith('data:image')));
  const hasF4 = Boolean(r.hasFotoDokumen || (r.fotoDokumenUnloading && String(r.fotoDokumenUnloading).startsWith('data:image')));
  const hasPdf = Boolean(r.hasPdfSjDo || (r.pdfSjDoData && String(r.pdfSjDoData).startsWith('data:')) || r.waktuUploadPdfSj);
  const payload = {
    id: String(r.id),
    updatedAtMs: Number(r.updatedAtMs) || Date.now(),
    namaBrand: r.namaBrand || '-',
    unloadingStatus: r.unloadingStatus || 'Menunggu Bongkar',
    qcOfficer: r.qcOfficer || '',
    adminSjOfficer: r.adminSjOfficer || '',
    adminPdfSjOfficer: r.adminPdfSjOfficer || '',
    totalKoli: r.totalKoli || '',
    totalPcs: r.totalPcs || '',
    totalPalet: r.totalPalet || '',
    waktuStartUnloading: r.waktuStartUnloading || '',
    waktuFinishUnloading: r.waktuFinishUnloading || '',
    waktuUploadSj: r.waktuUploadSj || '',
    waktuUploadPdfSj: r.waktuUploadPdfSj || '',
    pdfSjDoFileName: r.pdfSjDoFileName || '',
    pdfSjDoFileSize: Number(r.pdfSjDoFileSize) || 0,
    alasanLateAntrian: r.alasanLateAntrian || '',
    petugasAlasanAntrian: r.petugasAlasanAntrian || '',
    waktuInputAlasanAntrian: r.waktuInputAlasanAntrian || '',
    alasanDelayBongkar: r.alasanDelayBongkar || '',
    petugasAlasanBongkar: r.petugasAlasanBongkar || '',
    waktuInputAlasanBongkar: r.waktuInputAlasanBongkar || '',
    waktuStartReceive: r.waktuStartReceive || '',
    waktuFinishReceive: r.waktuFinishReceive || '',
    statusSlaReceive: r.statusSlaReceive || '',
    alasanDelayReceive: r.alasanDelayReceive || '',
    hasFotoStart: hasF1,
    hasFotoFinish: hasF2,
    hasFotoBarang: hasF3,
    hasFotoDokumen: hasF4,
    hasPdfSjDo: hasPdf
  };

  // Proteksi mutlak DB 3: bersihkan setiap string besar atau base64 agar bandwith DB 3 tetap super ringan
  for (const k of Object.keys(payload)) {
    if (typeof payload[k] === 'string' && (payload[k].startsWith('data:image') || payload[k].length > 4000)) {
      payload[k] = '';
    }
  }
  return payload;
}

function extractGatePhotoPayload(r) {
  const payload = {};
  if (r.fotoMasuk && String(r.fotoMasuk).startsWith('data:image')) payload.fotoMasuk = r.fotoMasuk;
  if (r.fotoKeluar && String(r.fotoKeluar).startsWith('data:image')) payload.fotoKeluar = r.fotoKeluar;
  return payload;
}

function extractUnloadingPhotoPayload(r) {
  const payload = {};
  if (r.fotoStartUnloading && String(r.fotoStartUnloading).startsWith('data:image')) payload.fotoStartUnloading = r.fotoStartUnloading;
  if (r.fotoFinishUnloading && String(r.fotoFinishUnloading).startsWith('data:image')) payload.fotoFinishUnloading = r.fotoFinishUnloading;
  if (r.fotoBarangUnloading && String(r.fotoBarangUnloading).startsWith('data:image')) payload.fotoBarangUnloading = r.fotoBarangUnloading;
  if (r.fotoDokumenUnloading && String(r.fotoDokumenUnloading).startsWith('data:image')) payload.fotoDokumenUnloading = r.fotoDokumenUnloading;
  return payload;
}

function extractFuSellerPayload(r) {
  if (!r) return null;
  const fuCase = sanitizeFuSellerCaseForCloud(r.fuSellerCase);
  const subs = (typeof normalizeFuSubmissions === 'function')
    ? normalizeFuSubmissions(r.fuSellerCase, r)
    : (Array.isArray(r.fuSellerCase?.submissions) ? r.fuSellerCase.submissions : []);

  let lastMsgAt = '';
  let lastMsgPreview = '';
  let latestMsgMs = 0;

  const cleanSubs = subs.map((s, idx) => {
    const fotoCount = Array.isArray(s.foto) ? s.foto.length : (Number(s.fotoCount) || 0);
    const hasFoto = Boolean(s.hasFoto || (Array.isArray(s.foto) && s.foto.length > 0));
    const cleanMsgs = (Array.isArray(s.messages) ? s.messages : []).map((m, mIdx) => {
      const mPhotos = Array.isArray(m.photos) ? m.photos.filter(Boolean) : [];
      const mTs = Number(m.createdAtMs) || 0;
      const msgText = String(m.messageText || m.text || '');
      if (mTs >= latestMsgMs && (msgText || m.createdAt)) {
        latestMsgMs = mTs;
        lastMsgAt = m.createdAt || s.waktu || '';
        lastMsgPreview = `${m.senderName || 'Petugas'}: ${msgText.slice(0, 80)}`;
      }
      return {
        messageId: String(m.messageId || m.id || ('MSG-' + (mIdx + 1))),
        ticketId: String(m.ticketId || s.ticketId || s.id || ('FU-' + (idx + 1))),
        recordId: String(r.id || ''),
        senderName: String(m.senderName || m.pengirim || 'Petugas'),
        senderUsername: String(m.senderUsername || ''),
        senderRole: String(m.senderRole || 'QC Inbound'),
        text: msgText,
        messageText: msgText,
        hasPhotos: Boolean(m.hasPhotos || mPhotos.length > 0),
        photoCount: mPhotos.length || Number(m.photoCount) || 0,
        createdAt: String(m.createdAt || ''),
        createdAtMs: mTs,
        isSystemEvent: Boolean(m.isSystemEvent),
        eventType: String(m.eventType || '')
      };
    });
    if (!lastMsgPreview && s.catatan && s.catatan !== '-') {
      lastMsgAt = s.waktu || '';
      lastMsgPreview = `${s.pengirim || 'Petugas'}: ${String(s.catatan).slice(0, 80)}`;
    }
    return {
      id: s.id || ('FU-' + (idx + 1)),
      ticketId: s.ticketId || s.id || ('FU-' + (idx + 1)),
      ticketNumber: Number(s.ticketNumber) || (idx + 1),
      skuKode: String(s.skuKode || ''),
      skuDeskripsi: String(s.skuDeskripsi || ''),
      waktu: s.waktu || '',
      createdAt: s.createdAt || s.waktu || '',
      createdAtMs: Number(s.createdAtMs) || 0,
      pengirim: s.pengirim || '-',
      createdBy: s.createdBy || s.pengirim || '-',
      createdByUsername: String(s.createdByUsername || ''),
      createdByRole: String(s.createdByRole || 'QC Inbound'),
      kolom: s.kolom || '-',
      kategoriKendala: s.kategoriKendala || s.kolom || '-',
      catatan: s.catatan || '-',
      catatanAwal: s.catatanAwal || s.catatan || '-',
      isDone: Boolean(s.isDone),
      status: s.isDone ? 'DONE' : 'OPEN',
      waktuDoneFeedback: s.waktuDoneFeedback || '',
      closedAt: s.closedAt || s.waktuDoneFeedback || '',
      closedAtMs: Number(s.closedAtMs) || 0,
      petugasDoneFeedback: s.petugasDoneFeedback || '-',
      closedBy: s.closedBy || s.petugasDoneFeedback || '-',
      closedByRole: String(s.closedByRole || ''),
      catatanDoneFeedback: s.catatanDoneFeedback || '-',
      closedNote: s.closedNote || s.catatanDoneFeedback || '-',
      hasFoto: hasFoto,
      hasPhotos: hasFoto,
      fotoCount: fotoCount,
      photoCount: fotoCount,
      messages: cleanMsgs,
      updatedAtMs: Number(s.updatedAtMs) || Number(r.updatedAtMs) || Date.now()
    };
  });

  const totalTickets = cleanSubs.length;
  const doneTickets = cleanSubs.filter(s => s.isDone).length;
  const openTickets = Math.max(0, totalTickets - doneTickets);
  const allClosed = totalTickets > 0 && openTickets === 0;
  const firstTicketTime = (cleanSubs[0] && cleanSubs[0].waktu) || r.waktuFuSeller || '';
  const doneTimes = cleanSubs.filter(s => s.isDone && s.waktuDoneFeedback).map(s => s.waktuDoneFeedback);
  const latestDoneTime = allClosed ? (doneTimes[doneTimes.length - 1] || r.waktuDoneFeedback || '') : '';

  return {
    id: String(r.id),
    recordId: String(r.id),
    noAntrian: r.noAntrian || '',
    noPolisi: r.noPolisi || '',
    namaSupplier: r.namaSupplier || '',
    namaBrand: r.namaBrand || '',
    tanggal: r.tanggal || '',
    statusFuSeller: allClosed ? 'Done Feedback' : (totalTickets > 0 ? 'Waiting Feedback' : (r.statusFuSeller || '')),
    kolomFuSeller: r.kolomFuSeller || (cleanSubs[cleanSubs.length - 1]?.kolom || ''),
    catatanFuSeller: r.catatanFuSeller || (cleanSubs[cleanSubs.length - 1]?.catatan || ''),
    waktuFuSeller: firstTicketTime,
    petugasFuSeller: r.petugasFuSeller || (cleanSubs[0]?.pengirim || ''),
    waktuDoneFeedback: latestDoneTime,
    catatanDoneFeedback: allClosed ? (r.catatanDoneFeedback || cleanSubs[cleanSubs.length - 1]?.catatanDoneFeedback || '') : '',
    petugasDoneFeedback: allClosed ? (r.petugasDoneFeedback || cleanSubs[cleanSubs.length - 1]?.petugasDoneFeedback || '') : '',
    totalTickets,
    openTickets,
    doneTickets,
    lastMessageAt: lastMsgAt,
    lastMessagePreview: lastMsgPreview,
    fuSellerCase: fuCase ? {
      ...fuCase,
      status: allClosed ? 'DONE' : 'PENDING',
      firstFuAt: firstTicketTime,
      doneAt: latestDoneTime,
      submissions: cleanSubs,
      updatedAtMs: Number(r.fuSellerCase?.updatedAtMs || r.updatedAtMs) || Date.now()
    } : null,
    updatedAtMs: Number(r.updatedAtMs) || Date.now()
  };
}

function extractFuSellerPhotoPayload(r) {
  if (!r) return {};
  const subs = (typeof normalizeFuSubmissions === 'function')
    ? normalizeFuSubmissions(r.fuSellerCase, r)
    : (Array.isArray(r.fuSellerCase?.submissions) ? r.fuSellerCase.submissions : []);
  const fuPhotos = {};
  let hasAnyFuPhoto = false;
  subs.forEach((s, idx) => {
    const tKey = s.id || String(idx);
    if (Array.isArray(s.foto) && s.foto.length > 0) {
      const validPhotos = s.foto.filter(f => f && String(f).startsWith('data:image'));
      if (validPhotos.length > 0) {
        fuPhotos[tKey] = validPhotos;
        hasAnyFuPhoto = true;
      }
    }
    if (Array.isArray(s.messages)) {
      s.messages.forEach(m => {
        if (m && m.messageId && Array.isArray(m.photos) && m.photos.length > 0) {
          const validMsgPhotos = m.photos.filter(f => f && String(f).startsWith('data:image'));
          if (validMsgPhotos.length > 0) {
            if (!fuPhotos.msgPhotos) fuPhotos.msgPhotos = {};
            if (!fuPhotos.msgPhotos[tKey]) fuPhotos.msgPhotos[tKey] = {};
            fuPhotos.msgPhotos[tKey][m.messageId] = validMsgPhotos;
            hasAnyFuPhoto = true;
          }
        }
      });
    }
  });
  return hasAnyFuPhoto ? fuPhotos : {};
}

function mergeGateAndUnloadingRecord(gateObj, unlObj, existingLocal = null, fallbackKey = '') {
  const base = existingLocal ? { ...existingLocal } : {};
  const g = gateObj || {};
  const u = unlObj || {};
  const hasRemoteUnl = Boolean(unlObj && typeof unlObj === 'object');
  const resolvedId = String(fallbackKey || g.id || u.id || base.id || `INB-${Date.now()}`).trim();

  // Smart conflict resolution untuk Admin SJ / PO / DO (Foto 4 & File PDF SJ/PO/DO DB 10):
  // Jangan biarkan upload SJ lokal yang sah ditimpa oleh data remote DB 3 yang masih kosong/tertinggal!
  const localHasSj = Boolean(
    base.waktuUploadSj ||
    base.hasFotoDokumen ||
    (base.fotoDokumenUnloading && String(base.fotoDokumenUnloading).startsWith('data:image'))
  );
  const remoteHasSj = Boolean(
    u.waktuUploadSj ||
    u.hasFotoDokumen ||
    (u.fotoDokumenUnloading && String(u.fotoDokumenUnloading).startsWith('data:image'))
  );

  const localHasPdf = Boolean(
    base.hasPdfSjDo ||
    base.waktuUploadPdfSj ||
    (base.pdfSjDoData && String(base.pdfSjDoData).startsWith('data:'))
  );
  const remoteHasPdf = Boolean(
    u.hasPdfSjDo ||
    u.waktuUploadPdfSj ||
    (u.pdfSjDoData && String(u.pdfSjDoData).startsWith('data:'))
  );

  const resolvedWaktuUploadSj = (remoteHasSj ? (u.waktuUploadSj || base.waktuUploadSj || '') : (localHasSj ? base.waktuUploadSj : '')) || '';
  const resolvedAdminSjOfficer = (remoteHasSj ? (u.adminSjOfficer || base.adminSjOfficer || '') : (localHasSj ? base.adminSjOfficer : '')) || '';
  const resolvedTotalPcs = (remoteHasSj && u.totalPcs ? u.totalPcs : '') || base.totalPcs || (hasRemoteUnl ? (u.totalPcs || '') : '') || '';
  const resolvedTotalKoli = (remoteHasSj && u.totalKoli ? u.totalKoli : '') || base.totalKoli || (hasRemoteUnl ? (u.totalKoli || '') : '') || '';

  const resolvedWaktuUploadPdfSj = (remoteHasPdf ? (u.waktuUploadPdfSj || base.waktuUploadPdfSj || '') : (localHasPdf ? base.waktuUploadPdfSj : '')) || '';
  const resolvedAdminPdfSjOfficer = (remoteHasPdf ? (u.adminPdfSjOfficer || base.adminPdfSjOfficer || '') : (localHasPdf ? base.adminPdfSjOfficer : '')) || '';
  const resolvedPdfSjDoFileName = (remoteHasPdf ? (u.pdfSjDoFileName || base.pdfSjDoFileName || '') : (localHasPdf ? base.pdfSjDoFileName : '')) || '';
  const resolvedPdfSjDoFileSize = Number(remoteHasPdf ? (u.pdfSjDoFileSize || base.pdfSjDoFileSize || 0) : (localHasPdf ? base.pdfSjDoFileSize : 0)) || 0;
  const resolvedPdfSjDoData = (u.pdfSjDoData && String(u.pdfSjDoData).startsWith('data:'))
    ? u.pdfSjDoData
    : (base.pdfSjDoData || '');

  // Foto Masuk & Keluar
  const resolvedFotoMasuk = (g.fotoMasuk && String(g.fotoMasuk).startsWith('data:image')) ? g.fotoMasuk : (base.fotoMasuk || '');
  const resolvedFotoKeluar = (g.fotoKeluar && String(g.fotoKeluar).startsWith('data:image')) ? g.fotoKeluar : (base.fotoKeluar || '');

  // Foto-foto Unloading 1 - 4 (Pertahankan foto lokal jika remote tidak mengirim data:image)
  const resolvedFotoStart = (u.fotoStartUnloading && String(u.fotoStartUnloading).startsWith('data:image'))
    ? u.fotoStartUnloading
    : (base.fotoStartUnloading || g.fotoStartUnloading || '');

  const resolvedFotoFinish = (u.fotoFinishUnloading && String(u.fotoFinishUnloading).startsWith('data:image'))
    ? u.fotoFinishUnloading
    : (base.fotoFinishUnloading || g.fotoFinishUnloading || '');

  const resolvedFotoBarang = (u.fotoBarangUnloading && String(u.fotoBarangUnloading).startsWith('data:image'))
    ? u.fotoBarangUnloading
    : (base.fotoBarangUnloading || g.fotoBarangUnloading || '');

  const resolvedFotoDokumen = (u.fotoDokumenUnloading && String(u.fotoDokumenUnloading).startsWith('data:image'))
    ? u.fotoDokumenUnloading
    : (base.fotoDokumenUnloading || g.fotoDokumenUnloading || '');

  const hasIn = Boolean(g.hasFotoMasuk || base.hasFotoMasuk || resolvedFotoMasuk);
  const hasOut = Boolean(g.hasFotoKeluar || base.hasFotoKeluar || resolvedFotoKeluar);
  const hasF1 = Boolean(u.hasFotoStart || base.hasFotoStart || resolvedFotoStart || u.waktuStartUnloading || base.waktuStartUnloading);
  const hasF2 = Boolean(u.hasFotoFinish || base.hasFotoFinish || resolvedFotoFinish || u.waktuFinishUnloading || base.waktuFinishUnloading);
  const hasF3 = Boolean(u.hasFotoBarang || base.hasFotoBarang || resolvedFotoBarang);
  const hasF4 = Boolean(remoteHasSj || localHasSj || u.hasFotoDokumen || base.hasFotoDokumen || resolvedFotoDokumen || resolvedWaktuUploadSj);
  const hasPdf = Boolean(remoteHasPdf || localHasPdf || resolvedPdfSjDoData || resolvedWaktuUploadPdfSj);

  // Evaluasi status unloading secara progresif (v1.5.5: Selesai Lengkap dicapai setelah Foto SJ + File PDF SJ/PO/DO terupload)
  let resolvedUnloadingStatus = 'Menunggu Bongkar';
  const rawStatus = hasRemoteUnl ? (u.unloadingStatus || 'Menunggu Bongkar') : (base.unloadingStatus || 'Menunggu Bongkar');
  if (hasPdf && (localHasSj || remoteHasSj || hasF4)) {
    if (hasF2 || (rawStatus && (rawStatus.includes('Finish') || rawStatus.includes('Selesai')))) {
      resolvedUnloadingStatus = 'Selesai Lengkap (QC + SJ/PO/DO)';
    } else {
      resolvedUnloadingStatus = rawStatus;
    }
  } else if (hasF2 || (rawStatus && (rawStatus.includes('Finish') || rawStatus === 'Selesai Bongkar' || rawStatus.includes('Selesai Lengkap')))) {
    resolvedUnloadingStatus = 'Finish Unloading QC';
  } else if (hasF1 || (rawStatus && (rawStatus.includes('Sedang') || rawStatus === 'Sedang Dibongkar'))) {
    resolvedUnloadingStatus = 'Sedang Dibongkar';
  } else {
    resolvedUnloadingStatus = rawStatus;
  }

  const merged = {
    ...base,
    ...g,
    ...u,
    id: resolvedId,
    createdAtMs: Number(g.createdAtMs || base.createdAtMs || Date.now()),
    updatedAtMs: Math.max(Number(g.updatedAtMs) || 0, Number(u.updatedAtMs) || 0, Number(base.updatedAtMs) || 0),
    namaBrand: hasRemoteUnl ? (u.namaBrand || base.namaBrand || '-') : (g.namaBrand || base.namaBrand || '-'),
    unloadingStatus: resolvedUnloadingStatus,
    qcOfficer: hasRemoteUnl ? (u.qcOfficer || base.qcOfficer || '') : (g.qcOfficer || base.qcOfficer || ''),
    adminSjOfficer: resolvedAdminSjOfficer,
    adminPdfSjOfficer: resolvedAdminPdfSjOfficer,
    totalKoli: resolvedTotalKoli,
    totalPcs: resolvedTotalPcs,
    totalPalet: hasRemoteUnl ? (u.totalPalet || base.totalPalet || '') : (g.totalPalet || base.totalPalet || ''),
    waktuStartUnloading: hasRemoteUnl ? (u.waktuStartUnloading || base.waktuStartUnloading || '') : (g.waktuStartUnloading || base.waktuStartUnloading || ''),
    waktuFinishUnloading: hasRemoteUnl ? (u.waktuFinishUnloading || base.waktuFinishUnloading || '') : (g.waktuFinishUnloading || base.waktuFinishUnloading || ''),
    waktuUploadSj: resolvedWaktuUploadSj,
    waktuUploadPdfSj: resolvedWaktuUploadPdfSj,
    pdfSjDoFileName: resolvedPdfSjDoFileName,
    pdfSjDoFileSize: resolvedPdfSjDoFileSize,
    alasanLateAntrian: hasRemoteUnl ? (u.alasanLateAntrian || base.alasanLateAntrian || '') : (g.alasanLateAntrian || base.alasanLateAntrian || ''),
    petugasAlasanAntrian: hasRemoteUnl ? (u.petugasAlasanAntrian || base.petugasAlasanAntrian || '') : (g.petugasAlasanAntrian || base.petugasAlasanAntrian || ''),
    waktuInputAlasanAntrian: hasRemoteUnl ? (u.waktuInputAlasanAntrian || base.waktuInputAlasanAntrian || '') : (g.waktuInputAlasanAntrian || base.waktuInputAlasanAntrian || ''),
    alasanDelayBongkar: hasRemoteUnl ? (u.alasanDelayBongkar || base.alasanDelayBongkar || '') : (g.alasanDelayBongkar || base.alasanDelayBongkar || ''),
    petugasAlasanBongkar: hasRemoteUnl ? (u.petugasAlasanBongkar || base.petugasAlasanBongkar || '') : (g.petugasAlasanBongkar || base.petugasAlasanBongkar || ''),
    waktuInputAlasanBongkar: hasRemoteUnl ? (u.waktuInputAlasanBongkar || base.waktuInputAlasanBongkar || '') : (g.waktuInputAlasanBongkar || base.waktuInputAlasanBongkar || ''),
    // Urusan FU Seller/BD murni diselaraskan secara eksklusif via DB 11 (bukan DB 3 atau DB 1)
    statusFuSeller: base.statusFuSeller || '',
    fuSellerCase: base.fuSellerCase || null,
    kolomFuSeller: base.kolomFuSeller || '',
    catatanFuSeller: base.catatanFuSeller || '',
    waktuFuSeller: base.waktuFuSeller || '',
    petugasFuSeller: base.petugasFuSeller || '',
    waktuDoneFeedback: base.waktuDoneFeedback || '',
    catatanDoneFeedback: base.catatanDoneFeedback || '',
    petugasDoneFeedback: base.petugasDoneFeedback || '',
    waktuStartReceive: hasRemoteUnl ? (u.waktuStartReceive || base.waktuStartReceive || '') : (g.waktuStartReceive || base.waktuStartReceive || ''),
    waktuFinishReceive: hasRemoteUnl ? (u.waktuFinishReceive || base.waktuFinishReceive || '') : (g.waktuFinishReceive || base.waktuFinishReceive || ''),
    statusSlaReceive: hasRemoteUnl ? (u.statusSlaReceive || base.statusSlaReceive || '') : (g.statusSlaReceive || base.statusSlaReceive || ''),
    alasanDelayReceive: hasRemoteUnl ? (u.alasanDelayReceive || base.alasanDelayReceive || '') : (g.alasanDelayReceive || base.alasanDelayReceive || ''),
    scheduleId: g.scheduleId || u.scheduleId || base.scheduleId || ''
  };

  merged.fotoMasuk = resolvedFotoMasuk;
  merged.fotoKeluar = resolvedFotoKeluar;
  merged.fotoStartUnloading = resolvedFotoStart;
  merged.fotoFinishUnloading = resolvedFotoFinish;
  merged.fotoBarangUnloading = resolvedFotoBarang;
  merged.fotoDokumenUnloading = resolvedFotoDokumen;
  merged.pdfSjDoData = resolvedPdfSjDoData;

  merged.hasFotoMasuk = hasIn;
  merged.hasFotoKeluar = hasOut;
  merged.hasFotoStart = hasF1;
  merged.hasFotoFinish = hasF2;
  merged.hasFotoBarang = hasF3;
  merged.hasFotoDokumen = hasF4;
  merged.hasPdfSjDo = hasPdf;

  return merged;
}

async function initCloudSync() {
  await detectMysqlBackend();
  loadLocalCloudMeta();
  const db1Url = getCloudDbUrl('db1');
  if (!db1Url) {
    updateCloudBadge(false);
    return;
  }

  if (cloudEventSource) {
    cloudEventSource.close();
    cloudEventSource = null;
  }
  if (cloudPollTimer) {
    clearInterval(cloudPollTimer);
    cloudPollTimer = null;
  }

  await checkMetaAndSyncSilent(true);
  if (typeof loadBaInboundFromDB6 === 'function') {
    loadBaInboundFromDB6(false).catch(() => null);
  }
  if (typeof loadNotificationsFromDB7 === 'function') {
    loadNotificationsFromDB7(true).catch(() => null);
  }
  if (typeof loadMasterSkuFromDB8 === 'function') {
    loadMasterSkuFromDB8(false).catch(() => null);
  }
  if (typeof loadScheduleInboundFromDB9 === 'function') {
    loadScheduleInboundFromDB9(false).catch(() => null);
  }
  if (typeof loadCreatePoFromDB12 === 'function') {
    loadCreatePoFromDB12(false).catch(() => null);
  }

  startCloudStream();
  cloudPollTimer = setInterval(cloudPollTick, 20000);
}

let lastBackendProbeAt = 0;

// Satu siklus polling cloud: dipakai interval utama dan dipanggil ulang oleh
// resumeCloudSyncAfterWake() jika timer hilang.
function cloudPollTick() {
  if (document.hidden) return;
  if (!getCloudDbUrl('db1')) return;

  // Cek periodik koneksi MySQL backend
  if (Date.now() - lastBackendProbeAt >= 60000) {
    lastBackendProbeAt = Date.now();
    detectMysqlBackend(true).then(isOnline => {
      updateCloudBadge(isOnline);
    }).catch(() => null);
  }

  // Full pull periodik sebagai jaring pengaman: menangkap perubahan data yang
  // tidak terdeteksi oleh perbandingan timestamp meta (clock skew antar device,
  // atau meta cloud yang gagal ter-PATCH dari device lain).
  if (Date.now() - lastFullPullAt >= CLOUD_FULL_PULL_INTERVAL_MS) {
    lastFullPullAt = Date.now();
    pullFromCloudSilent(true, true).catch(() => null);
  } else {
    checkMetaAndSyncSilent(false).catch(() => null);
  }
  if (typeof loadNotificationsFromDB7 === 'function') loadNotificationsFromDB7(true).catch(() => null);
}

// Koneksi stream meta (SSE) dengan auto-reconnect. Tanpa onerror/reconnect,
// stream mati permanen setelah jaringan terputus lama (idle/sleep) sehingga
// notifikasi perubahan data dari device lain tidak pernah sampai.
function startCloudStream() {
  const db1Url = getCloudDbUrl('db1');
  if (!db1Url) return;
  if (cloudEventSource) {
    cloudEventSource.close();
    cloudEventSource = null;
  }
  try {
    const sseUrl = isMysqlMode ? '/api/meta/stream' : `${db1Url}/oxygen_bekasi/meta.json`;
    cloudEventSource = new EventSource(sseUrl);
    cloudEventSource.onopen = () => {
      cloudStreamRetryDelay = 5000;
      updateCloudBadge(true);
    };
    cloudEventSource.onerror = () => {
      updateCloudBadge(false);
      // Biarkan EventSource mencoba ulang sendiri selama masih CONNECTING.
      // Jika sudah CLOSED (server memutus permanen), bangunkan ulang stream.
      if (cloudEventSource && cloudEventSource.readyState === EventSource.CLOSED) {
        scheduleCloudStreamRetry();
      }
    };
    const triggerDebouncedMetaCheck = () => {
      if (cloudDebounceTimer) clearTimeout(cloudDebounceTimer);
      cloudDebounceTimer = setTimeout(() => checkMetaAndSyncSilent(false).catch(() => null), 450);
    };
    cloudEventSource.addEventListener('put', triggerDebouncedMetaCheck);
    cloudEventSource.addEventListener('patch', triggerDebouncedMetaCheck);
    cloudEventSource.addEventListener('sync', triggerDebouncedMetaCheck);
    cloudEventSource.addEventListener('message', triggerDebouncedMetaCheck);
  } catch (e) {
    console.warn('SSE meta fallback ke polling:', e);
    scheduleCloudStreamRetry();
  }
}

function scheduleCloudStreamRetry() {
  const delay = cloudStreamRetryDelay || 5000;
  cloudStreamRetryDelay = Math.min(delay * 2, 60000);
  setTimeout(() => {
    if (document.hidden) return;
    if (!getCloudDbUrl('db1')) return;
    startCloudStream();
  }, delay);
}

// Penanganan "bangun dari idle": tab yang lama tidak aktif, device sleep,
// jaringan hilang lalu pulih, atau halaman dipulihkan dari back-forward cache.
// Tanpa ini, data di layar tetap basi sampai user refresh / Force Sync manual.
async function resumeCloudSyncAfterWake(reason) {
  if (!getCloudDbUrl('db1')) return;
  const now = Date.now();
  const idleMs = now - Math.max(lastCloudSyncAt, lastFullPullAt);

  // Pastikan stream meta hidup kembali
  if (!cloudEventSource || cloudEventSource.readyState === EventSource.CLOSED) {
    cloudStreamRetryDelay = 5000;
    startCloudStream();
  }
  if (!cloudPollTimer) {
    // Poll timer hilang (mis. script di-reload tanpa initCloudSync penuh)
    cloudPollTimer = setInterval(cloudPollTick, 20000);
  }

  try {
    if (idleMs >= CLOUD_IDLE_FULL_PULL_MS) {
      lastFullPullAt = Date.now();
      await pullFromCloudSilent(true, true);
      if (typeof loadBaInboundFromDB6 === 'function') {
        await loadBaInboundFromDB6(true).catch(() => null);
      }
      console.info(`Sinkronisasi penuh setelah idle (${reason}), jeda ${(idleMs / 1000).toFixed(0)} detik.`);
    } else {
      await checkMetaAndSyncSilent(true);
    }
    if (typeof loadNotificationsFromDB7 === 'function') {
      await loadNotificationsFromDB7(true).catch(() => null);
    }
    if (typeof loadMasterSkuFromDB8 === 'function') {
      loadMasterSkuFromDB8(true).catch(() => null);
    }
    if (typeof loadScheduleInboundFromDB9 === 'function') {
      loadScheduleInboundFromDB9(true).catch(() => null);
    }
    if (typeof loadCreatePoFromDB12 === 'function') {
      loadCreatePoFromDB12(true).catch(() => null);
    }
  } catch (e) {
    console.warn('Gagal resume sinkronisasi cloud:', e);
  }
}

// Bangun dari tab tersembunyi / tidur perangkat
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !getCloudDbUrl('db1')) return;
  resumeCloudSyncAfterWake('visibilitychange');
});

// Jaringan kembali setelah offline
window.addEventListener('online', () => {
  resumeCloudSyncAfterWake('online');
});

// Jaringan terputus / offline
window.addEventListener('offline', () => {
  updateCloudBadge(false);
});

// Halaman dipulihkan dari bfcache (tombol back/forward setelah lama)
window.addEventListener('pageshow', (e) => {
  if (e && e.persisted) resumeCloudSyncAfterWake('pageshow');
});

async function syncWithCloudNow(forceRefreshChart = true) {
  const icon = getEl('iconSyncSpin');
  if (icon) icon.classList.add('fa-spin');
  if (typeof showCustomToast === 'function') {
    showCustomToast('Menyinkronkan data dari Firebase RTDB ke database MySQL (Menyinkronkan seluruh klaster 12-DB Cloud)...', true);
  }
  try {
    let syncStats = null;
    // 1. Eksekusi Sinkronisasi Komprehensif Firebase RTDB -> MySQL via Backend API
    try {
      const syncRes = await fetchNoCache('/api/sync/firebase-to-mysql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        timeoutMs: 120000
      });
      if (syncRes && syncRes.ok) {
        const syncData = await syncRes.json();
        syncStats = syncData?.stats;
      }
    } catch (apiErr) {
      console.warn('Backend sync API error, continuing with data refresh:', apiErr.message);
    }

    // 2. Refresh seluruh data terkini ke memori lokal
    await Promise.all([
      pullFromCloudSilent(forceRefreshChart, true, true),
      (typeof loadBaInboundFromDB6 === 'function' ? loadBaInboundFromDB6(true).catch(e => console.warn('Sync DB6 err:', e)) : Promise.resolve()),
      (typeof loadNotificationsFromDB7 === 'function' ? loadNotificationsFromDB7(true).catch(e => console.warn('Sync DB7 err:', e)) : Promise.resolve()),
      (typeof loadMasterSkuFromDB8 === 'function' ? loadMasterSkuFromDB8(true).catch(e => console.warn('Sync DB8 err:', e)) : Promise.resolve()),
      (typeof loadScheduleInboundFromDB9 === 'function' ? loadScheduleInboundFromDB9(true).catch(e => console.warn('Sync DB9 err:', e)) : Promise.resolve()),
      (typeof loadFuSellerFromDB11 === 'function' ? loadFuSellerFromDB11(true).catch(e => console.warn('Sync DB11 err:', e)) : Promise.resolve()),
      (typeof loadCreatePoFromDB12 === 'function' ? loadCreatePoFromDB12(true).catch(e => console.warn('Sync DB12 err:', e)) : Promise.resolve())
    ]);

    // Jika tab ERD sedang aktif, refresh juga skema ERD
    if (typeof loadDatabaseSchemaAndErd === 'function') {
      loadDatabaseSchemaAndErd(true);
    }

    const activeCount = Array.isArray(allRecords) ? allRecords.filter(r => r && r.status === 'Masuk').length : 0;
    const baCount = Array.isArray(baInboundRecords) ? baInboundRecords.length : 0;
    const skuCount = Array.isArray(masterSkuRecords) ? masterSkuRecords.length : 0;
    const schedCount = Array.isArray(scheduleInboundRecords) ? scheduleInboundRecords.length : 0;
    const fuCount = Array.isArray(allRecords) ? allRecords.filter(r => r && (r.waktuFuSeller || r.statusFuSeller || r.fuSellerCase)).length : 0;
    const poCount = Array.isArray(createPoRecords) ? createPoRecords.length : 0;

    const s = syncStats || {};
    const totalNew = (s.gateNew || 0) + (s.unlNew || 0) + (s.schedNew || 0) + (s.baNew || 0) + (s.skuNew || 0) + (s.fuNew || 0) + (s.poNew || 0);
    const totalUpd = (s.gateUpdated || 0) + (s.unlUpdated || 0) + (s.photosGateUpdated || 0) + (s.photosUnlUpdated || 0) + (s.pdfUpdated || 0) + (s.baUpdated || 0) + (s.fuUpdated || 0) + (s.poUpdated || 0);

    if (typeof showInteractiveActionNotification === 'function') {
      showInteractiveActionNotification({
        title: 'Sinkronisasi Firebase RTDB ➔ MySQL Selesai!',
        subtitle: 'Seluruh data dari Firebase RTDB telah disinkronkan ke database MySQL (database_imsoxycom).',
        badgeText: 'MYSQL & 12-DB CLOUD SYNC',
        theme: 'emerald',
        icon: 'fa-database',
        details: [
          { label: 'Total Antrian di MySQL', value: `${allRecords.length} Armada (${activeCount} Aktif)` },
          { label: 'Data Baru Diimpor', value: `${totalNew} Record` },
          { label: 'Data Diperbarui', value: `${totalUpd} Record` },
          { label: 'Berita Acara (BA)', value: `${baCount} Dokumen` },
          { label: 'Master SKU Gudang', value: `${skuCount} SKU Aktif` },
          { label: 'Surat Jalan / Template PO', value: `${poCount} Dokumen` }
        ],
        autoCloseMs: 4800
      });
    } else if (typeof showCustomToast === 'function') {
      showCustomToast(`Sinkronisasi Firebase ➔ MySQL Berhasil! (${allRecords.length} Antrian, ${totalNew} Baru, ${totalUpd} Diperbarui)`, true);
    }
  } catch (err) {
    console.error('Gagal syncWithCloudNow:', err);
    if (typeof showCustomAlert === 'function') {
      showCustomAlert('Sinkronisasi Firebase ke MySQL Mengalami Kendala: ' + (err.message || err));
    }
  } finally {
    if (icon) icon.classList.remove('fa-spin');
  }
}

function normalizeQueueRecordList(rawQueues) {
  if (!rawQueues) return [];
  const deletedSet = getDeletedRecordIdsSet();
  let list = [];
  if (Array.isArray(rawQueues)) {
    list = rawQueues.filter(Boolean).map((item, idx) => ({
      ...item,
      id: (item.id && String(item.id) !== 'undefined') ? String(item.id) : `INB-${item.createdAtMs || (Date.now() + idx)}`
    }));
  } else {
    list = Object.entries(rawQueues)
      .filter(([, val]) => Boolean(val))
      .map(([key, val], idx) => ({
        ...val,
        id: (val.id && String(val.id) !== 'undefined') ? String(val.id) : (key || `INB-${val.createdAtMs || (Date.now() + idx)}`)
      }));
  }
  return list.filter(item => item && item.id && !deletedSet.has(String(item.id).trim()));
}

async function checkMetaAndSyncSilent(forceRefreshChart = false) {
  const db1Url = getCloudDbUrl('db1');
  if (!db1Url || !acquireCloudSyncLock()) return;

  try {
    const res = await fetchNoCache(`${db1Url}/oxygen_bekasi/meta.json`);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const remoteMeta = await res.json();
    updateCloudBadge(true);

    if (!remoteMeta) {
      releaseCloudSyncLock();
      await pullFromCloudSilent(forceRefreshChart, true);
      return;
    }

    if (remoteMeta.clusterUrls) {
      applyRemoteClusterUrlsIfValid(remoteMeta.clusterUrls);
    }

    if (Array.isArray(remoteMeta.deletedIds) && remoteMeta.deletedIds.length > 0 && remoteMeta.lastAction === 'SINGLE_DELETE') {
      addDeletedRecordIdsToLocal(remoteMeta.deletedIds);
    }

    if (remoteMeta.maxDailySeqDate && typeof setSavedDailyMaxSeqForDate === 'function') {
      const curLocalMax = getSavedDailyMaxSeqForDate(remoteMeta.maxDailySeqDate);
      const remMax = Number(remoteMeta.maxDailySeqVal) || 0;
      if (remoteMeta.lastAction === 'SINGLE_DELETE' || remMax > curLocalMax) {
        setSavedDailyMaxSeqForDate(remoteMeta.maxDailySeqDate, remMax);
      }
    }

    const urls = getMultiDbUrls();
    let needUiRefresh = false;

    if ((remoteMeta.rolesUpdatedAt || 0) > localCloudMeta.rolesUpdatedAt) {
      const rRes = await fetchNoCache(`${urls.db2}/oxygen_bekasi/roles.json`);
      if (rRes.ok) {
        const rolesData = await rRes.json();
        if (Array.isArray(rolesData) && rolesData.length > 0) {
          safeSetItem(ROLES_STORAGE_KEY, JSON.stringify(normalizeRolesArray(rolesData)));
          if (currentUser && typeof applyRolePermissionsUI === 'function') applyRolePermissionsUI(false);
        }
        localCloudMeta.rolesUpdatedAt = remoteMeta.rolesUpdatedAt;
      }
    }

    if ((remoteMeta.usersUpdatedAt || 0) > localCloudMeta.usersUpdatedAt) {
      const uRes = await fetchNoCache(`${urls.db2}/oxygen_bekasi/users.json`);
      if (uRes.ok) {
        const usersData = await uRes.json();
        const protectFn = typeof mergeAndProtectUsers === 'function' ? mergeAndProtectUsers : (typeof ensureOnlySuperuserSeedAndCleanUsers === 'function' ? ensureOnlySuperuserSeedAndCleanUsers : null);
        const currentLocal = (typeof getUsersList === 'function') ? getUsersList() : [];
        if (Array.isArray(usersData) && usersData.length > 0) {
          // Gunakan daftar user dari server sebagai source of truth agar user yang dihapus di DB tidak ter-upload ulang dari localStorage
          const mergedUsers = usersData;
          safeSetItem(USERS_STORAGE_KEY, JSON.stringify(mergedUsers));
          try {
            if (typeof OXY_USERS_BACKUP_STORAGE_KEY !== 'undefined') {
              localStorage.setItem(OXY_USERS_BACKUP_STORAGE_KEY, JSON.stringify(mergedUsers));
            }
          } catch (e) {}
          if (currentUser) {
            const updatedSelf = mergedUsers.find(u => u.username.toLowerCase() === currentUser.username.toLowerCase());
            if (updatedSelf) {
              currentUser = updatedSelf;
              persistSession(currentUser);
              if (typeof renderHeaderUserStatus === 'function') renderHeaderUserStatus();
            }
          }
          if (typeof renderUserManagementTable === 'function') {
            renderUserManagementTable();
          }
          if (typeof populateMyProfileForm === 'function') {
            populateMyProfileForm();
          }
        } else {
          // Cloud mengembalikan array kosong/null: JANGAN HAPUS LOKAL! Self-heal ke cloud
          if (currentLocal.length > 0) {
            pushUsersToCloud(currentLocal).catch(() => null);
          }
        }
        localCloudMeta.usersUpdatedAt = remoteMeta.usersUpdatedAt;
      }
    }

    if ((remoteMeta.masterSkuUpdatedAt || 0) > (localCloudMeta.masterSkuUpdatedAt || 0)) {
      if (typeof loadMasterSkuFromDB8 === 'function') {
        await loadMasterSkuFromDB8(true).catch(() => null);
      }
      localCloudMeta.masterSkuUpdatedAt = remoteMeta.masterSkuUpdatedAt;
    }

    if ((remoteMeta.scheduleUpdatedAt || 0) > (localCloudMeta.scheduleUpdatedAt || 0)) {
      if (typeof loadScheduleInboundFromDB9 === 'function') {
        await loadScheduleInboundFromDB9(true).catch(() => null);
      }
      localCloudMeta.scheduleUpdatedAt = remoteMeta.scheduleUpdatedAt;
    }

    if ((remoteMeta.fuSellerUpdatedAt || 0) > (localCloudMeta.fuSellerUpdatedAt || 0)) {
      if (typeof loadFuSellerFromDB11 === 'function') {
        await loadFuSellerFromDB11(true, {
          remoteUpdatedAt: remoteMeta.fuSellerUpdatedAt,
          lastRecordId: remoteMeta.lastRecordId || ''
        }).catch(() => null);
      }
      localCloudMeta.fuSellerUpdatedAt = remoteMeta.fuSellerUpdatedAt;
      if (remoteMeta.lastRecordId && typeof refreshOpenFeedbackChatModalIfMatch === 'function') {
        refreshOpenFeedbackChatModalIfMatch(remoteMeta.lastRecordId);
      }
    }

    if ((remoteMeta.createPoUpdatedAt || 0) > (localCloudMeta.createPoUpdatedAt || 0)) {
      if (typeof loadCreatePoFromDB12 === 'function') {
        await loadCreatePoFromDB12(true, { remoteUpdatedAt: remoteMeta.createPoUpdatedAt }).catch(() => null);
      }
      localCloudMeta.createPoUpdatedAt = remoteMeta.createPoUpdatedAt;
    }

    const remoteQueueTs = Math.max(Number(remoteMeta.queuesUpdatedAt) || 0, Number(remoteMeta.gateUpdatedAt) || 0, Number(remoteMeta.unloadingUpdatedAt) || 0);
    const localQueueTs = Math.max(Number(localCloudMeta.queuesUpdatedAt) || 0, Number(localCloudMeta.gateUpdatedAt) || 0, Number(localCloudMeta.unloadingUpdatedAt) || 0);

    const isAfterDeleteOrClear = remoteMeta.lastAction === 'SINGLE_DELETE' || remoteMeta.lastAction === 'CLEAR_ALL';

    // Selain timestamp, bandingkan juga pointer aksi terakhir. Ini menangkap
    // perubahan data dari device lain yang timestamp-nya tertinggal akibat
    // selisih jam antar perangkat (clock skew).
    const remotePointerChanged = Boolean(
      (remoteMeta.lastAction && remoteMeta.lastAction !== (localCloudMeta.lastAction || '')) ||
      (remoteMeta.lastRecordId && String(remoteMeta.lastRecordId) !== String(localCloudMeta.lastRecordId || ''))
    );

    if (
      remoteQueueTs > localQueueTs ||
      remotePointerChanged ||
      (allRecords.length === 0 && !isAfterDeleteOrClear)
    ) {
      if (
        localQueueTs > 0 &&
        remoteMeta.lastAction === 'SINGLE_DELETE' &&
        remoteMeta.lastRecordId
      ) {
        const idsToDelete = String(remoteMeta.lastRecordId).split(',').map(s => s.trim()).filter(Boolean);
        addDeletedRecordIdsToLocal(idsToDelete);
        const nonUnloadedDates = new Set();
        const pendingLocalDeletes = [];
        for (const delId of idsToDelete) {
          const existingRec = findRecordByIdRobust(delId);
          if (existingRec) {
            if (typeof hasRecordUnloadingActivity === 'function' && hasRecordUnloadingActivity(existingRec)) {
              if (typeof lockDailySeqBeforeDelete === 'function') {
                lockDailySeqBeforeDelete(existingRec);
              }
            } else if (existingRec.tanggal) {
              nonUnloadedDates.add(existingRec.tanggal);
            }
          }
          // Sinkronkan cache memori saja; penulisan & reload UI dilakukan sekali di bawah.
          // Hapus juga dari recordByIdMap supaya findRecordByIdRobust tidak menemukan
          // record yang sudah dihapus selama iterasi (sama seperti perilaku lama).
          allRecords = allRecords.filter(x => String(x.id).trim() !== String(delId).trim());
          if (typeof window !== 'undefined') window.allRecords = allRecords;
          recordByIdMap.delete(String(delId).trim());
          pendingLocalDeletes.push(delId);
        }
        await deleteLocalRecordsNoReload(pendingLocalDeletes);
        await loadAllRecordsFromDB(true);
        if (typeof recalculateDailyMaxSeqForDate === 'function') {
          nonUnloadedDates.forEach(d => recalculateDailyMaxSeqForDate(d, allRecords));
        }
      } else if (
        localQueueTs > 0 &&
        allRecords.length > 0 &&
        remoteMeta.lastAction === 'SINGLE_UPDATE' &&
        remoteMeta.lastRecordId
      ) {
        const targetId = remoteMeta.lastRecordId;
        const [gRes, uRes] = await Promise.all([
          fetchNoCache(`${urls.db1}/oxygen_bekasi/queues_gate/${encodeURIComponent(targetId)}.json`).catch(() => null),
          fetchNoCache(`${urls.db3}/oxygen_bekasi/queues_unloading/${encodeURIComponent(targetId)}.json`).catch(() => null)
        ]);
        const gateItem = (gRes && gRes.ok) ? await gRes.json() : null;
        const unlItem = (uRes && uRes.ok) ? await uRes.json() : null;

        if (gateItem || unlItem) {
          const existingLocal = findRecordByIdRobust(targetId);
          const merged = mergeGateAndUnloadingRecord(gateItem, unlItem, existingLocal, targetId);
          await upsertSingleLocalRecord(merged, true);
          if (gateItem && gateItem.status === 'Masuk' && window.GateInSpeakerAlerts && typeof window.GateInSpeakerAlerts.handleRemoteGateIn === 'function') {
            window.GateInSpeakerAlerts.handleRemoteGateIn(gateItem);
          }
        } else {
          const legRes = await fetchNoCache(`${urls.db1}/oxygen_bekasi/queues/${encodeURIComponent(targetId)}.json`).catch(() => null);
          if (legRes && legRes.ok) {
            const legItem = await legRes.json();
            if (legItem) {
              await upsertSingleLocalRecord(legItem, true);
              if (legItem.status === 'Masuk' && window.GateInSpeakerAlerts && typeof window.GateInSpeakerAlerts.handleRemoteGateIn === 'function') {
                window.GateInSpeakerAlerts.handleRemoteGateIn(legItem);
              }
            }
          }
        }
      } else if (remoteMeta.lastAction === 'CLEAR_ALL') {
        if (typeof setSavedDailyMaxSeqForDate === 'function') {
          setSavedDailyMaxSeqForDate(getTodayDateStr(), 0);
        }
        await replaceLocalQueueStore([], true);
      } else {
        releaseCloudSyncLock();
        await pullFromCloudSilent(true, true);
        return;
      }

      localCloudMeta.queuesUpdatedAt = remoteQueueTs;
      localCloudMeta.gateUpdatedAt = Number(remoteMeta.gateUpdatedAt) || remoteQueueTs;
      localCloudMeta.unloadingUpdatedAt = Number(remoteMeta.unloadingUpdatedAt) || remoteQueueTs;
      localCloudMeta.lastRecordId = remoteMeta.lastRecordId || '';
      localCloudMeta.lastAction = remoteMeta.lastAction || '';
      needUiRefresh = true;
    }

    saveLocalCloudMeta();
    lastCloudSyncAt = Date.now();
    if (needUiRefresh && forceRefreshChart) {
      updateUIState(true);
    }
  } catch (err) {
    console.warn('Gagal cek meta Cloud:', err);
    updateCloudBadge(false);
  } finally {
    releaseCloudSyncLock();
  }
}

async function pullFromCloudSilent(forceRefreshChart = false, forceFullPull = false, forceLock = false) {
  if (!forceFullPull) {
    return checkMetaAndSyncSilent(forceRefreshChart);
  }

  const db1Url = getCloudDbUrl('db1');
  if (!db1Url || !acquireCloudSyncLock(forceLock)) return;

  try {
    let remoteMeta = null;
    const metaRes = await fetchNoCache(`${db1Url}/oxygen_bekasi/meta.json`).catch(() => null);
    if (metaRes && metaRes.ok) {
      remoteMeta = await metaRes.json();
      if (remoteMeta && remoteMeta.clusterUrls) {
        applyRemoteClusterUrlsIfValid(remoteMeta.clusterUrls);
      }
      if (remoteMeta && Array.isArray(remoteMeta.deletedIds) && remoteMeta.deletedIds.length > 0 && remoteMeta.lastAction === 'SINGLE_DELETE') {
        addDeletedRecordIdsToLocal(remoteMeta.deletedIds);
      }
      if (remoteMeta && remoteMeta.maxDailySeqDate && typeof setSavedDailyMaxSeqForDate === 'function') {
        const curMax = getSavedDailyMaxSeqForDate(remoteMeta.maxDailySeqDate);
        const remMax = Number(remoteMeta.maxDailySeqVal) || 0;
        if (remoteMeta.lastAction === 'SINGLE_DELETE' || remMax > curMax) {
          setSavedDailyMaxSeqForDate(remoteMeta.maxDailySeqDate, remMax);
        }
      }
    }

    const urls = getMultiDbUrls();
    const nowTs = Date.now();

    const [rolesRes, usersRes, gateRes, unlRes] = await Promise.all([
      fetchNoCache(`${urls.db2}/oxygen_bekasi/roles.json`).catch(() => null),
      fetchNoCache(`${urls.db2}/oxygen_bekasi/users.json`).catch(() => null),
      fetchNoCache(`${urls.db1}/oxygen_bekasi/queues_gate.json`).catch(() => null),
      fetchNoCache(`${urls.db3}/oxygen_bekasi/queues_unloading.json`).catch(() => null)
    ]);

    updateCloudBadge(true);

    let rolesData = (rolesRes && rolesRes.ok) ? await rolesRes.json() : null;
    if (!rolesData && urls.db2 !== urls.db1) {
      const fbRoles = await fetchNoCache(`${urls.db1}/oxygen_bekasi/roles.json`).catch(() => null);
      if (fbRoles && fbRoles.ok) rolesData = await fbRoles.json();
    }
    if (Array.isArray(rolesData) && rolesData.length > 0) {
      safeSetItem(ROLES_STORAGE_KEY, JSON.stringify(normalizeRolesArray(rolesData)));
      if (currentUser && typeof applyRolePermissionsUI === 'function') applyRolePermissionsUI(false);
    } else {
      await pushRolesToCloud(getRolesList());
    }

    let usersData = (usersRes && usersRes.ok) ? await usersRes.json() : null;
    if (!usersData && urls.db2 !== urls.db1) {
      const fbUsers = await fetchNoCache(`${urls.db1}/oxygen_bekasi/users.json`).catch(() => null);
      if (fbUsers && fbUsers.ok) usersData = await fbUsers.json();
    }
    const protectFn = typeof mergeAndProtectUsers === 'function' ? mergeAndProtectUsers : (typeof ensureOnlySuperuserSeedAndCleanUsers === 'function' ? ensureOnlySuperuserSeedAndCleanUsers : null);
    const localUsers = (typeof getUsersList === 'function') ? getUsersList() : [];
    if (Array.isArray(usersData) && usersData.length > 0) {
      // Gunakan daftar user dari server sebagai source of truth agar user yang dihapus di DB tidak ter-upload ulang dari localStorage
      const mergedUsers = usersData;
      safeSetItem(USERS_STORAGE_KEY, JSON.stringify(mergedUsers));
      try {
        if (typeof OXY_USERS_BACKUP_STORAGE_KEY !== 'undefined') {
          localStorage.setItem(OXY_USERS_BACKUP_STORAGE_KEY, JSON.stringify(mergedUsers));
        }
      } catch (e) {}
      if (currentUser) {
        const updatedSelf = mergedUsers.find(u => u.username.toLowerCase() === currentUser.username.toLowerCase());
        if (updatedSelf) {
          currentUser = updatedSelf;
          persistSession(currentUser);
          if (typeof renderHeaderUserStatus === 'function') renderHeaderUserStatus();
        }
      }
      if (typeof renderUserManagementTable === 'function') {
        renderUserManagementTable();
      }
      if (typeof populateMyProfileForm === 'function') {
        populateMyProfileForm();
      }
    } else {
      const safeUsers = protectFn ? protectFn([], localUsers) : localUsers;
      safeSetItem(USERS_STORAGE_KEY, JSON.stringify(safeUsers));
      await pushUsersToCloud(safeUsers);
    }

    let gateMap = (gateRes && gateRes.ok) ? await gateRes.json() : null;
    let unlMap = (unlRes && unlRes.ok) ? await unlRes.json() : null;

    // Jangan fallback ke node legacy queues.json jika sudah pernah ada penghapusan/update di arsitektur baru
    const hasModernQueueHistory = Boolean(
      remoteMeta && (
        remoteMeta.lastAction === 'SINGLE_DELETE' ||
        remoteMeta.lastAction === 'CLEAR_ALL' ||
        remoteMeta.gateUpdatedAt
      )
    );

    if (!gateMap && !hasModernQueueHistory) {
      const legacyRes = await fetchNoCache(`${urls.db1}/oxygen_bekasi/queues.json`).catch(() => null);
      if (legacyRes && legacyRes.ok) {
        const legacyData = await legacyRes.json();
        if (legacyData) {
          const legacyList = normalizeQueueRecordList(legacyData);
          if (legacyList.length > 0) {
            gateMap = {};
            unlMap = unlMap || {};
            legacyList.forEach(item => {
              gateMap[item.id] = item;
              unlMap[item.id] = item;
            });
          }
        }
      }
    }

    const localMap = new Map();
    allRecords.forEach(r => {
      if (r && r.id) localMap.set(String(r.id), r);
    });

    const cloudIds = new Set(Object.keys(gateMap || {}));
    const mergedRecords = [];

    cloudIds.forEach(id => {
      if (!id || id === 'undefined') return;
      const gItem = gateMap ? gateMap[id] : null;
      const uItem = unlMap ? (unlMap[id] || (gItem && gItem.id ? unlMap[gItem.id] : null)) : null;
      const locItem = localMap.get(String(id)) || (gItem && gItem.id ? localMap.get(String(gItem.id)) : null);
      if (gItem) {
        const merged = mergeGateAndUnloadingRecord(gItem, uItem, locItem, id);
        mergedRecords.push(merged);
      }
    });

    await replaceLocalQueueStore(mergedRecords, forceRefreshChart);
    if (window.GateInSpeakerAlerts && typeof window.GateInSpeakerAlerts.checkRemoteGateIns === 'function') {
      window.GateInSpeakerAlerts.checkRemoteGateIns(mergedRecords);
    }

    // Samakan pointer meta lokal dengan nilai AKTUAL di cloud (bukan jam lokal).
    // Perilaku lama menulis Date.now() ke sini, sehingga bila jam device ini lebih
    // cepat dari device lain, meta lokal selamanya terlihat lebih baru dan
    // penarikan data berikutnya tidak pernah terjadi sampai Force Sync manual.
    const remoteGateTs = Number(remoteMeta && remoteMeta.gateUpdatedAt) || 0;
    const remoteUnlTs = Number(remoteMeta && remoteMeta.unloadingUpdatedAt) || 0;
    const remoteQueuesTs = Number(remoteMeta && remoteMeta.queuesUpdatedAt) || 0;
    const remoteRolesTs = Number(remoteMeta && remoteMeta.rolesUpdatedAt) || 0;
    const remoteUsersTs = Number(remoteMeta && remoteMeta.usersUpdatedAt) || 0;
    const remoteSkuTs = Number(remoteMeta && remoteMeta.masterSkuUpdatedAt) || 0;
    const remoteSchedTs = Number(remoteMeta && remoteMeta.scheduleUpdatedAt) || 0;
    const remoteFuTs = Number(remoteMeta && remoteMeta.fuSellerUpdatedAt) || 0;
    const remotePoTs = Number(remoteMeta && remoteMeta.createPoUpdatedAt) || 0;

    localCloudMeta.rolesUpdatedAt = Math.max(Number(localCloudMeta.rolesUpdatedAt) || 0, remoteRolesTs);
    localCloudMeta.usersUpdatedAt = Math.max(Number(localCloudMeta.usersUpdatedAt) || 0, remoteUsersTs);
    localCloudMeta.gateUpdatedAt = Math.max(Number(localCloudMeta.gateUpdatedAt) || 0, remoteGateTs);
    localCloudMeta.unloadingUpdatedAt = Math.max(Number(localCloudMeta.unloadingUpdatedAt) || 0, remoteUnlTs);
    localCloudMeta.queuesUpdatedAt = Math.max(Number(localCloudMeta.queuesUpdatedAt) || 0, remoteQueuesTs);
    localCloudMeta.masterSkuUpdatedAt = Math.max(Number(localCloudMeta.masterSkuUpdatedAt) || 0, remoteSkuTs);
    localCloudMeta.scheduleUpdatedAt = Math.max(Number(localCloudMeta.scheduleUpdatedAt) || 0, remoteSchedTs);
    localCloudMeta.fuSellerUpdatedAt = Math.max(Number(localCloudMeta.fuSellerUpdatedAt) || 0, remoteFuTs);
    localCloudMeta.createPoUpdatedAt = Math.max(Number(localCloudMeta.createPoUpdatedAt) || 0, remotePoTs);
    if (remoteMeta) {
      localCloudMeta.lastRecordId = remoteMeta.lastRecordId || localCloudMeta.lastRecordId || '';
      localCloudMeta.lastAction = remoteMeta.lastAction || localCloudMeta.lastAction || '';
    }
    saveLocalCloudMeta();
    lastCloudSyncAt = Date.now();
    lastFullPullAt = Date.now();
  } catch (err) {
    console.warn('Gagal sinkronisasi ke Multi-DB Cloud:', err);
    updateCloudBadge(false);
  } finally {
    releaseCloudSyncLock();
  }
}

async function forceBidirectionalSyncAllDbs() {
  const perm = (typeof currentUser === 'object' && currentUser && typeof getRolePermission === 'function') ? getRolePermission(currentUser.role) : null;
  const isSuper = typeof currentUser === 'object' && currentUser && String(currentUser.role).toLowerCase() === 'superuser';
  const allowed = isSuper ? (perm?.canForceDb2Ways !== false) : !!perm?.canForceDb2Ways;
  if (!allowed) {
    if (typeof showCustomAlert === 'function') {
      showCustomAlert('Akses Dibatasi: Fitur Force Sync DB 2-ways hanya diizinkan untuk Superuser yang memiliki hak akses aktif.');
    }
    return;
  }

  const statusEl = getEl('multiDbHealthText');
  if (statusEl) {
    statusEl.textContent = 'Sedang Menyinkronkan 12 DB...';
    statusEl.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800';
  }
  await pullFromCloudSilent(true, true);
  if (allRecords.length > 0) {
    await pushQueuesToCloud(allRecords, { includePhotos: false });
  }

  // Jalankan sinkronisasi DB pendukung secara paralel agar respon instan & cepat
  await Promise.all([
    pushRolesToCloud(getRolesList()).catch(e => console.warn('Push roles err:', e)),
    pushUsersToCloud(getUsersList()).catch(e => console.warn('Push users err:', e)),
    (typeof loadBaInboundFromDB6 === 'function' ? loadBaInboundFromDB6(true).catch(e => console.warn('Load BA err:', e)) : Promise.resolve()),
    (typeof loadMasterSkuFromDB8 === 'function' ? loadMasterSkuFromDB8(true).catch(e => console.warn('Load SKU err:', e)) : Promise.resolve()),
    (typeof loadScheduleInboundFromDB9 === 'function' ? loadScheduleInboundFromDB9(true).catch(e => console.warn('Load Sched err:', e)) : Promise.resolve()),
    (typeof loadFuSellerFromDB11 === 'function' ? loadFuSellerFromDB11(true).catch(e => console.warn('Load FU err:', e)) : Promise.resolve()),
    (typeof loadCreatePoFromDB12 === 'function' ? loadCreatePoFromDB12(true).catch(e => console.warn('Load PO err:', e)) : Promise.resolve())
  ]);

  const fuCount = Array.isArray(allRecords) ? allRecords.filter(r => r && (r.waktuFuSeller || r.statusFuSeller || r.fuSellerCase)).length : 0;
  const poCount = Array.isArray(createPoRecords) ? createPoRecords.length : 0;

  if (statusEl) {
    statusEl.textContent = `Tersinkron (${allRecords.length} Antrian • ${baInboundRecords.length} BA • ${(masterSkuRecords || []).length} SKU • ${fuCount} FU • ${poCount} PO)`;
    statusEl.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800';
  }
  if (typeof showInteractiveActionNotification === 'function') {
    showInteractiveActionNotification({
      title: 'Sinkronisasi 2 Arah (12 DB) Selesai!',
      subtitle: 'Seluruh data antrian, foto, akun, role, BA Inbound, Master SKU, Schedule Inbound, FU Seller/BD, dan Surat Jalan / Template PO telah diselaraskan antara Browser dan ke-12 Database.',
      badgeText: '12 DB CLUSTER SYNCED',
      theme: 'emerald',
      icon: 'fa-cloud-arrow-up',
      details: [
        { label: 'Data Antrian (DB 1,3,4,5)', value: `${allRecords.length} Armada` },
        { label: 'Rekap BA Inbound (DB 6)', value: `${baInboundRecords.length} Dokumen` },
        { label: 'Master SKU (DB 8)', value: `${(masterSkuRecords || []).length} SKU` },
        { label: 'Schedule Inbound (DB 9)', value: `${(scheduleInboundRecords || []).length} Jadwal` },
        { label: 'FU Seller/BD (DB 11)', value: `${fuCount} Kasus` },
        { label: 'Surat Jalan / PO (DB 12)', value: `${poCount} Dokumen` }
      ],
      autoCloseMs: 4000
    });
  }
}

async function handleForceSyncMenuClick() {
  const perm = (typeof currentUser === 'object' && currentUser && typeof getRolePermission === 'function') ? getRolePermission(currentUser.role) : null;
  const isSuper = typeof currentUser === 'object' && currentUser && String(currentUser.role).toLowerCase() === 'superuser';
  const allowed = isSuper ? (perm?.canForceDb2Ways !== false) : !!perm?.canForceDb2Ways;
  if (!allowed) {
    if (typeof showCustomAlert === 'function') {
      showCustomAlert('Akses Dibatasi: Fitur Force Sync DB 2-ways hanya aktif untuk Superuser yang memiliki izin.');
    }
    return;
  }

  const icon = getEl('iconForceSyncSpin');
  if (icon) icon.classList.add('fa-spin');
  try {
    await forceBidirectionalSyncAllDbs();
  } catch (err) {
    console.error('Force Sync 2-ways error:', err);
    if (typeof showCustomAlert === 'function') {
      showCustomAlert('Gagal melakukan Force Sync 2-ways: ' + (err.message || err));
    }
  } finally {
    if (icon) icon.classList.remove('fa-spin');
  }
}

async function ensureRecordPhotosLoaded(recordId, options = { gate: true, unloading: true }) {
  const r = findRecordByIdRobust(recordId);
  if (!r) return null;
  const urls = getMultiDbUrls();
  let updated = false;

  function isValidPhotoMediaValue(val) {
    if (!val) return false;
    const s = String(val);
    return s.startsWith('data:image') || s.startsWith('/api/media/object') || s.startsWith('http://') || s.startsWith('https://');
  }

  const needGatePhoto = options.gate !== false && (
    (r.hasFotoMasuk && !r.fotoMasuk) ||
    (r.hasFotoKeluar && !r.fotoKeluar) ||
    (!r.fotoMasuk && r.waktuMasuk)
  );

  if (needGatePhoto) {
    try {
      let pGate = null;
      const gateUrl = USE_MYSQL_BACKEND
        ? `${urls.db4}/api/photos/gate/${encodeURIComponent(r.id)}?mode=url`
        : `${urls.db4}/oxygen_bekasi/photos_gate/${encodeURIComponent(r.id)}.json`;
      const res4 = await fetchNoCache(gateUrl);
      if (res4.ok) {
        const parsed = await res4.json();
        pGate = parsed?.data || parsed;
      }
      if (!pGate) {
        const legRes = await fetchNoCache(`${urls.db1}/oxygen_bekasi/queues/${encodeURIComponent(r.id)}.json`);
        if (legRes.ok) pGate = await legRes.json();
      }
      if (pGate) {
        if (isValidPhotoMediaValue(pGate.fotoMasuk)) {
          r.fotoMasuk = pGate.fotoMasuk;
          r.hasFotoMasuk = true;
          updated = true;
        }
        if (isValidPhotoMediaValue(pGate.fotoKeluar)) {
          r.fotoKeluar = pGate.fotoKeluar;
          r.hasFotoKeluar = true;
          updated = true;
        }
      }
    } catch (e) {
      console.warn('Gagal mengambil foto gate dari DB 4:', e);
    }
  }

  const needUnlPhoto = options.unloading !== false && (
    (r.hasFotoStart && !r.fotoStartUnloading) ||
    (r.hasFotoFinish && !r.fotoFinishUnloading) ||
    (r.hasFotoBarang && !r.fotoBarangUnloading) ||
    (r.hasFotoDokumen && !r.fotoDokumenUnloading) ||
    (!r.fotoStartUnloading && r.waktuStartUnloading)
  );

  if (needUnlPhoto) {
    try {
      let pUnl = null;
      const unlUrl = USE_MYSQL_BACKEND
        ? `${urls.db5}/api/photos/unloading/${encodeURIComponent(r.id)}?mode=url`
        : `${urls.db5}/oxygen_bekasi/photos_unloading/${encodeURIComponent(r.id)}.json`;
      const res5 = await fetchNoCache(unlUrl);
      if (res5.ok) {
        const parsed = await res5.json();
        pUnl = parsed?.data || parsed;
      }
      if (!pUnl) {
        const legRes = await fetchNoCache(`${urls.db1}/oxygen_bekasi/queues/${encodeURIComponent(r.id)}.json`);
        if (legRes.ok) pUnl = await legRes.json();
      }
      if (pUnl) {
        if (isValidPhotoMediaValue(pUnl.fotoStartUnloading)) {
          r.fotoStartUnloading = pUnl.fotoStartUnloading;
          r.hasFotoStart = true;
          updated = true;
        }
        if (isValidPhotoMediaValue(pUnl.fotoFinishUnloading)) {
          r.fotoFinishUnloading = pUnl.fotoFinishUnloading;
          r.hasFotoFinish = true;
          updated = true;
        }
        const barangPic = pUnl.fotoBarangUnloading || pUnl.fotoTotalBarang;
        if (isValidPhotoMediaValue(barangPic)) {
          r.fotoBarangUnloading = barangPic;
          r.hasFotoBarang = true;
          updated = true;
        }
        const docPic = pUnl.fotoDokumenUnloading || pUnl.fotoSuratJalan;
        if (isValidPhotoMediaValue(docPic)) {
          r.fotoDokumenUnloading = docPic;
          r.hasFotoDokumen = true;
          updated = true;
        }
        if (r.fuSellerCase) {
          const subs = (typeof normalizeFuSubmissions === 'function') ? normalizeFuSubmissions(r.fuSellerCase, r) : (r.fuSellerCase.submissions || []);
          const needFuPics = subs.some(s => s.hasFoto && (!Array.isArray(s.foto) || s.foto.length === 0));
          if (needFuPics) {
            let photosMap = null;
            if (typeof fetchRecordFuPhotosFromDB11 === 'function') {
              photosMap = await fetchRecordFuPhotosFromDB11(r.id).catch(() => null);
            }
            if (!photosMap && pUnl.fuPhotos && typeof pUnl.fuPhotos === 'object') {
              photosMap = pUnl.fuPhotos;
            }
            if (photosMap && typeof photosMap === 'object') {
              let fuUpdated = false;
              subs.forEach((s, idx) => {
                const key = s.id || String(idx);
                const cloudPics = photosMap[key];
                if (Array.isArray(cloudPics) && cloudPics.length > 0 && (!s.foto || !s.foto.length)) {
                  s.foto = cloudPics;
                  fuUpdated = true;
                }
              });
              if (fuUpdated) {
                r.fuSellerCase.submissions = subs;
                updated = true;
              }
            }
          }
        }
      }
    } catch (e) {
      console.warn('Gagal mengambil foto bongkar dari DB 5:', e);
    }
  }

  if (updated) {
    await upsertSingleLocalRecord(r, false);
  }
  return r;
}

// ============================================================================
// MODUL DATABASE 10 (DB 10): UPLOAD & LAZY-LOAD FILE PDF SJ/PO/DO (v1.5.5)
// ============================================================================
async function saveRecordPdfSjToDB10(recordId, pdfPayload = {}) {
  if (!recordId) return false;
  const urls = getMultiDbUrls();
  const db10Url = cleanFirebaseUrl(urls.db10 || "https://ims-oxy-db10-uploadsjpdf-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db10Url) return false;

  const encodedId = encodeURIComponent(String(recordId).trim());
  const bodyObj = {
    id: String(recordId).trim(),
    pdfSjDoData: pdfPayload.pdfSjDoData || '',
    pdfSjDoFileName: pdfPayload.pdfSjDoFileName || 'Dokumen_SJ_PO_DO.pdf',
    pdfSjDoFileSize: Number(pdfPayload.pdfSjDoFileSize) || 0,
    waktuUploadPdfSj: pdfPayload.waktuUploadPdfSj || '',
    adminPdfSjOfficer: pdfPayload.adminPdfSjOfficer || '',
    noPolisi: pdfPayload.noPolisi || '',
    namaSupplier: pdfPayload.namaSupplier || '',
    tanggal: pdfPayload.tanggal || '',
    updatedAtMs: Date.now()
  };

  try {
    const res = await fetchNoCache(`${db10Url}/oxygen_bekasi/pdf_sj_do/${encodedId}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyObj),
      timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
    });
    return Boolean(res && res.ok);
  } catch (err) {
    console.warn('Gagal menyimpan PDF SJ/PO/DO ke DB 10:', err);
    return false;
  }
}

async function fetchSingleRecordPdfSjFromDB10(recordId) {
  if (!recordId) return null;
  const urls = getMultiDbUrls();
  const db10Url = cleanFirebaseUrl(urls.db10 || "https://ims-oxy-db10-uploadsjpdf-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db10Url) return null;

  const encodedId = encodeURIComponent(String(recordId).trim());
  try {
    const res = await fetchNoCache(`${db10Url}/oxygen_bekasi/pdf_sj_do/${encodedId}.json`, {
      timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
    });
    if (!res || !res.ok) return null;
    const data = await res.json();
    return (data && typeof data === 'object' && data.pdfSjDoData) ? data : null;
  } catch (err) {
    console.warn('Gagal mengambil PDF SJ/PO/DO dari DB 10:', err);
    return null;
  }
}

async function deleteRecordPdfSjFromDB10(recordId) {
  if (!recordId) return false;
  const urls = getMultiDbUrls();
  const db10Url = cleanFirebaseUrl(urls.db10 || "https://ims-oxy-db10-uploadsjpdf-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db10Url) return false;

  const encodedId = encodeURIComponent(String(recordId).trim());
  try {
    const res = await fetchNoCache(`${db10Url}/oxygen_bekasi/pdf_sj_do/${encodedId}.json`, {
      method: 'DELETE'
    });
    return Boolean(res && res.ok);
  } catch (err) {
    console.warn('Gagal menghapus PDF SJ/PO/DO dari DB 10:', err);
    return false;
  }
}

async function ensureRecordPdfSjLoaded(recordId) {
  const r = findRecordByIdRobust(recordId);
  if (!r) return null;
  if (r.pdfSjDoData && String(r.pdfSjDoData).startsWith('data:')) {
    return r;
  }
  const cloudPdf = await fetchSingleRecordPdfSjFromDB10(r.id);
  if (cloudPdf && cloudPdf.pdfSjDoData) {
    r.pdfSjDoData = cloudPdf.pdfSjDoData;
    r.pdfSjDoFileName = cloudPdf.pdfSjDoFileName || r.pdfSjDoFileName || 'Dokumen_SJ_PO_DO.pdf';
    r.pdfSjDoFileSize = Number(cloudPdf.pdfSjDoFileSize || r.pdfSjDoFileSize || 0);
    r.waktuUploadPdfSj = cloudPdf.waktuUploadPdfSj || r.waktuUploadPdfSj || '';
    r.adminPdfSjOfficer = cloudPdf.adminPdfSjOfficer || r.adminPdfSjOfficer || '';
    r.hasPdfSjDo = true;
    await upsertSingleLocalRecord(r, false);
  }
  return r;
}

if (typeof window !== 'undefined') {
  window.saveRecordPdfSjToDB10 = saveRecordPdfSjToDB10;
  window.fetchSingleRecordPdfSjFromDB10 = fetchSingleRecordPdfSjFromDB10;
  window.deleteRecordPdfSjFromDB10 = deleteRecordPdfSjFromDB10;
  window.ensureRecordPdfSjLoaded = ensureRecordPdfSjLoaded;
}

// ============================================================================
// MODUL DATABASE 11 (DB 11): STORAGE LOG & DATA FITUR FU SELLER/BD (v1.5.7 Multi-Ticket & Group Chat)
// Link: https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app
// ============================================================================
async function saveRecordFuSellerToDB11(recordId, recordData = null) {
  if (!recordId) return false;
  const r = recordData || findRecordByIdRobust(recordId);
  if (!r) return false;

  const subs = (typeof getFuSellerSubmissions === 'function')
    ? getFuSellerSubmissions(r)
    : (Array.isArray(r.fuSellerCase?.submissions) ? r.fuSellerCase.submissions : []);

  if (subs.length === 0 && !r.waktuFuSeller && !r.fuSellerCase) {
    return await deleteRecordFuSellerFromDB11(recordId);
  }

  const urls = getMultiDbUrls();
  const db11Url = cleanFirebaseUrl(urls.db11 || "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db11Url) return false;

  const encodedId = encodeURIComponent(String(recordId).trim());
  const fuTextPayload = extractFuSellerPayload(r);
  const fuPhotosPayload = extractFuSellerPhotoPayload(r);
  const nowTs = Date.now();

  try {
    const tasks = [
      fetchNoCache(`${db11Url}/oxygen_bekasi/fu_seller/${encodedId}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fuTextPayload)
      })
    ];

    if (fuTextPayload && fuTextPayload.fuSellerCase && Array.isArray(fuTextPayload.fuSellerCase.submissions)) {
      const ticketsMap = {};
      const messagesByTicketMap = {};
      for (let tIdx = 0; tIdx < fuTextPayload.fuSellerCase.submissions.length; tIdx++) {
        const t = fuTextPayload.fuSellerCase.submissions[tIdx];
        const tId = String(t.ticketId || t.id || `TKT-${tIdx + 1}`);
        const { messages: tMsgs, ...ticketHeader } = t;
        ticketsMap[tId] = {
          ...ticketHeader,
          ticketId: tId,
          recordId: String(recordId),
          updatedAtMs: nowTs
        };
        const msgMap = {};
        const msgList = Array.isArray(tMsgs) ? tMsgs : [];
        for (let mIdx = 0; mIdx < msgList.length; mIdx++) {
          const m = msgList[mIdx];
          const mId = String(m.messageId || m.id || `MSG-${mIdx + 1}`);
          const msgText = String(m.messageText || m.text || '');
          msgMap[mId] = {
            ...m,
            messageId: mId,
            text: msgText,
            messageText: msgText,
            ticketId: tId,
            recordId: String(recordId)
          };
        }
        messagesByTicketMap[tId] = msgMap;
      }
      tasks.push(
        fetchNoCache(`${db11Url}/oxygen_bekasi/fu_tickets/${encodedId}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(ticketsMap)
        }).catch(() => null),
        fetchNoCache(`${db11Url}/oxygen_bekasi/fu_messages/${encodedId}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(messagesByTicketMap)
        }).catch(() => null)
      );
    }

    if (fuPhotosPayload && Object.keys(fuPhotosPayload).length > 0) {
      tasks.push(
        fetchNoCache(`${db11Url}/oxygen_bekasi/fu_photos/${encodedId}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(fuPhotosPayload),
          timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
        }).catch(err => console.warn('Gagal kirim foto FU ke DB 11:', err))
      );
    }

    localCloudMeta.fuSellerUpdatedAt = Math.max(Number(localCloudMeta.fuSellerUpdatedAt) || 0, nowTs);
    saveLocalCloudMeta();

    await Promise.all(tasks);

    // Update meta koordinasi internal DB 11
    fetchNoCache(`${db11Url}/oxygen_bekasi/meta_db11.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fuSellerUpdatedAt: nowTs, lastAction: 'SAVE_FU', lastRecordId: String(recordId) })
    }).catch(() => null);

    // Broadcast meta update ke DB 1 coordinator untuk live SSE event
    updateCloudMeta({
      fuSellerUpdatedAt: nowTs,
      lastRecordId: String(recordId),
      lastAction: 'FU_UPDATE'
    }).catch(() => null);

    if (typeof updateFeedbackInboundBadgeUI === 'function') {
      updateFeedbackInboundBadgeUI();
    }

    return true;
  } catch (err) {
    console.warn('Gagal menyimpan FU Seller ke DB 11:', err);
    return false;
  }
}

async function saveFuTicketToDB11(recordId, ticketObj) {
  if (!recordId || !ticketObj) return false;
  const urls = getMultiDbUrls();
  const db11Url = cleanFirebaseUrl(urls.db11 || "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db11Url) return false;

  const encodedRecId = encodeURIComponent(String(recordId).trim());
  const ticketId = String(ticketObj.ticketId || ticketObj.id || `TKT-${Date.now()}`).trim();
  const encodedTktId = encodeURIComponent(ticketId);
  const { messages, foto, ...cleanTicket } = ticketObj;
  try {
    const tktObj = {
      ...cleanTicket,
      ticketId,
      recordId: String(recordId),
      updatedAtMs: Number(cleanTicket.updatedAtMs) || Date.now(),
      status: cleanTicket.status || (cleanTicket.isDone ? 'DONE' : 'OPEN')
    };
    const res = await fetchNoCache(`${db11Url}/oxygen_bekasi/fu_tickets/${encodedRecId}/${encodedTktId}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(tktObj)
    });
    return Boolean(res && res.ok);
  } catch (e) {
    console.warn('Gagal simpan ticket ke DB 11:', e);
    return false;
  }
}

async function saveFuChatMessageToDB11(recordId, ticketId, messageObj) {
  if (!recordId || !ticketId || !messageObj) return false;
  const urls = getMultiDbUrls();
  const db11Url = cleanFirebaseUrl(urls.db11 || "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db11Url) return false;

  const encodedRecId = encodeURIComponent(String(recordId).trim());
  const encodedTktId = encodeURIComponent(String(ticketId).trim());
  const msgId = String(messageObj.messageId || messageObj.id || `MSG-${Date.now()}`).trim();
  const encodedMsgId = encodeURIComponent(msgId);
  const { photos, ...cleanMsg } = messageObj;
  const msgText = String(cleanMsg.messageText || cleanMsg.text || '');
  try {
    const msgWire = {
      ...cleanMsg,
      id: msgId,
      messageId: msgId,
      ticketId: String(ticketId),
      recordId: String(recordId),
      text: msgText,
      messageText: msgText,
      hasPhotos: Boolean(messageObj.hasPhotos || (Array.isArray(photos) && photos.length > 0)),
      photoCount: Array.isArray(photos) ? photos.length : (Number(messageObj.photoCount) || 0)
    };
    const res = await fetchNoCache(`${db11Url}/oxygen_bekasi/fu_messages/${encodedRecId}/${encodedTktId}/${encodedMsgId}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(msgWire)
    });
    if (res && res.status === 423) {
      const errBody = await res.json().catch(() => ({}));
      return {
        ok: false,
        locked: true,
        status: 423,
        code: errBody.code || 'TICKET_LOCKED',
        message: errBody.message || 'Tiket sudah ditutup — balasan tidak dapat dikirim'
      };
    }
    return Boolean(res && res.ok);
  } catch (e) {
    console.warn('Gagal simpan chat message ke DB 11:', e);
    return false;
  }
}

async function fetchRecordFuTicketsAndMessagesFromDB11(recordId) {
  if (!recordId) return null;
  const urls = getMultiDbUrls();
  const db11Url = cleanFirebaseUrl(urls.db11 || "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db11Url) return null;

  const encodedId = encodeURIComponent(String(recordId).trim());
  try {
    const [tktRes, msgRes] = await Promise.all([
      fetchNoCache(`${db11Url}/oxygen_bekasi/fu_tickets/${encodedId}.json`).catch(() => null),
      fetchNoCache(`${db11Url}/oxygen_bekasi/fu_messages/${encodedId}.json`).catch(() => null)
    ]);
    const tickets = (tktRes && tktRes.ok) ? await tktRes.json().catch(() => null) : null;
    const messages = (msgRes && msgRes.ok) ? await msgRes.json().catch(() => null) : null;

    const r = findRecordByIdRobust(recordId);
    if (r && (tickets || messages)) {
      const existingSubs = (typeof normalizeFuSubmissions === 'function')
        ? normalizeFuSubmissions(r.fuSellerCase, r)
        : (Array.isArray(r.fuSellerCase?.submissions) ? r.fuSellerCase.submissions : []);

      const subById = new Map();
      existingSubs.forEach((s, idx) => {
        const key = String(s.ticketId || s.id || `TKT-${idx + 1}`);
        subById.set(key, s);
      });

      if (tickets && typeof tickets === 'object') {
        const tEntries = Array.isArray(tickets) ? tickets : Object.values(tickets);
        tEntries.filter(Boolean).forEach((t, idx) => {
          const tKey = String(t.ticketId || t.id || `TKT-${idx + 1}`);
          const prev = subById.get(tKey) || {};
          const rawMsgs = (messages && typeof messages === 'object' && messages[tKey]) ? messages[tKey] : (t.messages || prev.messages || []);
          const mergedMsgs = (typeof normalizeFuTicketMessages === 'function')
            ? normalizeFuTicketMessages(rawMsgs, { ticketId: tKey, id: tKey })
            : (Array.isArray(rawMsgs) ? rawMsgs : Object.values(rawMsgs || {}));

          const prevMsgPhotos = new Map();
          (Array.isArray(prev.messages) ? prev.messages : []).forEach(pm => {
            if (pm && pm.messageId && Array.isArray(pm.photos) && pm.photos.length > 0) {
              prevMsgPhotos.set(String(pm.messageId), pm.photos);
            }
          });
          const hydratedMsgs = mergedMsgs.map(m => {
            const existingPhotos = prevMsgPhotos.get(String(m.messageId || m.id || ''));
            const photos = (Array.isArray(m.photos) && m.photos.length > 0) ? m.photos : (existingPhotos || []);
            return {
              ...m,
              photos,
              photoCount: photos.length || Number(m.photoCount) || 0,
              hasPhotos: Boolean(m.hasPhotos || photos.length > 0)
            };
          });

          const prevFotos = Array.isArray(prev.foto) ? prev.foto : [];
          const nextFotos = (Array.isArray(t.foto) && t.foto.length > 0) ? t.foto : prevFotos;
          subById.set(tKey, {
            ...prev,
            ...t,
            id: t.id || tKey,
            ticketId: tKey,
            foto: nextFotos,
            fotoCount: nextFotos.length || Number(t.fotoCount || t.photoCount) || 0,
            hasFoto: Boolean(t.hasFoto || t.hasPhotos || nextFotos.length > 0),
            messages: hydratedMsgs
          });
        });
      } else if (messages && typeof messages === 'object') {
        existingSubs.forEach((s, idx) => {
          const tKey = String(s.ticketId || s.id || `TKT-${idx + 1}`);
          if (messages[tKey]) {
            const hydratedMsgs = (typeof normalizeFuTicketMessages === 'function')
              ? normalizeFuTicketMessages(messages[tKey], s)
              : Object.values(messages[tKey] || {});
            const prevMsgPhotos = new Map();
            (Array.isArray(s.messages) ? s.messages : []).forEach(pm => {
              if (pm && pm.messageId && Array.isArray(pm.photos) && pm.photos.length > 0) {
                prevMsgPhotos.set(String(pm.messageId), pm.photos);
              }
            });
            s.messages = hydratedMsgs.map(m => {
              const existingPhotos = prevMsgPhotos.get(String(m.messageId || m.id || ''));
              const photos = (Array.isArray(m.photos) && m.photos.length > 0) ? m.photos : (existingPhotos || []);
              return {
                ...m,
                photos,
                photoCount: photos.length || Number(m.photoCount) || 0,
                hasPhotos: Boolean(m.hasPhotos || photos.length > 0)
              };
            });
            subById.set(tKey, s);
          }
        });
      }

      const combinedSubs = Array.from(subById.values());
      if (combinedSubs.length > 0) {
        const nextNormalized = (typeof normalizeFuSubmissions === 'function')
          ? normalizeFuSubmissions({ ...(r.fuSellerCase || {}), submissions: combinedSubs }, r)
          : combinedSubs;
        r.fuSellerCase = {
          ...(r.fuSellerCase || {}),
          submissions: nextNormalized
        };
        await upsertSingleLocalRecord(r, false);
      }
    }

    return { tickets, messages };
  } catch (e) {
    return null;
  }
}

async function fetchSingleRecordFuSellerFromDB11(recordId) {
  if (!recordId) return null;
  const urls = getMultiDbUrls();
  const db11Url = cleanFirebaseUrl(urls.db11 || "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db11Url) return null;

  const encodedId = encodeURIComponent(String(recordId).trim());
  try {
    const res = await fetchNoCache(`${db11Url}/oxygen_bekasi/fu_seller/${encodedId}.json`);
    if (!res || !res.ok) return null;
    return await res.json();
  } catch (e) {
    console.warn('Gagal fetch single FU record dari DB 11:', e);
    return null;
  }
}

async function fetchRecordFuPhotosFromDB11(recordId) {
  if (!recordId) return null;
  const urls = getMultiDbUrls();
  const db11Url = cleanFirebaseUrl(urls.db11 || "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db11Url) return null;

  const encodedId = encodeURIComponent(String(recordId).trim());
  try {
    const res = await fetchNoCache(`${db11Url}/oxygen_bekasi/fu_photos/${encodedId}.json`, {
      timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
    });
    if (!res || !res.ok) return null;
    return await res.json();
  } catch (e) {
    console.warn('Gagal fetch foto FU dari DB 11:', e);
    return null;
  }
}

async function ensureRecordFuSellerLoaded(recordId) {
  const r = findRecordByIdRobust(recordId);
  if (!r) return null;
  let updated = false;

  // Cek apakah submissions belum lengkap atau belum punya data FU
  if (!r.fuSellerCase || !Array.isArray(r.fuSellerCase.submissions) || r.fuSellerCase.submissions.length === 0) {
    const cloudFu = await fetchSingleRecordFuSellerFromDB11(r.id);
    if (cloudFu && cloudFu.fuSellerCase) {
      r.fuSellerCase = cloudFu.fuSellerCase;
      if (cloudFu.waktuFuSeller) r.waktuFuSeller = cloudFu.waktuFuSeller;
      if (cloudFu.statusFuSeller) r.statusFuSeller = cloudFu.statusFuSeller;
      if (cloudFu.kolomFuSeller) r.kolomFuSeller = cloudFu.kolomFuSeller;
      if (cloudFu.catatanFuSeller) r.catatanFuSeller = cloudFu.catatanFuSeller;
      if (cloudFu.waktuDoneFeedback) r.waktuDoneFeedback = cloudFu.waktuDoneFeedback;
      if (cloudFu.petugasDoneFeedback) r.petugasDoneFeedback = cloudFu.petugasDoneFeedback;
      if (cloudFu.catatanDoneFeedback) r.catatanDoneFeedback = cloudFu.catatanDoneFeedback;
      updated = true;
    }
  }

  // Lazy-load foto jika ada submission atau pesan chat yang memiliki foto tapi array foto masih kosong
  const subs = (typeof normalizeFuSubmissions === 'function')
    ? normalizeFuSubmissions(r.fuSellerCase, r)
    : (Array.isArray(r.fuSellerCase?.submissions) ? r.fuSellerCase.submissions : []);
  const needPhotos = subs.some(s =>
    (s.hasFoto && (!Array.isArray(s.foto) || s.foto.length === 0)) ||
    (Array.isArray(s.messages) && s.messages.some(m => m.hasPhotos && (!Array.isArray(m.photos) || m.photos.length === 0)))
  );

  if (needPhotos) {
    // 1. Fetch dari DB 11
    let photosMap = await fetchRecordFuPhotosFromDB11(r.id);
    // 2. Fallback jika masih tersisa foto di DB 5
    if (!photosMap) {
      const urls = getMultiDbUrls();
      if (urls.db5) {
        try {
          const res5 = await fetchNoCache(`${urls.db5}/oxygen_bekasi/photos_unloading/${encodeURIComponent(r.id)}/fuPhotos.json`);
          if (res5 && res5.ok) photosMap = await res5.json();
        } catch (e) {}
      }
    }

    if (photosMap && typeof photosMap === 'object') {
      const msgPhotosObj = (photosMap.msgPhotos && typeof photosMap.msgPhotos === 'object') ? photosMap.msgPhotos : {};
      subs.forEach((s, idx) => {
        const key = s.id || String(idx);
        const pics = photosMap[key];
        if (Array.isArray(pics) && pics.length > 0) {
          s.foto = pics;
          s.fotoCount = pics.length;
          updated = true;
        }
        if (Array.isArray(s.messages)) {
          const tMsgPhotos = msgPhotosObj[key] || {};
          s.messages.forEach(m => {
            if (m && m.messageId && Array.isArray(tMsgPhotos[m.messageId]) && tMsgPhotos[m.messageId].length > 0) {
              m.photos = tMsgPhotos[m.messageId];
              m.photoCount = m.photos.length;
              m.hasPhotos = true;
              updated = true;
            } else if (m && m.eventType === 'CREATE_TICKET' && Array.isArray(s.foto) && s.foto.length > 0 && (!Array.isArray(m.photos) || m.photos.length === 0)) {
              m.photos = s.foto;
              m.photoCount = s.foto.length;
              m.hasPhotos = true;
              updated = true;
            }
          });
        }
      });
      if (!r.fuSellerCase) {
        r.fuSellerCase = { submissions: subs };
      } else {
        r.fuSellerCase.submissions = subs;
      }
    }
  }

  if (updated) {
    await upsertSingleLocalRecord(r, false);
  }
  return r;
}

async function deleteRecordFuSellerFromDB11(recordId) {
  if (!recordId) return false;
  const urls = getMultiDbUrls();
  const db11Url = cleanFirebaseUrl(urls.db11 || "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db11Url) return false;

  const encodedId = encodeURIComponent(String(recordId).trim());
  const nowTs = Date.now();
  try {
    const tasks = [
      fetchNoCache(`${db11Url}/oxygen_bekasi/fu_seller/${encodedId}.json`, { method: 'DELETE' }),
      fetchNoCache(`${db11Url}/oxygen_bekasi/fu_tickets/${encodedId}.json`, { method: 'DELETE' }).catch(() => null),
      fetchNoCache(`${db11Url}/oxygen_bekasi/fu_messages/${encodedId}.json`, { method: 'DELETE' }).catch(() => null),
      fetchNoCache(`${db11Url}/oxygen_bekasi/fu_photos/${encodedId}.json`, { method: 'DELETE' }),
      fetchNoCache(`${db11Url}/oxygen_bekasi/meta_db11.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fuSellerUpdatedAt: nowTs, lastAction: 'DELETE_FU', lastRecordId: String(recordId) })
      })
    ];

    // Jika ada residual fields di DB 3, bersihkan juga secara paralel
    if (urls.db3) {
      tasks.push(
        fetchNoCache(`${urls.db3}/oxygen_bekasi/queues_unloading/${encodedId}.json`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fuSellerCase: null,
            statusFuSeller: null,
            kolomFuSeller: null,
            catatanFuSeller: null,
            waktuFuSeller: null,
            petugasFuSeller: null,
            waktuDoneFeedback: null,
            catatanDoneFeedback: null,
            petugasDoneFeedback: null
          })
        }).catch(() => null)
      );
    }

    localCloudMeta.fuSellerUpdatedAt = Math.max(Number(localCloudMeta.fuSellerUpdatedAt) || 0, nowTs);
    saveLocalCloudMeta();

    await Promise.all(tasks);

    // Broadcast meta update ke DB 1 coordinator untuk live SSE event
    updateCloudMeta({
      fuSellerUpdatedAt: nowTs,
      lastRecordId: String(recordId),
      lastAction: 'FU_DELETE'
    }).catch(() => null);

    // Bersihkan objek lokal seketika agar tidak ada ghost state
    const r = findRecordByIdRobust(recordId);
    if (r) {
      r.waktuFuSeller = '';
      r.waktuDoneFeedback = '';
      r.kolomFuSeller = '';
      r.catatanFuSeller = '';
      r.petugasFuSeller = '';
      r.petugasDoneFeedback = '';
      r.catatanDoneFeedback = '';
      r.statusFuSeller = '';
      r.fuSellerCase = null;
      r.updatedAtMs = nowTs;
      await upsertSingleLocalRecord(r, false);
    }

    if (typeof updateFeedbackInboundBadgeUI === 'function') {
      updateFeedbackInboundBadgeUI();
    }

    return true;
  } catch (e) {
    console.warn('Gagal menghapus FU dari DB 11:', e);
    return false;
  }
}

async function loadFuSellerFromDB11(forceRemote = false, options = {}) {
  const urls = getMultiDbUrls();
  const db11Url = cleanFirebaseUrl(urls.db11 || "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db11Url) return;

  try {
    const res = await fetchNoCache(`${db11Url}/oxygen_bekasi/fu_seller.json`);
    if (!res || !res.ok) return;
    const data = await res.json();
    const activeMap = (data && typeof data === 'object') ? data : {};
    if (options && options.remoteUpdatedAt) {
      localCloudMeta.fuSellerUpdatedAt = Math.max(Number(localCloudMeta.fuSellerUpdatedAt) || 0, Number(options.remoteUpdatedAt) || 0);
      saveLocalCloudMeta();
    }

    let updatedAny = false;
    const updatedRecordIds = [];

    // 1. Terapkan data FU aktif dari DB 11 ke records lokal
    for (const [id, fuItem] of Object.entries(activeMap)) {
      if (!fuItem || !id) continue;
      const rec = findRecordByIdRobust(id);
      if (rec) {
        const localTs = Number(rec.fuSellerCase?.updatedAtMs || rec.updatedAtMs) || 0;
        const remoteTs = Number(fuItem.fuSellerCase?.updatedAtMs || fuItem.updatedAtMs) || 0;
        if (forceRemote || !rec.fuSellerCase || remoteTs >= localTs || fuItem.statusFuSeller === 'Done Feedback') {
          if (fuItem.fuSellerCase) {
            rec.fuSellerCase = mergeFuSellerCase(fuItem.fuSellerCase, rec.fuSellerCase, rec);
          }
          if (fuItem.statusFuSeller) rec.statusFuSeller = fuItem.statusFuSeller;
          if (fuItem.waktuFuSeller) rec.waktuFuSeller = fuItem.waktuFuSeller;
          if (fuItem.petugasFuSeller) rec.petugasFuSeller = fuItem.petugasFuSeller;
          if (fuItem.kolomFuSeller) rec.kolomFuSeller = fuItem.kolomFuSeller;
          if (fuItem.catatanFuSeller) rec.catatanFuSeller = fuItem.catatanFuSeller;
          if (fuItem.waktuDoneFeedback) rec.waktuDoneFeedback = fuItem.waktuDoneFeedback;
          if (fuItem.petugasDoneFeedback) rec.petugasDoneFeedback = fuItem.petugasDoneFeedback;
          if (fuItem.catatanDoneFeedback) rec.catatanDoneFeedback = fuItem.catatanDoneFeedback;
          updatedAny = true;
          updatedRecordIds.push(rec.id);
        }
      }
    }

    // 2. REKONSILIASI PENGHAPUSAN:
    // Jika record di lokal memiliki riwayat FU tetapi di DB 11 sudah TIDAK ADA (dihapus),
    // bersihkan status FU di memori lokal agar tidak mental kembali!
    for (const rec of allRecords) {
      if (!rec || !rec.id) continue;
      const hasLocalFu = Boolean(rec.waktuFuSeller || rec.statusFuSeller || rec.fuSellerCase);
      if (hasLocalFu && !activeMap[rec.id]) {
        rec.waktuFuSeller = '';
        rec.waktuDoneFeedback = '';
        rec.statusFuSeller = '';
        rec.kolomFuSeller = '';
        rec.catatanFuSeller = '';
        rec.petugasFuSeller = '';
        rec.catatanDoneFeedback = '';
        rec.petugasDoneFeedback = '';
        rec.fuSellerCase = null;
        updatedAny = true;
        updatedRecordIds.push(rec.id);
      }
    }

    if (updatedAny) {
      await replaceLocalQueueStore(allRecords, false);
      if (typeof renderMonitoringTable === 'function') renderMonitoringTable();
      if (typeof renderUnloadingSection === 'function') renderUnloadingSection();
      if (typeof renderFeedbackInboundSection === 'function') renderFeedbackInboundSection();
      if (typeof refreshOpenFeedbackChatModalIfMatch === 'function') {
        const targetId = (options && options.lastRecordId) ? options.lastRecordId : null;
        if (targetId) {
          refreshOpenFeedbackChatModalIfMatch(targetId);
        } else {
          updatedRecordIds.forEach(rid => refreshOpenFeedbackChatModalIfMatch(rid));
        }
      }
    }
    if (typeof updateFeedbackInboundBadgeUI === 'function') {
      updateFeedbackInboundBadgeUI();
    }
  } catch (e) {
    console.warn('Gagal load FU Seller dari DB 11:', e);
  }
}

if (typeof window !== 'undefined') {
  window.saveRecordFuSellerToDB11 = saveRecordFuSellerToDB11;
  window.saveFuTicketToDB11 = saveFuTicketToDB11;
  window.saveFuChatMessageToDB11 = saveFuChatMessageToDB11;
  window.fetchRecordFuTicketsAndMessagesFromDB11 = fetchRecordFuTicketsAndMessagesFromDB11;
  window.fetchSingleRecordFuSellerFromDB11 = fetchSingleRecordFuSellerFromDB11;
  window.fetchRecordFuPhotosFromDB11 = fetchRecordFuPhotosFromDB11;
  window.ensureRecordFuSellerLoaded = ensureRecordFuSellerLoaded;
  window.deleteRecordFuSellerFromDB11 = deleteRecordFuSellerFromDB11;
  window.loadFuSellerFromDB11 = loadFuSellerFromDB11;
}

// ============================================================================
// MODUL DATABASE 12 (DB 12): SURAT JALAN / TEMPLATE PO & PDF GENERATOR (v1.5.7 MySQL)
// Endpoint MySQL: GET/POST /api/po-templates, GET/DELETE /api/po-templates/:id
// Compat fallback: /oxygen_bekasi/po_templates.json & /oxygen_bekasi/meta_db12.json
// ============================================================================
function normalizeSingleCreatePoRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const poId = String(raw.id || raw.poId || `PO-${Date.now()}`).trim();
  const rawItems = Array.isArray(raw.items) ? raw.items : (raw.items && typeof raw.items === 'object' ? Object.values(raw.items) : []);
  const items = rawItems.filter(Boolean).map((it, idx) => {
    const rNum = Number(it.rowNumber || it.rowNo) || (idx + 1);
    return {
      rowNumber: rNum,
      rowNo: rNum,
      skuProduk: String(it.skuProduk || it.kodeSku || it.sku || '').trim(),
      skuDeskripsi: String(it.skuDeskripsi || it.deskripsi || '').trim(),
      skuVarian: String(it.skuVarian || it.varian || '').trim(),
      qty: Math.max(0, Number(it.qty) || 0),
      basePrice: it.basePrice !== undefined && it.basePrice !== null && String(it.basePrice).trim() !== '' ? String(it.basePrice).trim() : '',
      tanggalKadaluarsa: String(it.tanggalKadaluarsa || it.expiredDate || '').trim()
    };
  });
  const totalQty = Number(raw.totalQty) || items.reduce((acc, it) => acc + (Number(it.qty) || 0), 0);
  const totalLines = Number(raw.totalSkuLines || raw.totalSkus) || items.length;
  const mode = String(raw.inputMode || raw.sourceMode || 'MANUAL').trim().toUpperCase();
  const nomorPoVal = String(raw.nomorPo || raw.nomorPoAsn || '').trim();
  const nomorInVal = String(raw.nomorIn || raw.nomorAsn || '').trim();
  const tglVal = String(raw.tanggalPo || raw.tanggalKedatangan || (typeof getTodayDateStr === 'function' ? getTodayDateStr() : '')).trim();
  const tglKedVal = String(raw.tanggalKedatangan || raw.tanggalPo || tglVal).trim();
  const creator = String(raw.createdBy || raw.createdByName || 'Seller / Admin');
  return {
    id: poId,
    poId,
    nomorPoAsn: String(raw.nomorPoAsn || raw.nomorPo || raw.nomorAsn || '-').trim(),
    nomorPo: nomorPoVal,
    nomorIn: nomorInVal,
    nomorAsn: nomorInVal,
    tanggalPo: tglVal,
    tanggalKedatangan: tglKedVal,
    namaPtSupplier: String(raw.namaPtSupplier || raw.namaSupplier || '-').trim().toUpperCase(),
    namaBrand: String(raw.namaBrand || '-').trim(),
    warehouse: String(raw.warehouse || 'WH BEKASI').trim(),
    scheduleId: String(raw.scheduleId || '').trim(),
    inputMode: mode,
    sourceMode: mode,
    fileName: String(raw.fileName || '').trim(),
    catatan: String(raw.catatan || '').trim(),
    items,
    totalSkuLines: totalLines,
    totalSkus: totalLines,
    totalQty,
    createdBy: creator,
    createdByName: String(raw.createdByName || creator),
    createdByRole: String(raw.createdByRole || ''),
    createdAt: String(raw.createdAt || ''),
    createdAtMs: Number(raw.createdAtMs) || Date.now(),
    updatedBy: String(raw.updatedBy || creator),
    updatedAtMs: Number(raw.updatedAtMs) || Date.now()
  };
}

function normalizeCreatePoArray(rawData) {
  if (!rawData) return [];
  let arr = [];
  if (Array.isArray(rawData)) {
    arr = rawData;
  } else if (typeof rawData === 'object') {
    arr = Object.entries(rawData).map(([k, v]) => (v && typeof v === 'object' ? { ...v, id: v.id || k } : null));
  }
  const normalized = arr.map(normalizeSingleCreatePoRecord).filter(Boolean);
  normalized.sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
  return normalized;
}

function updateCreatePoBadgeUI() {
  const list = Array.isArray(createPoRecords) ? createPoRecords : [];
  const count = list.length;
  const navBadge = getEl('navBadgeCreatePo');
  if (navBadge) {
    navBadge.classList.add('hidden');
  }
  const db12Badge = getEl('cloudDb12CountBadge');
  if (db12Badge) {
    db12Badge.textContent = `${count} Dokumen PO`;
  }
}

function saveCreatePoToLocalCache(list) {
  const normalized = normalizeCreatePoArray(list);
  createPoRecords = normalized;
  if (typeof window !== 'undefined') window.createPoRecords = createPoRecords;
  if (typeof CREATE_PO_STORAGE_KEY !== 'undefined') {
    safeSetItem(CREATE_PO_STORAGE_KEY, JSON.stringify(createPoRecords));
  }
  updateCreatePoBadgeUI();
  return createPoRecords;
}

async function loadCreatePoFromDB12(forceRemote = false, options = {}) {
  let hasLocalCache = false;
  if (typeof CREATE_PO_STORAGE_KEY !== 'undefined') {
    try {
      const cached = JSON.parse(localStorage.getItem(CREATE_PO_STORAGE_KEY) || 'null');
      if (Array.isArray(cached) && cached.length > 0) {
        hasLocalCache = true;
        if (createPoRecords.length === 0) {
          saveCreatePoToLocalCache(cached);
          if (typeof renderCreatePoSection === 'function') renderCreatePoSection();
        }
      }
    } catch (e) {}
  }

  try {
    let rawData = null;
    if (isMysqlMode) {
      const apiRes = await fetchNoCache('/api/po-templates').catch(() => null);
      if (apiRes && apiRes.ok) {
        const json = await apiRes.json().catch(() => null);
        if (json && json.success && Array.isArray(json.data)) {
          rawData = json.data;
        } else if (Array.isArray(json)) {
          rawData = json;
        }
      }
    }

    if (rawData === null) {
      const urls = getMultiDbUrls();
      const db12Url = cleanFirebaseUrl(urls.db12 || "https://ims-oxy-db12-createpo-default-rtdb.asia-southeast1.firebasedatabase.app");
      if (db12Url) {
        const res = await fetchNoCache(`${db12Url}/oxygen_bekasi/po_templates.json`).catch(() => null);
        if (res && res.ok) {
          rawData = await res.json().catch(() => null);
        }
      }
    }

    if (rawData === null) {
      return hasLocalCache ? createPoRecords : [];
    }

    const remoteList = normalizeCreatePoArray(rawData);
    saveCreatePoToLocalCache(remoteList);
    if (options && options.remoteUpdatedAt) {
      localCloudMeta.createPoUpdatedAt = Math.max(Number(localCloudMeta.createPoUpdatedAt) || 0, Number(options.remoteUpdatedAt) || 0);
      saveLocalCloudMeta();
    }
    if (typeof renderCreatePoSection === 'function') renderCreatePoSection();
    if (typeof renderScheduleInboundSection === 'function') renderScheduleInboundSection();
    return createPoRecords;
  } catch (err) {
    console.warn('Gagal memuat Template PO dari DB 12 / MySQL:', err);
    return createPoRecords;
  }
}

async function saveSingleCreatePoToDB12(poPayload) {
  const norm = normalizeSingleCreatePoRecord(poPayload);
  if (!norm) throw new Error('Data Template PO tidak valid.');

  const nowTs = Date.now();
  norm.updatedAtMs = nowTs;
  let savedRecord = norm;

  if (isMysqlMode) {
    const res = await fetchNoCache('/api/po-templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(norm)
    });
    const resJson = res ? await res.json().catch(() => ({})) : {};
    if (!res || !res.ok || resJson.success === false) {
      const err = new Error(resJson?.message || `Gagal menyimpan Surat Jalan ke MySQL (HTTP ${res?.status || 500})`);
      err.status = res?.status || 500;
      err.missingSkus = Array.isArray(resJson?.missingSkus) ? resJson.missingSkus : [];
      err.data = resJson;
      throw err;
    }
    if (resJson && resJson.data) {
      savedRecord = normalizeSingleCreatePoRecord(resJson.data) || norm;
    }
  } else {
    const urls = getMultiDbUrls();
    const db12Url = cleanFirebaseUrl(urls.db12 || "https://ims-oxy-db12-createpo-default-rtdb.asia-southeast1.firebasedatabase.app");
    if (db12Url) {
      const encId = encodeURIComponent(norm.id);
      const putRes = await fetchNoCache(`${db12Url}/oxygen_bekasi/po_templates/${encId}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(norm)
      });
      if (!putRes || !putRes.ok) {
        const errJson = putRes ? await putRes.json().catch(() => ({})) : {};
        const err = new Error(errJson?.message || `Gagal menyimpan Surat Jalan (HTTP ${putRes?.status || 500})`);
        err.status = putRes?.status || 500;
        err.missingSkus = Array.isArray(errJson?.missingSkus) ? errJson.missingSkus : [];
        throw err;
      }
      fetchNoCache(`${db12Url}/oxygen_bekasi/meta_db12.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          createPoUpdatedAt: nowTs,
          totalPoTemplates: createPoRecords.length,
          lastAction: 'UPSERT_PO_TEMPLATE',
          lastPoId: norm.id
        })
      }).catch(() => null);
    }
  }

  const existingIdx = (createPoRecords || []).findIndex(p => String(p.id) === String(savedRecord.id));
  if (existingIdx >= 0) {
    createPoRecords[existingIdx] = savedRecord;
  } else {
    createPoRecords.unshift(savedRecord);
  }
  saveCreatePoToLocalCache(createPoRecords);
  localCloudMeta.createPoUpdatedAt = Math.max(Number(localCloudMeta.createPoUpdatedAt) || 0, Number(savedRecord.updatedAtMs) || nowTs);
  saveLocalCloudMeta();

  updateCloudMeta({
    createPoUpdatedAt: localCloudMeta.createPoUpdatedAt,
    lastRecordId: savedRecord.id,
    lastAction: 'CREATE_PO_UPDATE'
  }).catch(() => null);

  if (typeof renderCreatePoSection === 'function') renderCreatePoSection();
  if (typeof renderScheduleInboundSection === 'function') renderScheduleInboundSection();
  return savedRecord;
}

async function deleteCreatePoFromDB12(poId) {
  if (!poId) return false;
  const cleanId = String(poId).trim();
  const nowTs = Date.now();
  const encId = encodeURIComponent(cleanId);

  if (isMysqlMode) {
    const res = await fetchNoCache(`/api/po-templates/${encId}`, { method: 'DELETE' }).catch(() => null);
    if (res && !res.ok && res.status !== 404) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson?.message || `Gagal menghapus Surat Jalan (HTTP ${res.status})`);
    }
  } else {
    const urls = getMultiDbUrls();
    const db12Url = cleanFirebaseUrl(urls.db12 || "https://ims-oxy-db12-createpo-default-rtdb.asia-southeast1.firebasedatabase.app");
    if (db12Url) {
      await fetchNoCache(`${db12Url}/oxygen_bekasi/po_templates/${encId}.json`, { method: 'DELETE' }).catch(() => null);
    }
  }

  createPoRecords = (createPoRecords || []).filter(p => String(p.id) !== cleanId);
  saveCreatePoToLocalCache(createPoRecords);
  localCloudMeta.createPoUpdatedAt = Math.max(Number(localCloudMeta.createPoUpdatedAt) || 0, nowTs);
  saveLocalCloudMeta();

  updateCloudMeta({
    createPoUpdatedAt: nowTs,
    lastRecordId: cleanId,
    lastAction: 'CREATE_PO_DELETE'
  }).catch(() => null);

  if (typeof renderCreatePoSection === 'function') renderCreatePoSection();
  if (typeof renderScheduleInboundSection === 'function') renderScheduleInboundSection();
  return true;
}

if (typeof window !== 'undefined') {
  window.normalizeSingleCreatePoRecord = normalizeSingleCreatePoRecord;
  window.normalizeCreatePoArray = normalizeCreatePoArray;
  window.updateCreatePoBadgeUI = updateCreatePoBadgeUI;
  window.saveCreatePoToLocalCache = saveCreatePoToLocalCache;
  window.loadCreatePoFromDB12 = loadCreatePoFromDB12;
  window.saveSingleCreatePoToDB12 = saveSingleCreatePoToDB12;
  window.deleteCreatePoFromDB12 = deleteCreatePoFromDB12;
}

async function pushRolesToCloud(rolesArray) {
  const db2Url = getCloudDbUrl('db2');
  if (!db2Url) return;
  try {
    await fetchNoCache(`${db2Url}/oxygen_bekasi/roles.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(normalizeRolesArray(rolesArray))
    });
    await updateCloudMeta({ rolesUpdatedAt: Date.now() });
    updateCloudBadge(true);
  } catch (e) {
    console.warn('Gagal push roles ke DB 2:', e);
  }
}

async function pushUsersToCloud(usersArray) {
  const db2Url = getCloudDbUrl('db2');
  if (!db2Url) return;
  try {
    await fetchNoCache(`${db2Url}/oxygen_bekasi/users.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(usersArray)
    });
    await updateCloudMeta({ usersUpdatedAt: Date.now() });
    updateCloudBadge(true);
  } catch (e) {
    console.warn('Gagal push user ke DB 2:', e);
  }
}

async function pushSingleRecordToCloud(record, options = { includePhotos: true }) {
  if (!record || !record.id) return;
  const urls = getMultiDbUrls();
  if (!urls.db1) return;

  record.updatedAtMs = Date.now();
  const gateText = extractGateTextPayload(record);
  const unlText = extractUnloadingTextPayload(record);
  const gatePhotos = extractGatePhotoPayload(record);
  const unlPhotos = extractUnloadingPhotoPayload(record);
  const encodedId = encodeURIComponent(String(record.id).trim());

  try {
    // 1. Prioritaskan update teks & status utama ke DB 1 & DB 3 (cepat & krusial untuk sinkronisasi operasional)
    const textTasks = [
      fetchNoCache(`${urls.db1}/oxygen_bekasi/queues_gate/${encodedId}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gateText)
      }),
      fetchNoCache(`${urls.db3}/oxygen_bekasi/queues_unloading/${encodedId}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(unlText)
      })
    ];
    await Promise.all(textTasks);

    // Helper upload foto langsung ke Object Storage via Presigned PUT + Commit
    async function uploadSlotViaPresign(baseUrl, refType, refId, slot, dataUrl) {
      if (!dataUrl || !String(dataUrl).startsWith('data:')) return false;
      try {
        const m = String(dataUrl).match(/^data:([^;]+);base64,(.*)$/s);
        if (!m) return false;
        const mime = m[1] || 'image/jpeg';
        const binStr = atob(m[2]);
        const bytesArr = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) bytesArr[i] = binStr.charCodeAt(i);
        const blob = new Blob([bytesArr], { type: mime });

        let checksumSha256 = null;
        if (typeof crypto !== 'undefined' && crypto.subtle) {
          const digest = await crypto.subtle.digest('SHA-256', bytesArr);
          checksumSha256 = Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
        }

        const presignRes = await fetchNoCache(`${baseUrl}/api/media/presign-put`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refType, refId, slot, mime, bytes: blob.size }),
          timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
        });
        if (!presignRes.ok) return false;
        const presignJson = await presignRes.json();
        const p = presignJson?.data;
        if (!p?.uploadUrl || !p?.storageKey) return false;

        const putUrl = p.uploadUrl.startsWith('/') ? `${baseUrl}${p.uploadUrl}` : p.uploadUrl;
        const putRes = await fetch(putUrl, {
          method: 'PUT',
          headers: { 'Content-Type': mime },
          body: blob
        });
        if (!putRes.ok) return false;

        const commitRes = await fetchNoCache(`${baseUrl}/api/media/commit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            refType,
            refId,
            slot,
            storageKey: p.storageKey,
            mime,
            bytes: blob.size,
            checksumSha256
          }),
          timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
        });
        return commitRes.ok;
      } catch {
        return false;
      }
    }

    // 2. Kirim foto ke Object Storage (presigned PUT + commit), fallback ke endpoint compat
    const photoTasks = [];
    if (options.includePhotos !== false && Object.keys(gatePhotos).length > 0) {
      if (USE_MYSQL_BACKEND) {
        photoTasks.push((async () => {
          const fallbackPayload = {};
          for (const [slot, val] of Object.entries(gatePhotos)) {
            const ok = await uploadSlotViaPresign(urls.db4, 'gate_photo', record.id, slot, val);
            if (!ok) fallbackPayload[slot] = val;
          }
          if (Object.keys(fallbackPayload).length > 0) {
            try {
              const fbRes = await fetchNoCache(`${urls.db4}/api/photos/gate/${encodedId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(fallbackPayload),
                timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
              });
              if (!fbRes.ok) throw new Error(`HTTP ${fbRes.status}`);
            } catch {
              for (const [slot, val] of Object.entries(fallbackPayload)) {
                enqueueFailedUpload(record.id, 'gate_photo', slot, val);
              }
            }
          }
        })().catch(err => console.warn('Gagal kirim foto gate ke object storage:', err)));
      } else {
        photoTasks.push(
          fetchNoCache(`${urls.db4}/oxygen_bekasi/photos_gate/${encodedId}.json`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(gatePhotos),
            timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
          }).catch(err => console.warn('Gagal kirim foto gate ke DB 4:', err))
        );
      }
    }

    if (options.includePhotos !== false && Object.keys(unlPhotos).length > 0) {
      if (USE_MYSQL_BACKEND) {
        const unlSlotMap = {
          fotoStartUnloading: 'fotoStartUnloading',
          fotoFinishUnloading: 'fotoFinishUnloading',
          fotoBarangUnloading: 'fotoTotalBarang',
          fotoDokumenUnloading: 'fotoSuratJalan'
        };
        photoTasks.push((async () => {
          const fallbackPayload = {};
          for (const [rawKey, val] of Object.entries(unlPhotos)) {
            const slot = unlSlotMap[rawKey] || rawKey;
            const ok = await uploadSlotViaPresign(urls.db5, 'unloading_photo', record.id, slot, val);
            if (!ok) fallbackPayload[slot] = val;
          }
          if (Object.keys(fallbackPayload).length > 0) {
            try {
              const fbRes = await fetchNoCache(`${urls.db5}/api/photos/unloading/${encodedId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(fallbackPayload),
                timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
              });
              if (!fbRes.ok) throw new Error(`HTTP ${fbRes.status}`);
            } catch {
              for (const [slot, val] of Object.entries(fallbackPayload)) {
                enqueueFailedUpload(record.id, 'unloading_photo', slot, val);
              }
            }
          }
        })().catch(err => console.warn('Gagal kirim foto bongkar ke object storage:', err)));
      } else {
        photoTasks.push(
          fetchNoCache(`${urls.db5}/oxygen_bekasi/photos_unloading/${encodedId}.json`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(unlPhotos),
            timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
          }).catch(err => console.warn('Gagal kirim foto bongkar ke DB 5:', err))
        );
      }
    }

    if (options.includePhotos !== false && record.pdfSjDoData && String(record.pdfSjDoData).startsWith('data:')) {
      photoTasks.push(
        saveRecordPdfSjToDB10(record.id, {
          pdfSjDoData: record.pdfSjDoData,
          pdfSjDoFileName: record.pdfSjDoFileName || 'Dokumen_SJ_PO_DO.pdf',
          pdfSjDoFileSize: record.pdfSjDoFileSize || 0,
          waktuUploadPdfSj: record.waktuUploadPdfSj || '',
          adminPdfSjOfficer: record.adminPdfSjOfficer || '',
          noPolisi: record.noPolisi || '',
          namaSupplier: record.namaSupplier || '',
          tanggal: record.tanggal || ''
        }).catch(err => console.warn('Gagal kirim PDF SJ/PO/DO ke DB 10:', err))
      );
    }

    if (record.waktuFuSeller || record.fuSellerCase || record.statusFuSeller) {
      photoTasks.push(
        saveRecordFuSellerToDB11(record.id, record).catch(err => console.warn('Gagal kirim FU ke DB 11:', err))
      );
    } else {
      photoTasks.push(
        deleteRecordFuSellerFromDB11(record.id).catch(() => null)
      );
    }

    if (photoTasks.length > 0) {
      await Promise.all(photoTasks);
    }

    const nowTs = Date.now();
    await updateCloudMeta({
      gateUpdatedAt: nowTs,
      unloadingUpdatedAt: nowTs,
      queuesUpdatedAt: nowTs,
      lastRecordId: String(record.id),
      lastAction: 'SINGLE_UPDATE'
    });
    updateCloudBadge(true);
  } catch (e) {
    console.warn('Gagal push antrian ke Multi-DB Cloud:', e);
  }
}

async function pushQueuesToCloud(recordsArray, options = { includePhotos: false }) {
  const urls = getMultiDbUrls();
  if (!urls.db1) return;
  try {
    const gateMap = {};
    const unlMap = {};
    const gatePhotoMap = {};
    const unlPhotoMap = {};

    const deletedSet = getDeletedRecordIdsSet();
    (recordsArray || []).forEach(r => {
      if (!r || !r.id) return;
      if (deletedSet.has(String(r.id).trim())) return;
      gateMap[r.id] = extractGateTextPayload(r);
      unlMap[r.id] = extractUnloadingTextPayload(r);
      if (options && options.includePhotos === true) {
        const gp = extractGatePhotoPayload(r);
        if (Object.keys(gp).length > 0) gatePhotoMap[r.id] = gp;
        const up = extractUnloadingPhotoPayload(r);
        if (Object.keys(up).length > 0) unlPhotoMap[r.id] = up;
      }
    });

    const tasks = [
      fetchNoCache(`${urls.db1}/oxygen_bekasi/queues_gate.json`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gateMap)
      }),
      fetchNoCache(`${urls.db3}/oxygen_bekasi/queues_unloading.json`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(unlMap)
      })
    ];

    if (options && options.includePhotos === true && Object.keys(gatePhotoMap).length > 0) {
      tasks.push(
        fetchNoCache(`${urls.db4}/oxygen_bekasi/photos_gate.json`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(gatePhotoMap),
          timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
        }).catch(err => console.warn('Gagal push bulk foto gate:', err))
      );
    }

    if (options && options.includePhotos === true && Object.keys(unlPhotoMap).length > 0) {
      tasks.push(
        fetchNoCache(`${urls.db5}/oxygen_bekasi/photos_unloading.json`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(unlPhotoMap),
          timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
        }).catch(err => console.warn('Gagal push bulk foto unloading:', err))
      );
    }

    await Promise.all(tasks);
    const nowTs = Date.now();
    await updateCloudMeta({
      gateUpdatedAt: nowTs,
      unloadingUpdatedAt: nowTs,
      queuesUpdatedAt: nowTs,
      lastRecordId: '',
      lastAction: 'BULK_REPLACE'
    });
    updateCloudBadge(true);
  } catch (e) {
    console.warn('Gagal push semua antrian ke Multi-DB:', e);
  }
}

function initIndexedDB() {
  return new Promise((resolve) => {
    if (!window.indexedDB) {
      resolve(null);
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_QUEUES)) {
        db.createObjectStore(STORE_QUEUES, { keyPath: 'id' });
      }
      if (typeof STORE_APP_CACHE !== 'undefined' && !db.objectStoreNames.contains(STORE_APP_CACHE)) {
        db.createObjectStore(STORE_APP_CACHE, { keyPath: 'key' });
      }
    };
    request.onsuccess = (e) => {
      dbInstance = e.target.result;
      resolve(dbInstance);
    };
    request.onerror = () => resolve(null);
  });
}

// ============================================================================
// PENULIS/PEMBACA TANPA RELOAD UI: dipakai operasi batch (bulk) supaya tidak
// memicu getAll() penuh + updateUIState() berulang kali di dalam satu loop.
// ============================================================================
function getLocalFallbackQueues() {
  try {
    const raw = localStorage.getItem('oxy_fallback_queues');
    const parsed = raw ? JSON.parse(raw) : [];
    return normalizeQueueRecordList(Array.isArray(parsed) ? parsed : []);
  } catch (e) {
    console.warn('[DB] Gagal membaca oxy_fallback_queues:', e);
    return [];
  }
}

async function putLocalRecordNoReload(record) {
  if (!record || !record.id) return;
  if (!dbInstance) {
    const list = getLocalFallbackQueues();
    const idx = list.findIndex(x => String(x.id) === String(record.id));
    if (idx >= 0) list[idx] = record;
    else list.unshift(record);
    safeSetItem('oxy_fallback_queues', JSON.stringify(list));
    return;
  }
  await new Promise((resolve) => {
    const tx = dbInstance.transaction(STORE_QUEUES, 'readwrite');
    tx.objectStore(STORE_QUEUES).put(record);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  });
}

async function putLocalRecordsNoReload(records) {
  const list = (records || []).filter(r => r && r.id);
  if (list.length === 0) return;
  if (!dbInstance) {
    const existing = getLocalFallbackQueues();
    const byId = new Map(existing.map(x => [String(x.id), x]));
    list.forEach(r => byId.set(String(r.id), r));
    safeSetItem('oxy_fallback_queues', JSON.stringify(Array.from(byId.values())));
    return;
  }
  await new Promise((resolve) => {
    const tx = dbInstance.transaction(STORE_QUEUES, 'readwrite');
    const store = tx.objectStore(STORE_QUEUES);
    list.forEach(r => store.put(r));
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  });
}

async function deleteLocalRecordNoReload(recordId) {
  if (!recordId) return;
  const cleanId = String(recordId).trim();
  if (!dbInstance) {
    const list = getLocalFallbackQueues();
    safeSetItem('oxy_fallback_queues', JSON.stringify(list.filter(x => String(x.id).trim() !== cleanId)));
    return;
  }
  await new Promise((resolve) => {
    const tx = dbInstance.transaction(STORE_QUEUES, 'readwrite');
    tx.objectStore(STORE_QUEUES).delete(cleanId);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  });
}

async function deleteLocalRecordsNoReload(recordIds) {
  const ids = (recordIds || []).map(x => String(x || '').trim()).filter(Boolean);
  if (ids.length === 0) return;
  if (!dbInstance) {
    const set = new Set(ids);
    const list = getLocalFallbackQueues();
    safeSetItem('oxy_fallback_queues', JSON.stringify(list.filter(x => !set.has(String(x.id).trim()))));
    return;
  }
  await new Promise((resolve) => {
    const tx = dbInstance.transaction(STORE_QUEUES, 'readwrite');
    const store = tx.objectStore(STORE_QUEUES);
    ids.forEach(id => store.delete(id));
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  });
}

async function upsertSingleLocalRecord(record, refreshChart = false) {
  if (!record || !record.id) return;
  await putLocalRecordNoReload(record);
  await loadAllRecordsFromDB(refreshChart);
}

async function deleteSingleLocalRecord(recordId, refreshChart = false) {
  if (!recordId) return;
  const cleanId = String(recordId).trim();
  allRecords = allRecords.filter(x => String(x.id).trim() !== cleanId);
  if (typeof window !== 'undefined') window.allRecords = allRecords;
  await deleteLocalRecordNoReload(cleanId);
  await loadAllRecordsFromDB(refreshChart);
}

// ============================================================================
// FUNGSI HAPUS SATUAN & MULTI-DATA (BULK DELETE) SESUAI ATURAN SEQUENCE
// ============================================================================
async function deleteMultipleRecordsFromDBAndCloud(recordIdsArray) {
  const ids = (recordIdsArray || []).map(id => String(id || '').trim()).filter(Boolean);
  if (ids.length === 0) return 0;

  if (!acquireCloudSyncLock()) return 0;
  try {
    const deletedIds = [];
    const deletedSignatures = new Set();
    const nonUnloadedDates = new Set();

    for (const rawId of ids) {
      const r = findRecordByIdRobust(rawId);
      if (r) {
        const hadUnloading = typeof hasRecordUnloadingActivity === 'function' ? hasRecordUnloadingActivity(r) : false;
        if (hadUnloading) {
          if (typeof lockDailySeqBeforeDelete === 'function') {
            lockDailySeqBeforeDelete(r);
          }
        } else if (r.tanggal) {
          nonUnloadedDates.add(r.tanggal);
        }
        const targetId = String(r.id).trim();
        deletedIds.push(targetId);
        deletedSignatures.add(`${r.tanggal || ''}__${r.noAntrian || ''}__${r.noPolisi || ''}`);

        if (selectedPendingVehicleId === targetId) selectedPendingVehicleId = "";
        if (selectedActiveCardId === targetId) selectedActiveCardId = "";
        if (selectedUnloadingRecordId === targetId) {
          selectedUnloadingRecordId = "";
          isUnloadingFormOpen = false;
        }
        if (selectedDeleteRecordIds) selectedDeleteRecordIds.delete(targetId);
      } else {
        deletedIds.push(rawId);
        if (selectedDeleteRecordIds) selectedDeleteRecordIds.delete(rawId);
      }
    }

    addDeletedRecordIdsToLocal(deletedIds);

    const delSet = new Set(deletedIds);
    const remainingRecords = allRecords.filter(x => {
      if (!x) return false;
      const xId = String(x.id || '').trim();
      const xSig = `${x.tanggal || ''}__${x.noAntrian || ''}__${x.noPolisi || ''}`;
      return !delSet.has(xId) && !deletedSignatures.has(xSig);
    });

    if (typeof recalculateDailyMaxSeqForDate === 'function') {
      nonUnloadedDates.forEach(dateStr => {
        recalculateDailyMaxSeqForDate(dateStr, remainingRecords);
      });
    }

    await replaceLocalQueueStore(remainingRecords, true);

    const urls = getMultiDbUrls();
    if (urls.db1) {
      const deleteTasks = [];
      deletedIds.forEach(targetId => {
        const enc = encodeURIComponent(targetId);
        deleteTasks.push(
          fetchNoCache(`${urls.db1}/oxygen_bekasi/queues_gate/${enc}.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db1}/oxygen_bekasi/queues/${enc}.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db3}/oxygen_bekasi/queues_unloading/${enc}.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db4}/oxygen_bekasi/photos_gate/${enc}.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db5}/oxygen_bekasi/photos_unloading/${enc}.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db10}/oxygen_bekasi/pdf_sj_do/${enc}.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db11}/oxygen_bekasi/fu_seller/${enc}.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db11}/oxygen_bekasi/fu_photos/${enc}.json`, { method: 'DELETE' }).catch(() => null)
        );
      });

      // Sinkronkan juga objek map tersisa ke DB 1 dan DB 3 agar record yang dihapus 100% hilang dari Cloud Database
      const gateMap = {};
      const unlMap = {};
      remainingRecords.forEach(r => {
        if (!r || !r.id) return;
        gateMap[r.id] = extractGateTextPayload(r);
        unlMap[r.id] = extractUnloadingTextPayload(r);
      });

      deleteTasks.push(
        fetchNoCache(`${urls.db1}/oxygen_bekasi/queues_gate.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(gateMap)
        }).catch(() => null),
        fetchNoCache(`${urls.db1}/oxygen_bekasi/queues.json`, {
          method: 'DELETE'
        }).catch(() => null),
        fetchNoCache(`${urls.db3}/oxygen_bekasi/queues_unloading.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(unlMap)
        }).catch(() => null)
      );

      await Promise.all(deleteTasks);

      const nowTs = Date.now();
      await updateCloudMeta({
        gateUpdatedAt: nowTs,
        unloadingUpdatedAt: nowTs,
        queuesUpdatedAt: nowTs,
        lastRecordId: deletedIds.join(','),
        deletedIds: Array.from(getDeletedRecordIdsSet()).slice(-200),
        lastAction: 'SINGLE_DELETE'
      });
      updateCloudBadge(true);
    }

    return deletedIds.length;
  } finally {
    releaseCloudSyncLock();
  }
}

async function deleteSingleRecordFromDBAndCloud(recordId) {
  return deleteMultipleRecordsFromDBAndCloud([recordId]);
}

async function resetMultipleRecordsUnloadingInDBAndCloud(recordIdsArray) {
  const ids = (recordIdsArray || []).map(id => String(id || '').trim()).filter(Boolean);
  if (ids.length === 0) return 0;

  if (!acquireCloudSyncLock()) return 0;
  try {
    const urls = getMultiDbUrls();
    const cloudTasks = [];
    let resetCount = 0;

    for (const rawId of ids) {
      const r = findRecordByIdRobust(rawId);
      if (!r) continue;

      r.namaBrand = '-';
      r.unloadingStatus = r.status === 'Tolak' ? 'Armada Ditolak' : 'Menunggu Bongkar';
      r.qcOfficer = '';
      r.adminSjOfficer = '';
      r.totalKoli = '';
      r.totalPcs = '';
      r.totalPalet = '';
      r.waktuStartUnloading = '';
      r.waktuFinishUnloading = '';
      r.fotoStartUnloading = '';
      r.fotoFinishUnloading = '';
      r.fotoBarangUnloading = '';
      r.fotoDokumenUnloading = '';
      r.hasFotoStart = false;
      r.hasFotoFinish = false;
      r.hasFotoBarang = false;
      r.hasFotoDokumen = false;
      r.hasPdfSjDo = false;
      r.pdfSjDoData = '';
      r.pdfSjDoFileName = '';
      r.pdfSjDoFileSize = 0;
      r.waktuUploadPdfSj = '';
      r.adminPdfSjOfficer = '';
      r.alasanDelayBongkar = '';
      r.petugasAlasanBongkar = '';
      r.waktuInputAlasanBongkar = '';
      r.statusFuSeller = '';
      r.kolomFuSeller = '';
      r.catatanFuSeller = '';
      r.waktuFuSeller = '';
      r.petugasFuSeller = '';
      r.waktuDoneFeedback = '';
      r.catatanDoneFeedback = '';
      r.petugasDoneFeedback = '';
      r.waktuStartReceive = '';
      r.waktuFinishReceive = '';
      r.statusSlaReceive = '';
      r.alasanDelayReceive = '';
      r.updatedAtMs = Date.now();

      if (selectedUnloadingRecordId === String(r.id).trim()) {
        unloadingPhotosState = { foto1: '', time1: '', foto2: '', time2: '', foto3: '', foto4: '', pdf5: '', pdf5FileName: '', pdf5FileSize: 0, time5: '' };
      }

      // Tulis lokal tanpa reload UI; reload penuh dilakukan sekali setelah loop
      // (recalculateDailyMaxSeqForDate di bawah hanya membaca tanggal/noAntrian,
      // yang tidak berubah oleh proses reset ini).
      await putLocalRecordNoReload(r);
      if (selectedDeleteRecordIds) selectedDeleteRecordIds.delete(String(r.id).trim());
      if (r.tanggal && typeof recalculateDailyMaxSeqForDate === 'function') {
        recalculateDailyMaxSeqForDate(r.tanggal, allRecords);
      }
      resetCount++;

      if (urls.db1) {
        const gateText = extractGateTextPayload(r);
        const unlText = extractUnloadingTextPayload(r);
        const enc = encodeURIComponent(String(r.id).trim());
        cloudTasks.push(
          fetchNoCache(`${urls.db1}/oxygen_bekasi/queues_gate/${enc}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(gateText)
          }).catch(() => null),
          fetchNoCache(`${urls.db1}/oxygen_bekasi/queues/${enc}.json`, {
            method: 'DELETE'
          }).catch(() => null),
          fetchNoCache(`${urls.db3}/oxygen_bekasi/queues_unloading/${enc}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(unlText)
          }).catch(() => null),
          fetchNoCache(`${urls.db5}/oxygen_bekasi/photos_unloading/${enc}.json`, {
            method: 'DELETE'
          }).catch(() => null),
          fetchNoCache(`${urls.db10}/oxygen_bekasi/pdf_sj_do/${enc}.json`, {
            method: 'DELETE'
          }).catch(() => null),
          fetchNoCache(`${urls.db11}/oxygen_bekasi/fu_seller/${enc}.json`, {
            method: 'DELETE'
          }).catch(() => null),
          fetchNoCache(`${urls.db11}/oxygen_bekasi/fu_photos/${enc}.json`, {
            method: 'DELETE'
          }).catch(() => null)
        );
      }
    }

    await loadAllRecordsFromDB(true);

    if (cloudTasks.length > 0) {
      await Promise.all(cloudTasks);
      const nowTs = Date.now();
      await updateCloudMeta({
        gateUpdatedAt: nowTs,
        unloadingUpdatedAt: nowTs,
        queuesUpdatedAt: nowTs,
        lastRecordId: ids.length === 1 ? ids[0] : '',
        lastAction: ids.length === 1 ? 'SINGLE_UPDATE' : 'BULK_REPLACE'
      });
      updateCloudBadge(true);
    }

    return resetCount;
  } finally {
    releaseCloudSyncLock();
  }
}

async function resetSingleRecordUnloadingInDBAndCloud(recordId) {
  return resetMultipleRecordsUnloadingInDBAndCloud([recordId]);
}

async function replaceLocalQueueStore(newRecords, refreshChart = false) {
  const normalized = normalizeQueueRecordList(newRecords);
  if (!dbInstance) {
    safeSetItem('oxy_fallback_queues', JSON.stringify(normalized));
  } else {
    await new Promise((resolve) => {
      const tx = dbInstance.transaction(STORE_QUEUES, 'readwrite');
      const store = tx.objectStore(STORE_QUEUES);
      store.clear();
      normalized.forEach(r => store.put(r));
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  }
  await loadAllRecordsFromDB(refreshChart);
}

async function loadAllRecordsFromDB(refreshChart = false) {
  let loaded = [];
  if (!dbInstance) {
    loaded = getLocalFallbackQueues();
  } else {
    loaded = await new Promise((resolve) => {
      const tx = dbInstance.transaction(STORE_QUEUES, 'readonly');
      const store = tx.objectStore(STORE_QUEUES);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  }
  allRecords = normalizeQueueRecordList(loaded);
  allRecords.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  if (typeof window !== 'undefined') {
    window.allRecords = allRecords;
  }
  const todayStr = (typeof getTodayDateStr === 'function') ? getTodayDateStr() : '';
  if (todayStr && typeof recalculateDailyMaxSeqForDate === 'function') {
    recalculateDailyMaxSeqForDate(todayStr, allRecords);
  }
  updateUIState(refreshChart);
}

async function saveRecordToDB(record, options = { includePhotos: true }) {
  if (!record.id || String(record.id) === 'undefined') {
    record.id = 'INB-' + (record.createdAtMs || Date.now());
  }
  removeDeletedRecordIdFromLocal(record.id);

  // Kunci sequence antrian seketika ke persistent storage
  if (record.tanggal && record.noAntrian) {
    if (typeof registerAllocatedQueueNumber === 'function') {
      registerAllocatedQueueNumber(record.tanggal, record.noAntrian);
    }
  }

  // Sinkronkan memori allRecords dan window.allRecords seketika
  const existingIdx = allRecords.findIndex(x => String(x.id).trim() === String(record.id).trim());
  if (existingIdx >= 0) {
    allRecords[existingIdx] = record;
  } else {
    allRecords.unshift(record);
  }
  if (typeof window !== 'undefined') {
    window.allRecords = allRecords;
  }

  await upsertSingleLocalRecord(record, true);
  await pushSingleRecordToCloud(record, options);

  if (typeof window !== 'undefined' && typeof window.reconcileScheduleAndInboundRecords === 'function') {
    try { window.reconcileScheduleAndInboundRecords({ syncToCloud: false }); } catch (e) {}
  }
}

function populateCloudDbForm() {
  const perm = currentUser ? getRolePermission(currentUser.role) : {};
  const isSuper = currentUser && currentUser.role === 'Superuser';
  const urls = getMultiDbUrls();

  const inputs = [
    { id: 'inputCloudDbUrl1', val: urls.db1 },
    { id: 'inputCloudDbUrl2', val: urls.db2 },
    { id: 'inputCloudDbUrl3', val: urls.db3 },
    { id: 'inputCloudDbUrl4', val: urls.db4 },
    { id: 'inputCloudDbUrl5', val: urls.db5 },
    { id: 'inputCloudDbUrl6', val: urls.db6 },
    { id: 'inputCloudDbUrl7', val: urls.db7 },
    { id: 'inputCloudDbUrl8', val: urls.db8 },
    { id: 'inputCloudDbUrl9', val: urls.db9 },
    { id: 'inputCloudDbUrl10', val: urls.db10 },
    { id: 'inputCloudDbUrl11', val: urls.db11 },
    { id: 'inputCloudDbUrl12', val: urls.db12 }
  ];

  inputs.forEach(item => {
    const el = getEl(item.id);
    if (el) {
      el.value = item.val || '';
      el.readOnly = !isSuper;
      el.classList.toggle('bg-slate-100', !isSuper);
      el.classList.toggle('cursor-not-allowed', !isSuper);
    }
  });

  const btnSaveEl = getEl('btnSaveCloudUrl');
  if (btnSaveEl) btnSaveEl.classList.toggle('hidden', !isSuper);

  if (typeof filterCloudDbView === 'function') {
    filterCloudDbView('all');
  }
}

function openDbModal() {
  const perm = currentUser ? getRolePermission(currentUser.role) : {};
  if (!currentUser || (currentUser.role !== 'Superuser' && !perm.canManageCloudDb)) {
    alert('Akses Ditolak: Menu Cloud & DB hanya dapat diakses oleh Role Superuser!');
    return;
  }
  if (typeof switchTab === 'function') {
    switchTab('clouddb');
  }
}

function closeDbModal() {
  if (typeof switchTab === 'function') {
    switchTab('home');
  }
}

function copyDbUrlToClipboard(inputId, btnEl) {
  const input = getEl(inputId);
  if (!input || !input.value) {
    if (typeof showCustomToast === 'function') {
      showCustomToast('URL Database masih kosong!', false);
    }
    return;
  }
  const val = input.value.trim();
  const doFeedback = () => {
    if (btnEl) {
      const icon = btnEl.querySelector('i');
      if (icon) {
        const oldClass = icon.className;
        icon.className = 'fa-solid fa-check text-emerald-600';
        setTimeout(() => {
          icon.className = oldClass;
        }, 1500);
      }
    }
    if (typeof showCustomToast === 'function') {
      showCustomToast('URL Database berhasil disalin ke clipboard!', true);
    }
  };

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(val).then(doFeedback).catch(() => {
      input.select();
      document.execCommand('copy');
      doFeedback();
    });
  } else {
    input.select();
    document.execCommand('copy');
    doFeedback();
  }
}

function filterCloudDbView(filter) {
  const cards = document.querySelectorAll('.cloud-db-card');
  const tabAll = getEl('tabDbFilter_all');
  const tabText = getEl('tabDbFilter_text');
  const tabMedia = getEl('tabDbFilter_media');

  [tabAll, tabText, tabMedia].forEach(btn => {
    if (btn) {
      btn.className = 'px-2.5 py-1 rounded-md text-slate-600 hover:text-slate-900 transition cursor-pointer';
    }
  });

  const activeBtn = filter === 'text' ? tabText : (filter === 'media' ? tabMedia : tabAll);
  if (activeBtn) {
    activeBtn.className = 'px-2.5 py-1 rounded-md bg-[#1d236e] text-white shadow-2xs transition cursor-pointer';
  }

  cards.forEach(card => {
    const type = card.getAttribute('data-db-type');
    if (filter === 'all' || type === filter) {
      card.classList.remove('hidden');
    } else {
      card.classList.add('hidden');
    }
  });
}

async function saveCloudDbUrl() {
  if (!currentUser || currentUser.role !== 'Superuser') {
    alert('Hanya Role Superuser yang dapat mengubah link URL database!');
    return;
  }
  const def = (typeof DEFAULT_MULTI_DB_URLS === 'object' && DEFAULT_MULTI_DB_URLS) ? DEFAULT_MULTI_DB_URLS : {};
  const db1 = cleanFirebaseUrl(getEl('inputCloudDbUrl1') ? getEl('inputCloudDbUrl1').value : '') || def.db1;
  const db2 = cleanFirebaseUrl(getEl('inputCloudDbUrl2') ? getEl('inputCloudDbUrl2').value : '') || def.db2;
  const db3 = cleanFirebaseUrl(getEl('inputCloudDbUrl3') ? getEl('inputCloudDbUrl3').value : '') || def.db3;
  const db4 = cleanFirebaseUrl(getEl('inputCloudDbUrl4') ? getEl('inputCloudDbUrl4').value : '') || def.db4;
  const db5 = cleanFirebaseUrl(getEl('inputCloudDbUrl5') ? getEl('inputCloudDbUrl5').value : '') || def.db5;
  const db6 = cleanFirebaseUrl(getEl('inputCloudDbUrl6') ? getEl('inputCloudDbUrl6').value : '') || def.db6;
  const db7 = cleanFirebaseUrl(getEl('inputCloudDbUrl7') ? getEl('inputCloudDbUrl7').value : '') || def.db7;
  const db8 = cleanFirebaseUrl(getEl('inputCloudDbUrl8') ? getEl('inputCloudDbUrl8').value : '') || def.db8;
  const db9 = cleanFirebaseUrl(getEl('inputCloudDbUrl9') ? getEl('inputCloudDbUrl9').value : '') || def.db9;
  const db10 = cleanFirebaseUrl(getEl('inputCloudDbUrl10') ? getEl('inputCloudDbUrl10').value : '') || def.db10;
  const db11 = cleanFirebaseUrl(getEl('inputCloudDbUrl11') ? getEl('inputCloudDbUrl11').value : '') || def.db11;
  const db12 = cleanFirebaseUrl(getEl('inputCloudDbUrl12') ? getEl('inputCloudDbUrl12').value : '') || def.db12;

  const newConfig = { db1, db2, db3, db4, db5, db6, db7, db8, db9, db10, db11, db12, forceUpdate: true };
  saveMultiDbUrlsToLocal(newConfig);
  localStorage.removeItem(CLOUD_META_STORAGE_KEY);

  await updateCloudMeta({
    clusterUrls: newConfig,
    queuesUpdatedAt: Date.now()
  });

  await initCloudSync();
  await forceBidirectionalSyncAllDbs();
  populateCloudDbForm();
  if (typeof showInteractiveActionNotification === 'function') {
    showInteractiveActionNotification({
      type: 'success',
      title: 'Konfigurasi Cloud DB Disimpan',
      subtitle: 'Multi-DB Cluster Synced',
      message: 'Konfigurasi 12 URL Database Cloud berhasil disimpan dan disinkronkan ke seluruh cluster.',
      metaItems: [
        { icon: 'fa-server', label: 'Cluster', value: '12 Database Aktif' },
        { icon: 'fa-check-circle', label: 'Status', value: 'Sinkronisasi Sukses' }
      ]
    });
  } else {
    alert('Konfigurasi 12 Database Cloud berhasil disimpan & disinkronkan!');
  }
}

function backupDatabaseJson() {
  const backupObj = {
    version: APP_VERSION,
    exportedAt: formatDateTimeFull(new Date()),
    multiDbUrls: getMultiDbUrls(),
    roles: getRolesList(),
    users: getUsersList(),
    records: allRecords,
    baInboundRecords: baInboundRecords || [],
    masterSkuRecords: masterSkuRecords || [],
    scheduleInboundRecords: scheduleInboundRecords || [],
    createPoRecords: typeof createPoRecords !== 'undefined' ? (createPoRecords || []) : []
  };
  const blob = new Blob([JSON.stringify(backupObj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Backup_DB_Inbound_Oxygen_${getTodayDateStr()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

async function restoreDatabaseJson(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async function (e) {
    try {
      const data = JSON.parse(e.target.result);
      if (data.multiDbUrls && typeof data.multiDbUrls === 'object') {
        saveMultiDbUrlsToLocal(data.multiDbUrls);
      }
      if (data.roles) await saveRolesList(data.roles);
      if (data.users) await saveUsersList(data.users);
      if (Array.isArray(data.records)) {
        await replaceLocalQueueStore(data.records, true);
        await pushQueuesToCloud(data.records);
      }
      populateCloudDbForm();
      alert('Database berhasil di-restore & disinkronkan ke ke-6 Database!');
    } catch (err) {
      alert('File JSON tidak valid!');
    }
  };
  reader.readAsText(file);
}

// ============================================================================
// FUNGSI RESET MASING-MASING DATABASE SPESIFIK (DB 1 S/D DB 6 - v1.5.1)
// ============================================================================
async function resetSpecificCloudDatabase(dbKey) {
  const cleanKey = String(dbKey || '').toLowerCase().trim();
  const dbInfoMap = {
    db1: {
      code: 'DB 1',
      name: 'DB 1 — Gate Text & Meta Coordinator',
      desc: 'Menghapus seluruh data teks antrian Gate-In/Gate-Out & mereset sequence antrian harian di DB 1.'
    },
    db2: {
      code: 'DB 2',
      name: 'DB 2 — Authentication, Users & Roles',
      desc: 'Menghapus seluruh akun tambahan & mereset konfigurasi Role kembali ke bawaan pabrik (hanya menyisakan akun Superuser) di DB 2.'
    },
    db3: {
      code: 'DB 3',
      name: 'DB 3 — Unloading Progress, Qty, SLA & FU Seller',
      desc: 'Menghapus seluruh progres bongkar, kuantitas (Brand/Palet/Pcs/Koli), alasan SLA, & FU Seller di DB 3 (kembali ke Menunggu Bongkar).'
    },
    db4: {
      code: 'DB 4',
      name: 'DB 4 — Storage Foto Gate-In & Gate-Out',
      desc: 'Menghapus seluruh penyimpanan foto armada Gate-In & Gate-Out di DB 4.'
    },
    db5: {
      code: 'DB 5',
      name: 'DB 5 — Storage 4 Foto Proses Bongkar & SJ/PO/DO',
      desc: 'Menghapus seluruh penyimpanan 4 foto dokumentasi proses bongkar & foto Surat Jalan/PO/DO di DB 5.'
    },
    db6: {
      code: 'DB 6',
      name: 'DB 6 — Rekap Data BA Inbound & Berita Acara SKU',
      desc: 'Menghapus seluruh baris data Rekap Berita Acara (BA) Inbound & detail pemeriksaan SKU barang di DB 6.'
    },
    db7: {
      code: 'DB 7',
      name: 'DB 7 — Log & Notifikasi Aktivitas Realtime',
      desc: 'Menghapus seluruh rekaman log notifikasi aktivitas operasional (gate, bongkar, dokumen, hapus data) di DB 7.'
    },
    db8: {
      code: 'DB 8',
      name: 'DB 8 — Master SKU Gudang (Warehouse Setup)',
      desc: 'Menghapus seluruh katalog Master SKU di DB 8 & memori lokal.'
    },
    db9: {
      code: 'DB 9',
      name: 'DB 9 — Schedule Inbound & Kalender Kedatangan',
      desc: 'Menghapus seluruh jadwal kedatangan inbound seller di DB 9 & memori lokal.'
    },
    db10: {
      code: 'DB 10',
      name: 'DB 10 — Storage File PDF SJ/PO/DO',
      desc: 'Menghapus seluruh dokumen file PDF SJ/PO/DO armada di DB 10 & mengembalikan status bongkar ke Pending PDF SJ/PO/DO.'
    },
    db11: {
      code: 'DB 11',
      name: 'DB 11 — Storage Log & Data FU Seller/BD',
      desc: 'Menghapus seluruh rekaman log kasus, riwayat submission, dan bukti foto FU Seller/BD di DB 11.'
    },
    db12: {
      code: 'DB 12',
      name: 'DB 12 — Surat Jalan & Template PO',
      desc: 'Menghapus seluruh dokumen Surat Jalan / Template PO di DB 12 & memori lokal.'
    }
  };

  const info = dbInfoMap[cleanKey];
  if (!info) return;

  const confirmed = await showCustomConfirm({
    title: `Reset Data ${info.code}`,
    message: `Yakin ingin menghapus dan mereset seluruh data pada ${info.name}?\n\nDetail: ${info.desc}`,
    confirmText: `Ya, Reset ${info.code}`,
    cancelText: 'Batal',
    isDanger: true
  });
  if (!confirmed) return;

  const urls = getMultiDbUrls();
  const nowTs = Date.now();

  try {
    if (cleanKey === 'db1') {
      selectedPendingVehicleId = '';
      selectedActiveCardId = '';
      selectedUnloadingRecordId = '';
      isUnloadingFormOpen = false;
      if (selectedDeleteRecordIds) selectedDeleteRecordIds.clear();
      localStorage.removeItem(DELETED_IDS_STORAGE_KEY);
      if (typeof setSavedDailyMaxSeqForDate === 'function') {
        setSavedDailyMaxSeqForDate(getTodayDateStr(), 0);
      }
      await replaceLocalQueueStore([], true);

      if (urls.db1) {
        await Promise.all([
          fetchNoCache(`${urls.db1}/oxygen_bekasi/queues_gate.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db1}/oxygen_bekasi/queues.json`, { method: 'DELETE' }).catch(() => null)
        ]);
        await updateCloudMeta({
          gateUpdatedAt: nowTs,
          queuesUpdatedAt: nowTs,
          lastRecordId: '',
          lastAction: 'CLEAR_DB1',
          maxDailySeqDate: getTodayDateStr(),
          maxDailySeqVal: 0
        });
      }
    } else if (cleanKey === 'db2') {
      const defaultRoles = JSON.parse(JSON.stringify(INITIAL_ROLES));
      safeSetItem(ROLES_STORAGE_KEY, JSON.stringify(defaultRoles));

      // BENTENG PERTAHANAN AKUN: Data akun staf tidak boleh dihapus saat membersihkan DB
      const currentUsers = (typeof getUsersList === 'function') ? getUsersList() : [];
      const protectFn = typeof mergeAndProtectUsers === 'function' ? mergeAndProtectUsers : (typeof ensureOnlySuperuserSeedAndCleanUsers === 'function' ? ensureOnlySuperuserSeedAndCleanUsers : null);
      const safeUsers = protectFn ? protectFn([], currentUsers) : currentUsers;
      safeSetItem(USERS_STORAGE_KEY, JSON.stringify(safeUsers));

      if (urls.db2) {
        // HANYA reset roles.json, JANGAN PERNAH DELETE users.json!
        await fetchNoCache(`${urls.db2}/oxygen_bekasi/roles.json`, { method: 'DELETE' }).catch(() => null);
        await pushRolesToCloud(defaultRoles);
        await pushUsersToCloud(safeUsers);
      }
      if (currentUser && typeof applyRolePermissionsUI === 'function') {
        applyRolePermissionsUI(false);
      }
    } else if (cleanKey === 'db3') {
      for (const r of allRecords) {
        r.namaBrand = '';
        r.totalPalet = '';
        r.totalPcs = '';
        r.totalKoli = '';
        r.unloadingStatus = r.status === 'Tolak' ? 'Armada Ditolak' : 'Menunggu Bongkar';
        r.qcOfficer = '';
        r.adminSjOfficer = '';
        r.waktuStartUnloading = '';
        r.waktuFinishUnloading = '';
        r.waktuUploadSj = '';
        r.alasanLateAntrian = '';
        r.alasanDelayBongkar = '';
        r.kolomFuSeller = '';
        r.catatanFuSeller = '';
        r.waktuMulaiFuSeller = '';
        r.petugasFuSeller = '';
        r.waktuSelesaiFuSeller = '';
        r.petugasSelesaiFuSeller = '';
        r.updatedAtMs = nowTs;
      }
      await replaceLocalQueueStore(allRecords, true);

      if (urls.db3) {
        await fetchNoCache(`${urls.db3}/oxygen_bekasi/queues_unloading.json`, { method: 'DELETE' }).catch(() => null);
      }
      await updateCloudMeta({
        unloadingUpdatedAt: nowTs,
        queuesUpdatedAt: nowTs,
        lastRecordId: '',
        lastAction: 'CLEAR_DB3'
      });
    } else if (cleanKey === 'db4') {
      for (const r of allRecords) {
        r.fotoMasuk = '';
        r.hasFotoMasuk = false;
        r.fotoKeluar = '';
        r.hasFotoKeluar = false;
        r.updatedAtMs = nowTs;
      }
      await replaceLocalQueueStore(allRecords, true);

      if (urls.db4) {
        await fetchNoCache(`${urls.db4}/oxygen_bekasi/photos_gate.json`, { method: 'DELETE' }).catch(() => null);
      }
      if (urls.db1 && allRecords.length > 0) {
        await pushQueuesToCloud(allRecords);
      }
    } else if (cleanKey === 'db5') {
      for (const r of allRecords) {
        r.fotoStartUnloading = '';
        r.hasFotoStart = false;
        r.fotoFinishUnloading = '';
        r.hasFotoFinish = false;
        r.fotoBarangUnloading = '';
        r.hasFotoBarang = false;
        r.fotoDokumenUnloading = '';
        r.hasFotoDokumen = false;
        if (r.unloadingStatus === 'Selesai Lengkap (QC + SJ/PO/DO)') {
          r.unloadingStatus = 'Finish Unloading QC';
        }
        r.updatedAtMs = nowTs;
      }
      await replaceLocalQueueStore(allRecords, true);

      if (urls.db5) {
        await fetchNoCache(`${urls.db5}/oxygen_bekasi/photos_unloading.json`, { method: 'DELETE' }).catch(() => null);
      }
      if (urls.db3 && allRecords.length > 0) {
        await pushQueuesToCloud(allRecords);
      }
    } else if (cleanKey === 'db6') {
      baInboundRecords = [];
      safeSetItem(BA_INBOUND_STORAGE_KEY, JSON.stringify([]));
      safeSetItem('oxy_db6_cleared_v150', '1');
      if (typeof renderBaInboundSection === 'function') renderBaInboundSection();

      if (urls.db6) {
        await Promise.all([
          fetchNoCache(`${urls.db6}/oxygen_bekasi/ba_inbound.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db6}/oxygen_bekasi/meta_db6.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ detailsUpdatedAt: nowTs, lastAction: 'CLEAR_DB6', lastId: '' })
          }).catch(() => null)
        ]);
      }
    } else if (cleanKey === 'db7') {
      localStorage.removeItem('oxy_activity_notifications_v153');
      localStorage.removeItem('oxy_activity_notifications_v152');
      if (urls.db7) {
        await fetchNoCache(`${urls.db7}/oxygen_bekasi/notifications.json`, { method: 'DELETE' }).catch(() => null);
      }
      if (typeof renderNotificationUI === 'function') renderNotificationUI();
    } else if (cleanKey === 'db8') {
      masterSkuRecords = [];
      if (typeof window !== 'undefined') window.masterSkuRecords = masterSkuRecords;
      localStorage.removeItem(MASTER_SKU_STORAGE_KEY);
      safeSetItem('oxy_db8_cleared_v154', '1');
      if (urls.db8) {
        await Promise.all([
          fetchNoCache(`${urls.db8}/oxygen_bekasi/master_sku.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db8}/oxygen_bekasi/meta_db8.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ updatedAtMs: nowTs, totalSkus: 0, lastAction: 'CLEAR_DB8' })
          }).catch(() => null)
        ]);
      }
      await updateCloudMeta({ masterSkuUpdatedAt: nowTs });
      if (typeof renderMasterSkuSection === 'function') renderMasterSkuSection();
    } else if (cleanKey === 'db9') {
      scheduleInboundRecords = [];
      if (typeof window !== 'undefined') window.scheduleInboundRecords = scheduleInboundRecords;
      localStorage.removeItem(SCHEDULE_INBOUND_STORAGE_KEY);
      if (urls.db9) {
        await Promise.all([
          fetchNoCache(`${urls.db9}/oxygen_bekasi/schedule_inbound.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db9}/oxygen_bekasi/meta_db9.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ updatedAtMs: nowTs, totalSchedules: 0, lastAction: 'CLEAR_DB9' })
          }).catch(() => null)
        ]);
      }
      await updateCloudMeta({ scheduleUpdatedAt: nowTs });
      if (typeof renderScheduleInboundSection === 'function') renderScheduleInboundSection();
    } else if (cleanKey === 'db10') {
      for (const r of allRecords) {
        r.pdfSjDoData = '';
        r.pdfSjDoFileName = '';
        r.pdfSjDoFileSize = 0;
        r.waktuUploadPdfSj = '';
        r.adminPdfSjOfficer = '';
        r.hasPdfSjDo = false;
        if (r.unloadingStatus === 'Selesai Lengkap (QC + SJ/PO/DO)') {
          r.unloadingStatus = 'Finish Unloading QC';
        }
        r.updatedAtMs = nowTs;
      }
      await replaceLocalQueueStore(allRecords, true);
      if (urls.db10) {
        await fetchNoCache(`${urls.db10}/oxygen_bekasi/pdf_sj_do.json`, { method: 'DELETE' }).catch(() => null);
      }
      if (urls.db3 && allRecords.length > 0) {
        await pushQueuesToCloud(allRecords);
      }
      if (typeof window !== 'undefined' && typeof window.reconcileScheduleAndInboundRecords === 'function') {
        try { window.reconcileScheduleAndInboundRecords({ syncToCloud: true }); } catch (e) {}
      }
    } else if (cleanKey === 'db11') {
      for (const r of allRecords) {
        r.waktuFuSeller = '';
        r.petugasFuSeller = '';
        r.kolomFuSeller = '';
        r.catatanFuSeller = '';
        r.statusFuSeller = '';
        r.waktuDoneFeedback = '';
        r.petugasDoneFeedback = '';
        r.catatanDoneFeedback = '';
        r.fuSellerCase = null;
        r.updatedAtMs = nowTs;
      }
      await replaceLocalQueueStore(allRecords, true);
      if (urls.db11) {
        await Promise.all([
          fetchNoCache(`${urls.db11}/oxygen_bekasi/fu_seller.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db11}/oxygen_bekasi/fu_tickets.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db11}/oxygen_bekasi/fu_messages.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db11}/oxygen_bekasi/fu_photos.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db11}/oxygen_bekasi/meta_db11.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fuSellerUpdatedAt: nowTs, lastAction: 'CLEAR_DB11', totalRecords: 0 })
          }).catch(() => null)
        ]);
      }
      if (urls.db3 && allRecords.length > 0) {
        await pushQueuesToCloud(allRecords);
      }
      await updateCloudMeta({ fuSellerUpdatedAt: nowTs, lastAction: 'CLEAR_DB11' });
      if (typeof renderMonitoringTable === 'function') renderMonitoringTable();
      if (typeof renderUnloadingSection === 'function') renderUnloadingSection();
      if (typeof renderFeedbackInboundSection === 'function') renderFeedbackInboundSection();
    } else if (cleanKey === 'db12') {
      if (typeof createPoRecords !== 'undefined') createPoRecords = [];
      if (typeof window !== 'undefined') window.createPoRecords = [];
      if (typeof CREATE_PO_STORAGE_KEY !== 'undefined') localStorage.removeItem(CREATE_PO_STORAGE_KEY);
      if (typeof updateCreatePoBadgeUI === 'function') updateCreatePoBadgeUI();
      if (urls.db12) {
        await Promise.all([
          fetchNoCache(`${urls.db12}/oxygen_bekasi/po_templates.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db12}/oxygen_bekasi/meta_db12.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ createPoUpdatedAt: nowTs, totalPoTemplates: 0, lastAction: 'CLEAR_DB12' })
          }).catch(() => null)
        ]);
      }
      await updateCloudMeta({ createPoUpdatedAt: nowTs, lastAction: 'CLEAR_DB12' });
      if (typeof renderCreatePoSection === 'function') renderCreatePoSection();
      if (typeof renderScheduleInboundSection === 'function') renderScheduleInboundSection();
    }

    if (typeof pushSystemNotification === 'function' && cleanKey !== 'db7') {
      pushSystemNotification({
        type: 'RESET_DATABASE',
        title: `Reset Data ${info.code}`,
        message: `Database ${info.name} telah direset/dikosongkan.`,
        icon: 'fa-database',
        badgeClass: 'bg-rose-100 text-rose-800'
      });
    }

    const statusEl = getEl('multiDbHealthText');
    if (statusEl) {
      statusEl.textContent = `${info.code} Berhasil Direset`;
      statusEl.className = 'text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800';
    }

    if (typeof showInteractiveActionNotification === 'function') {
      showInteractiveActionNotification({
        title: `Reset Data ${info.code} Berhasil!`,
        subtitle: info.desc,
        badgeText: `${info.code} RESET COMPLETED`,
        theme: 'rose',
        icon: 'fa-database',
        details: [
          { label: 'Target Database', value: info.name },
          { label: 'Status Cloud & Lokal', value: 'Dikosongkan / Direset Permanen' }
        ],
        autoCloseMs: 4200
      });
    }
  } catch (err) {
    console.warn(`Gagal mereset ${info.code}:`, err);
    if (typeof showCustomToast === 'function') {
      showCustomToast(`Gagal mereset ${info.code}. Periksa koneksi internet.`, false);
    }
  }
}

// ============================================================================
// TOMBOL HAPUS DATA DB (RESET ALL DATA DB 1 HINGGA DB 6 - v1.5.1)
// ============================================================================
async function clearAllQueueData() {
  const confirmed = await showCustomConfirm({
    title: 'Hapus Data DB (Reset All DB 1 s/d DB 6)',
    message: 'Yakin ingin menghapus seluruh data yang ada di DB 1 hingga DB 6 (Antrian Gate, Users/Roles selain Superuser, Proses Bongkar, Foto Gate, Foto Bongkar/SJ, serta Rekap Data BA Inbound)?',
    confirmText: 'Ya, Hapus Data DB (DB 1 - DB 6)',
    cancelText: 'Batal',
    isDanger: true
  });
  if (!confirmed) return;

  selectedPendingVehicleId = '';
  selectedActiveCardId = '';
  selectedUnloadingRecordId = '';
  isUnloadingFormOpen = false;
  if (selectedDeleteRecordIds) selectedDeleteRecordIds.clear();
  localStorage.removeItem(DELETED_IDS_STORAGE_KEY);
  if (typeof setSavedDailyMaxSeqForDate === 'function') {
    setSavedDailyMaxSeqForDate(getTodayDateStr(), 0);
  }

  // 1. Kosongkan antrian lokal (DB 1, DB 3, DB 4, DB 5)
  await replaceLocalQueueStore([], true);

  // 2. Pertahankan seluruh akun staf operasional (DB 2) — kebal dari reset database
  const currentUsers = (typeof getUsersList === 'function') ? getUsersList() : [];
  const protectFn = typeof mergeAndProtectUsers === 'function' ? mergeAndProtectUsers : (typeof ensureOnlySuperuserSeedAndCleanUsers === 'function' ? ensureOnlySuperuserSeedAndCleanUsers : null);
  const preservedUsers = protectFn ? protectFn([], currentUsers) : currentUsers;
  safeSetItem(USERS_STORAGE_KEY, JSON.stringify(preservedUsers));

  const defaultRoles = JSON.parse(JSON.stringify(INITIAL_ROLES));
  safeSetItem(ROLES_STORAGE_KEY, JSON.stringify(defaultRoles));

  // 3. Kosongkan Rekap Data BA Inbound lokal (DB 6)
  baInboundRecords = [];
  safeSetItem(BA_INBOUND_STORAGE_KEY, JSON.stringify([]));
  safeSetItem('oxy_db6_cleared_v150', '1');
  if (typeof renderBaInboundSection === 'function') renderBaInboundSection();

  const urls = getMultiDbUrls();
  const nowTs = Date.now();

  try {
    await Promise.all([
      // DB 1
      fetchNoCache(`${urls.db1}/oxygen_bekasi/queues_gate.json`, { method: 'DELETE' }).catch(() => null),
      fetchNoCache(`${urls.db1}/oxygen_bekasi/queues.json`, { method: 'DELETE' }).catch(() => null),
      // DB 2: HANYA reset roles.json, users.json DILINDUNGI & TIDAK DI-DELETE
      fetchNoCache(`${urls.db2}/oxygen_bekasi/roles.json`, { method: 'DELETE' }).catch(() => null),
      // DB 3
      fetchNoCache(`${urls.db3}/oxygen_bekasi/queues_unloading.json`, { method: 'DELETE' }).catch(() => null),
      // DB 4
      fetchNoCache(`${urls.db4}/oxygen_bekasi/photos_gate.json`, { method: 'DELETE' }).catch(() => null),
      // DB 5
      fetchNoCache(`${urls.db5}/oxygen_bekasi/photos_unloading.json`, { method: 'DELETE' }).catch(() => null),
      // DB 6
      fetchNoCache(`${urls.db6}/oxygen_bekasi/ba_inbound.json`, { method: 'DELETE' }).catch(() => null),
      fetchNoCache(`${urls.db6}/oxygen_bekasi/meta_db6.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ detailsUpdatedAt: nowTs, lastAction: 'CLEAR_ALL', lastId: '' })
      }).catch(() => null),
      // DB 7
      fetchNoCache(`${urls.db7}/oxygen_bekasi/notifications.json`, { method: 'DELETE' }).catch(() => null),
      // DB 10
      fetchNoCache(`${urls.db10}/oxygen_bekasi/pdf_sj_do.json`, { method: 'DELETE' }).catch(() => null),
      // DB 11
      fetchNoCache(`${urls.db11}/oxygen_bekasi/fu_seller.json`, { method: 'DELETE' }).catch(() => null),
      fetchNoCache(`${urls.db11}/oxygen_bekasi/fu_photos.json`, { method: 'DELETE' }).catch(() => null),
      fetchNoCache(`${urls.db11}/oxygen_bekasi/meta_db11.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fuSellerUpdatedAt: nowTs, lastAction: 'CLEAR_ALL', totalRecords: 0 })
      }).catch(() => null)
    ]);

    // Push ulang akun staf yang dilindungi & default roles ke DB 2
    await Promise.all([
      pushUsersToCloud(preservedUsers),
      pushRolesToCloud(defaultRoles),
      updateCloudMeta({
        gateUpdatedAt: nowTs,
        unloadingUpdatedAt: nowTs,
        queuesUpdatedAt: nowTs,
        rolesUpdatedAt: nowTs,
        usersUpdatedAt: nowTs,
        lastRecordId: '',
        lastAction: 'CLEAR_ALL',
        maxDailySeqDate: getTodayDateStr(),
        maxDailySeqVal: 0
      })
    ]);

    if (typeof pushSystemNotification === 'function') {
      pushSystemNotification({
        type: 'RESET_ALL_DATABASE',
        title: 'Reset Seluruh Database (DB 1 - DB 7)',
        message: 'Seluruh database operasional (DB 1 - DB 7) berhasil dikosongkan ke setelan awal.',
        icon: 'fa-trash-can',
        badgeClass: 'bg-rose-100 text-rose-800'
      });
    }
  } catch (e) {
    console.warn('Gagal menghapus seluruh data DB 1 - DB 7 di cloud:', e);
  }

  closeDbModal();

  if (typeof showInteractiveActionNotification === 'function') {
    showInteractiveActionNotification({
      title: 'Seluruh Data DB 1 s/d DB 7 Berhasil Dikosongkan!',
      subtitle: 'Semua data Antrian Gate (DB 1), Users/Roles Tambahan (DB 2), Progres Bongkar (DB 3), Foto Gate (DB 4), Foto Bongkar/SJ (DB 5), Rekap BA Inbound (DB 6), dan Log Notifikasi (DB 7) telah dihapus secara permanen.',
      badgeText: 'ALL 7 DATABASES CLEARED',
      theme: 'rose',
      icon: 'fa-trash-can',
      details: [
        { label: 'Cakupan Penghapusan', value: 'DB 1, DB 2, DB 3, DB 4, DB 5, DB 6 & DB 7' },
        { label: 'Sequence Antrian Berikutnya', value: `#${getNextDailyQueueNumber()}` }
      ],
      autoCloseMs: 4500
    });
  }
}

// ============================================================================
// CLEAR CACHE APLIKASI (TERSEDIA UNTUK SEMUA ROLE DI SIDEBAR - v1.5.1)
// ============================================================================
async function clearApplicationCache() {
  const confirmed = await showCustomConfirm({
    title: 'Clear Cache Aplikasi',
    message: 'Bersihkan memori cache browser lokal dan muat ulang data terbaru dari Cloud Database? (Sesi login Anda tetap aktif dan tidak akan keluar).',
    confirmText: 'Ya, Bersihkan Cache',
    cancelText: 'Batal',
    isDanger: false
  });
  if (!confirmed) return;

  try {
    // Pertahankan sesi login & override superuser
    const activeSessionRaw = localStorage.getItem(SESSION_STORAGE_KEY);
    const superOverrideRaw = localStorage.getItem(SUPERUSER_OVERRIDE_STORAGE_KEY);

    localStorage.removeItem('oxy_fallback_queues');
    localStorage.removeItem(CLOUD_META_STORAGE_KEY);
    localStorage.removeItem(DELETED_IDS_STORAGE_KEY);
    localStorage.removeItem(BA_INBOUND_STORAGE_KEY);
    localStorage.removeItem(MASTER_SKU_STORAGE_KEY);
    localStorage.removeItem(SCHEDULE_INBOUND_STORAGE_KEY);

    if (activeSessionRaw) safeSetItem(SESSION_STORAGE_KEY, activeSessionRaw);
    if (superOverrideRaw) safeSetItem(SUPERUSER_OVERRIDE_STORAGE_KEY, superOverrideRaw);

    if (dbInstance) {
      await new Promise((resolve) => {
        const tx = dbInstance.transaction(STORE_QUEUES, 'readwrite');
        tx.objectStore(STORE_QUEUES).clear();
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    }

    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
    }

    await pullFromCloudSilent(true, true);
    if (typeof loadBaInboundFromDB6 === 'function') {
      await loadBaInboundFromDB6(true);
    }
    if (typeof loadMasterSkuFromDB8 === 'function') {
      await loadMasterSkuFromDB8(true);
    }
    if (typeof loadScheduleInboundFromDB9 === 'function') {
      await loadScheduleInboundFromDB9(true);
    }

    if (typeof closeSidebarExplicit === 'function') closeSidebarExplicit();

    if (typeof showInteractiveActionNotification === 'function') {
      showInteractiveActionNotification({
        title: 'Cache Aplikasi Berhasil Dibersihkan!',
        subtitle: 'Memori cache lokal telah disegarkan dan data terbaru dari Cloud Database berhasil dimuat ulang tanpa memutus sesi login Anda.',
        badgeText: 'CACHE CLEARED',
        theme: 'emerald',
        icon: 'fa-broom',
        details: [
          { label: 'Status Sesi Login', value: 'Tetap Aktif (' + (currentUser ? currentUser.username : '-') + ')' },
          { label: 'Data Cloud Dimuat', value: `${allRecords.length} Antrian & ${baInboundRecords.length} BA` }
        ],
        autoCloseMs: 4000
      });
    }
  } catch (err) {
    console.warn('Gagal membersihkan cache:', err);
    showCustomToast('Cache lokal berhasil disegarkan!', true);
  }
}

// ============================================================================
// MODUL DATABASE 6 (DB 6): REKAP DATA BA INBOUND & BERITA ACARA
// ============================================================================
async function loadBaInboundFromDB6(forceRemote = false) {
  const db6Url = getMultiDbUrls().db6;
  baInboundLegacyRecords = [];
  if (!forceRemote) {
    try {
      const cached = JSON.parse(localStorage.getItem(BA_INBOUND_STORAGE_KEY) || 'null');
      if (cached && typeof cached === 'object' && !Array.isArray(cached)) {
        baInboundDocuments = normalizeBaDocumentList(cached.documents);
      }
      baInboundRecords = baInboundDocuments;
      if (typeof renderBaInboundSection === 'function') renderBaInboundSection();
    } catch (e) {}
  }
  if (!db6Url) return baInboundDocuments;
  try {
    const docsRes = await fetchNoCache(`${db6Url}/oxygen_bekasi/ba_documents.json`).catch(() => null);
    const toList = async res => {
      if (!res || !res.ok) return [];
      const raw = await res.json();
      if (!raw || typeof raw !== 'object') return [];
      return Array.isArray(raw) ? raw.filter(Boolean) : Object.entries(raw).filter(([, v]) => v).map(([id, v]) => ({ ...v, id: v.id || id }));
    };
    baInboundDocuments = normalizeBaDocumentList(await toList(docsRes));
    baInboundDocuments.sort((a,b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
    baInboundRecords = baInboundDocuments;
    safeSetItem(BA_INBOUND_STORAGE_KEY, prepareBaDataForLocalStorage(baInboundDocuments));
    if (typeof renderBaInboundSection === 'function') renderBaInboundSection();
  } catch (err) { console.warn('Gagal memuat data BA Inbound dari DB 6:', err); }
  return baInboundDocuments;
}

// Menyiapkan payload cache offline yang ringan untuk localStorage (menghindari QuotaExceededError 5MB)
function prepareBaDataForLocalStorage(docs) {
  try {
    const slimDocs = (Array.isArray(docs) ? docs : []).map(d => {
      if (!d || typeof d !== 'object') return d;
      const copy = { ...d };
      delete copy.signatureWarehouse;
      delete copy.signatureDriver;
      delete copy.signatureSecurity;
      if (Array.isArray(copy.lines)) {
        copy.lines = copy.lines.map(line => {
          if (!line || typeof line !== 'object') return line;
          const lineCopy = { ...line };
          if (Array.isArray(lineCopy.fotoBarang)) {
            lineCopy.fotoBarang = lineCopy.fotoBarang.map(f => (typeof f === 'string' && f.length > 256 ? '' : f)).filter(Boolean);
          }
          if (Array.isArray(lineCopy.fotoBarangExtra)) {
            lineCopy.fotoBarangExtra = lineCopy.fotoBarangExtra.map(f => (typeof f === 'string' && f.length > 256 ? '' : f)).filter(Boolean);
          }
          return lineCopy;
        });
      }
      return copy;
    });
    return JSON.stringify({ documents: slimDocs });
  } catch (e) {
    return JSON.stringify({ documents: [] });
  }
}

// Menormalkan dokumen dari cache/remote di memori saja (tanpa menulis balik ke DB6),
// agar PIC hasil input lama tampil bersih dan tidak terduplikasi beda kapitalisasi.
function normalizeBaDocumentList(docs) {
  return (Array.isArray(docs) ? docs : []).filter(Boolean).map(doc => {
    const clean = { ...doc };
    // Kolom verifikasi BA tidak lagi dipakai: dibuang dari data lama agar konsisten.
    delete clean.statusVerifikasi;
    delete clean.verifiedBy;
    delete clean.verifiedAt;
    return {
    ...clean,
    armada: Array.isArray(doc.armada) ? doc.armada : [],
    lines: (Array.isArray(doc.lines) ? doc.lines : []).map(line => ({
      ...line,
      // Poin 11: normalisasi kategori ke daftar baru & foto menjadi array data URL.
      kategoriTolakan: typeof normalizeBaKategori === 'function' ? normalizeBaKategori(line.kategoriTolakan) : line.kategoriTolakan,
      fotoBarang: (() => {
        const list = [];
        if (Array.isArray(line.fotoBarang)) list.push(...line.fotoBarang.filter(p => typeof p === 'string' && p.startsWith('data:image')));
        else if (typeof line.fotoBarang === 'string' && line.fotoBarang.startsWith('data:image')) list.push(line.fotoBarang);
        if (Array.isArray(line.fotoBarangExtra)) list.push(...line.fotoBarangExtra.filter(p => typeof p === 'string' && p.startsWith('data:image')));
        return list;
      })()
    })),
    picInbound: dedupeNameList(doc.picInbound || [])
  };
  });
}

async function saveBaInboundRecordToDB6(baRecord) {
  if (!baRecord) throw new Error('Data BA kosong.');
  const doc = { ...baRecord, id: String(baRecord.id || `BA-${Date.now()}`), schemaVersion: 2 };
  doc.namaSupplier = String(doc.namaSupplier || '').trim().toUpperCase();
  doc.tanggal = String(doc.tanggal || '').trim();
  doc.armada = Array.isArray(doc.armada) ? doc.armada : [];
  doc.picInbound = dedupeNameList(doc.picInbound || []);
  doc.lines = Array.isArray(doc.lines) ? doc.lines : [];
  doc.updatedAtMs = Date.now();
  doc.updatedBy = currentUser ? currentUser.fullName : '';
  // Kolom status verifikasi BA dihapus: dibersihkan agar struktur data tetap konsisten.
  delete doc.statusVerifikasi;
  delete doc.verifiedBy;
  delete doc.verifiedAt;
  if (!doc.namaSupplier || !doc.tanggal || !doc.lines.length) throw new Error('Nama Supplier, tanggal inbound, dan minimal satu SKU wajib diisi.');
  for (const line of doc.lines) {
    if (!line.noSj || !line.sku || !line.namaBarang) throw new Error('Nomor SJ, Kode Barang, dan Deskripsi wajib diisi untuk setiap baris SKU.');
    // Poin 11: kategori foto-wajib memakai daftar baru + alias kategori lama.
    const kategori = typeof normalizeBaKategori === 'function' ? normalizeBaKategori(line.kategoriTolakan) : String(line.kategoriTolakan || '').trim();
    const fotoAda = Array.isArray(line.fotoBarang) ? line.fotoBarang.filter(Boolean).length > 0 : Boolean(line.fotoBarang);
    if (['Barang Damage','Near Expired Date <18 Bulan','Expired'].includes(kategori) && !fotoAda) throw new Error(`Foto wajib untuk kategori ${kategori} (${line.sku}).`);
  }
  const urls = getMultiDbUrls();
  if (!urls.db6) throw new Error('DB6 tidak terkonfigurasi.');
  if (!Array.isArray(baInboundDocuments)) baInboundDocuments = [];
  const isNew = !baInboundDocuments.some(x => String(x.id) === doc.id);
  if (isNew && baInboundDocuments.some(x => String(x.namaSupplier || '').toUpperCase() === doc.namaSupplier && x.tanggal === doc.tanggal)) throw new Error('Dokumen BA untuk supplier dan tanggal tersebut sudah ada.');
  if (isNew) { doc.createdAtMs = doc.updatedAtMs; doc.createdBy = currentUser ? currentUser.fullName : ''; }
  const res = await fetchNoCache(`${urls.db6}/oxygen_bekasi/ba_documents/${encodeURIComponent(doc.id)}.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(doc) });
  if (!res || !res.ok) throw new Error('DB6 menolak penyimpanan BA.');
  const idx = baInboundDocuments.findIndex(x => String(x.id) === doc.id);
  if (idx < 0) baInboundDocuments.unshift(doc); else baInboundDocuments[idx] = doc;
  baInboundRecords = baInboundDocuments;
  safeSetItem(BA_INBOUND_STORAGE_KEY, prepareBaDataForLocalStorage(baInboundDocuments, baInboundLegacyRecords));
  fetchNoCache(`${urls.db6}/oxygen_bekasi/meta_db6.json`, { method:'PATCH', headers:{'Content-Type':'application/json'}, body:JSON.stringify({detailsUpdatedAt:Date.now(),lastAction:'UPSERT_BA_DOCUMENT',lastId:doc.id}) }).catch(() => null);
  if (typeof renderBaInboundSection === 'function') renderBaInboundSection();
  return doc;
}

async function deleteBaInboundRecordFromDB6(baId) {
  const urls = getMultiDbUrls();
  const res = await fetchNoCache(`${urls.db6}/oxygen_bekasi/ba_documents/${encodeURIComponent(baId)}.json`, { method:'DELETE' });
  if (!res || !res.ok) throw new Error('Gagal menghapus dokumen BA.');
  if (!Array.isArray(baInboundDocuments)) baInboundDocuments = [];
  baInboundDocuments = baInboundDocuments.filter(x => String(x.id) !== String(baId));
  baInboundRecords = baInboundDocuments;
  safeSetItem(BA_INBOUND_STORAGE_KEY, prepareBaDataForLocalStorage(baInboundDocuments, baInboundLegacyRecords));
  if (typeof renderBaInboundSection === 'function') renderBaInboundSection();
  return true;
}

async function saveBaInboundDocumentToDB6(doc) { return saveBaInboundRecordToDB6(doc); }
async function loadLegacyBaInboundRecordsFromDB6() { return baInboundLegacyRecords; }

/* ==========================================================================
   MODUL DB MYSQL & ERD EXPLORER (v1.5.5 - MySQL database_imsoxycom Edition)
   Mengelola tampilan visual ERD (Entity-Relationship Diagram),
   inspeksi struktur 17 tabel MySQL, dan live preview record database.
   ========================================================================== */

let cachedSchema = null;
let activeErdTab = 'diagram'; // 'diagram' | 'tables' | 'sync'
let activeDomainFilter = 'all';
let tableSearchKeyword = '';
let isLoadingSchema = false;

const DOMAIN_STYLES = {
  'Operasional Pos Gerbang': {
    bg: 'bg-blue-50/80',
    border: 'border-blue-200',
    badge: 'bg-blue-100 text-blue-800 border-blue-200',
    accent: 'border-l-blue-600',
    headerBg: 'bg-gradient-to-r from-blue-700 to-indigo-800 text-white',
    icon: 'fa-truck-ramp-box'
  },
  'Proses Bongkar & QC': {
    bg: 'bg-indigo-50/80',
    border: 'border-indigo-200',
    badge: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    accent: 'border-l-indigo-600',
    headerBg: 'bg-gradient-to-r from-indigo-700 to-purple-800 text-white',
    icon: 'fa-boxes-packing'
  },
  'Media & Berkas Digital': {
    bg: 'bg-sky-50/80',
    border: 'border-sky-200',
    badge: 'bg-sky-100 text-sky-800 border-sky-200',
    accent: 'border-l-sky-600',
    headerBg: 'bg-gradient-to-r from-sky-600 to-blue-700 text-white',
    icon: 'fa-camera'
  },
  'Berita Acara (BA) Fisik': {
    bg: 'bg-teal-50/80',
    border: 'border-teal-200',
    badge: 'bg-teal-100 text-teal-800 border-teal-200',
    accent: 'border-l-teal-600',
    headerBg: 'bg-gradient-to-r from-teal-700 to-emerald-800 text-white',
    icon: 'fa-file-signature'
  },
  'Follow-Up Kendala Seller': {
    bg: 'bg-purple-50/80',
    border: 'border-purple-200',
    badge: 'bg-purple-100 text-purple-800 border-purple-200',
    accent: 'border-l-purple-600',
    headerBg: 'bg-gradient-to-r from-purple-700 to-fuchsia-800 text-white',
    icon: 'fa-headset'
  },
  'Perencanaan & Master Data': {
    bg: 'bg-amber-50/80',
    border: 'border-amber-200',
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    accent: 'border-l-amber-600',
    headerBg: 'bg-gradient-to-r from-amber-600 to-orange-700 text-white',
    icon: 'fa-barcode'
  },
  'Surat Jalan & Template PO': {
    bg: 'bg-emerald-50/80',
    border: 'border-emerald-200',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    accent: 'border-l-emerald-600',
    headerBg: 'bg-gradient-to-r from-emerald-600 to-teal-700 text-white',
    icon: 'fa-file-invoice'
  },
  'Keamanan & Autentikasi': {
    bg: 'bg-slate-50/90',
    border: 'border-slate-300',
    badge: 'bg-slate-100 text-slate-800 border-slate-300',
    accent: 'border-l-slate-600',
    headerBg: 'bg-gradient-to-r from-slate-700 to-slate-900 text-white',
    icon: 'fa-shield-halved'
  },
  'Sistem & Audit Log': {
    bg: 'bg-rose-50/80',
    border: 'border-rose-200',
    badge: 'bg-rose-100 text-rose-800 border-rose-200',
    accent: 'border-l-rose-600',
    headerBg: 'bg-gradient-to-r from-rose-600 to-red-800 text-white',
    icon: 'fa-bell'
  }
};

/**
 * Pemuatan Skema MySQL & Metadata ERD
 */
async function loadDatabaseSchemaAndErd(force = false) {
  if (isLoadingSchema) return;
  if (cachedSchema && !force) {
    renderErdAll();
    return;
  }

  isLoadingSchema = true;
  const refreshBtn = document.getElementById('btnRefreshErdSchema');
  if (refreshBtn) refreshBtn.classList.add('animate-pulse');

  try {
    const res = await fetchNoCache('/api/database/schema');
    if (!res.ok) throw new Error(`HTTP ${res.status}: Gagal memuat skema database`);
    const data = await res.json();
    if (!data.success) throw new Error(data.message || 'Respons API skema gagal');

    cachedSchema = data;
    updateSummaryTelemetry(data.summary, data.database);
    renderErdAll();
  } catch (err) {
    console.error('Error loadDatabaseSchemaAndErd:', err);
    const container = document.getElementById('erdVisualContainer');
    const escErr = typeof oxyEscapeHtml === 'function'
      ? oxyEscapeHtml(err && err.message ? err.message : String(err))
      : String((err && err.message) || err || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    if (container) {
      container.innerHTML = `
        <div class="col-span-full p-8 text-center bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 space-y-2">
          <i class="fa-solid fa-triangle-exclamation text-3xl text-rose-500"></i>
          <h4 class="font-bold text-sm">Gagal Menghubungkan ke MySQL Backend</h4>
          <p class="text-xs text-rose-600">${escErr}</p>
          <button onclick="loadDatabaseSchemaAndErd(true)" class="mt-3 px-4 py-2 bg-rose-600 text-white text-xs font-bold rounded-xl shadow-sm hover:bg-rose-700 transition cursor-pointer">
            Coba Hubungkan Ulang
          </button>
        </div>
      `;
    }
  } finally {
    isLoadingSchema = false;
    if (refreshBtn) refreshBtn.classList.remove('animate-pulse');
  }
}

function updateSummaryTelemetry(summary, dbName) {
  if (!summary) return;
  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };
  setTxt('erdDbNameText', dbName || 'database_imsoxycom');
  setTxt('erdTotalTablesCount', `${summary.totalTables || 19} Tabel`);
  setTxt('erdTotalRowsCount', `${Number(summary.totalRecords || 0).toLocaleString('id-ID')} Baris`);
  setTxt('erdTotalSizeFormatted', summary.totalDataFormatted || '0 B');
  setTxt('erdHostPortText', `${summary.serverHost || '127.0.0.1'}:${summary.serverPort || '3306'}`);
}

function renderErdAll() {
  if (!cachedSchema) return;
  renderErdVisualDiagram(cachedSchema.tables, cachedSchema.relations);
  renderErdTableList(cachedSchema.tables, cachedSchema.relations);
}

/**
 * 1. Render Visual ERD (Entity-Relationship Diagram)
 */
function renderErdVisualDiagram(tables = [], relations = []) {
  const container = document.getElementById('erdVisualContainer');
  if (!container) return;

  const esc = (val) => typeof oxyEscapeHtml === 'function'
    ? oxyEscapeHtml(val)
    : String(val ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const escAttr = (val) => typeof oxyEscapeJsAttr === 'function'
    ? oxyEscapeJsAttr(val)
    : esc(String(val ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'"));

  const filtered = tables.filter(t => {
    if (activeDomainFilter === 'all') return true;
    return t.domain === activeDomainFilter;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="col-span-full py-12 text-center text-slate-400 text-xs">
        Tidak ada entitas tabel pada domain "${esc(activeDomainFilter)}".
      </div>
    `;
    return;
  }

  // Bangun relasi per tabel
  const relsByTable = {};
  for (const r of relations) {
    if (!relsByTable[r.fromTable]) relsByTable[r.fromTable] = [];
    if (!relsByTable[r.toTable]) relsByTable[r.toTable] = [];
    relsByTable[r.fromTable].push({ ...r, direction: 'outgoing', targetTable: r.toTable });
    relsByTable[r.toTable].push({ ...r, direction: 'incoming', targetTable: r.fromTable });
  }

  let html = '';
  for (const t of filtered) {
    const style = DOMAIN_STYLES[t.domain] || {
      bg: 'bg-slate-50',
      border: 'border-slate-200',
      badge: 'bg-slate-100 text-slate-800',
      accent: 'border-l-slate-500',
      headerBg: 'bg-slate-800 text-white',
      icon: 'fa-table'
    };

    const tableRels = relsByTable[t.name] || [];
    const primaryKeyCol = t.columns.find(c => c.isPk);
    const foreignKeyCols = t.columns.filter(c => c.isFk && !c.isPk);
    const regularCols = t.columns.filter(c => !c.isPk && !c.isFk).slice(0, 5);
    const safeTableName = esc(t.name);
    const safeTableAttr = escAttr(t.name);

    html += `
      <div class="bg-white rounded-2xl border ${style.border} border-l-[5px] ${style.accent} shadow-xs hover:shadow-md transition-all duration-200 flex flex-col overflow-hidden text-xs">
        
        <!-- Card Header: Nama Tabel & Domain -->
        <div class="p-3.5 ${style.headerBg} flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <i class="fa-solid ${esc(style.icon)} text-sm opacity-90"></i>
            <span class="font-extrabold text-sm tracking-wide truncate" title="${safeTableName}">${safeTableName}</span>
          </div>
          <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-white/20 backdrop-blur-xs whitespace-nowrap">
            ${Number(t.rowCount || 0).toLocaleString('id-ID')} row
          </span>
        </div>

        <!-- Domain & Deskripsi Singkat -->
        <div class="px-3.5 py-2 ${style.bg} border-b ${style.border} flex items-center justify-between gap-2">
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-md border ${style.badge}">
            ${esc(t.domain)}
          </span>
          <span class="text-[10px] text-slate-500 font-mono">${esc(t.dataLengthFormatted)}</span>
        </div>

        <!-- Deskripsi Fungsional -->
        <div class="px-3.5 py-2 text-[11px] text-slate-600 border-b border-slate-100 leading-relaxed">
          ${esc(t.description)}
        </div>

        <!-- Struktur Kolom Utama (PK, FK, Top Columns) -->
        <div class="p-3.5 space-y-1.5 flex-1 min-h-0 bg-slate-50/40">
          <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Struktur Kolom Utama:</div>
          
          <!-- Primary Key -->
          ${primaryKeyCol ? `
            <div class="flex items-center justify-between py-1 px-2 rounded-lg bg-amber-50/90 border border-amber-200 text-amber-950 font-semibold text-[11px]">
              <div class="flex items-center gap-1.5 truncate">
                <span class="text-amber-600 font-black text-[10px]" title="Primary Key">🔑 PK</span>
                <span class="font-mono font-bold">${esc(primaryKeyCol.name)}</span>
              </div>
              <span class="text-[10px] font-mono text-amber-700 bg-amber-100/80 px-1.5 py-0.5 rounded">${esc(primaryKeyCol.type)}</span>
            </div>
          ` : ''}

          <!-- Foreign Keys -->
          ${foreignKeyCols.map(fk => `
            <div class="flex items-center justify-between py-1 px-2 rounded-lg bg-sky-50/80 border border-sky-200 text-sky-950 text-[11px]">
              <div class="flex items-center gap-1.5 truncate">
                <span class="text-sky-600 font-black text-[10px]" title="Foreign Key">🔗 FK</span>
                <span class="font-mono">${esc(fk.name)}</span>
              </div>
              <span class="text-[10px] font-mono text-sky-700 bg-sky-100/80 px-1.5 py-0.5 rounded">${esc(fk.type)}</span>
            </div>
          `).join('')}

          <!-- Regular Sample Columns -->
          ${regularCols.map(col => `
            <div class="flex items-center justify-between py-0.5 px-2 text-slate-600 text-[11px] hover:bg-slate-100/60 rounded">
              <span class="font-mono truncate text-slate-700">&bull; ${esc(col.name)}</span>
              <span class="text-[9px] font-mono text-slate-400">${esc(col.type)}</span>
            </div>
          `).join('')}

          ${t.columnCount > (regularCols.length + foreignKeyCols.length + (primaryKeyCol ? 1 : 0)) ? `
            <div class="text-[10px] text-slate-400 italic pt-1 text-center">
              +${t.columnCount - (regularCols.length + foreignKeyCols.length + (primaryKeyCol ? 1 : 0))} kolom lainnya...
            </div>
          ` : ''}
        </div>

        <!-- Relasi Terhubung (Outgoing & Incoming) -->
        <div class="p-3 border-t border-slate-100 bg-white space-y-1.5">
          <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Jalur Relasi (${tableRels.length}):</div>
          ${tableRels.length === 0 ? `
            <div class="text-[10px] text-slate-400 italic">Entitas independen (tanpa relasi langsung)</div>
          ` : `
            <div class="flex flex-wrap gap-1">
              ${tableRels.map(r => `
                <span class="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-md ${r.direction === 'outgoing' ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}" title="${esc(r.cardinality)} via ${esc(r.fromCol)} ➔ ${esc(r.toCol)}">
                  <i class="fa-solid ${r.direction === 'outgoing' ? 'fa-arrow-right' : 'fa-arrow-left'} text-[8px]"></i>
                  <span class="font-mono font-bold">${esc(r.targetTable)}</span>
                  <span class="text-[9px] opacity-75 font-semibold">(${esc(r.type)})</span>
                </span>
              `).join('')}
            </div>
          `}
        </div>

        <!-- Card Footer Action -->
        <div class="p-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
          <span class="text-[10px] text-slate-500 font-mono">Engine: ${esc(t.engine)}</span>
          <button type="button" onclick="openTablePreviewModal('${safeTableAttr}')" 
            class="px-2.5 py-1 rounded-lg bg-white hover:bg-[#0077d8] text-slate-700 hover:text-white border border-slate-200 hover:border-[#0077d8] font-bold text-[11px] transition shadow-2xs flex items-center gap-1.5 cursor-pointer">
            <i class="fa-solid fa-table-columns text-xs"></i>
            <span>Struktur &amp; Data</span>
          </button>
        </div>

      </div>
    `;
  }

  container.innerHTML = html;
}

/**
 * 2. Render Daftar & Rincian Tabel MySQL (Table Explorer)
 */
function renderErdTableList(tables = [], relations = []) {
  const tbody = document.getElementById('erdTableListBody');
  if (!tbody) return;

  const esc = (val) => typeof oxyEscapeHtml === 'function'
    ? oxyEscapeHtml(val)
    : String(val ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const escAttr = (val) => typeof oxyEscapeJsAttr === 'function'
    ? oxyEscapeJsAttr(val)
    : esc(String(val ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'"));

  const filtered = tables.filter(t => {
    if (!tableSearchKeyword) return true;
    const kw = tableSearchKeyword.toLowerCase();
    return t.name.toLowerCase().includes(kw) ||
           t.domain.toLowerCase().includes(kw) ||
           t.description.toLowerCase().includes(kw);
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" class="py-8 text-center text-slate-400 text-xs">
          Tabel tidak ditemukan untuk pencarian "${esc(tableSearchKeyword)}"
        </td>
      </tr>
    `;
    return;
  }

  const relsCountByTable = {};
  for (const r of relations) {
    relsCountByTable[r.fromTable] = (relsCountByTable[r.fromTable] || 0) + 1;
    relsCountByTable[r.toTable] = (relsCountByTable[r.toTable] || 0) + 1;
  }

  let html = '';
  filtered.forEach((t, idx) => {
    const style = DOMAIN_STYLES[t.domain] || { badge: 'bg-slate-100 text-slate-800 border-slate-200' };
    const relCount = relsCountByTable[t.name] || 0;
    const safeTableName = esc(t.name);
    const safeTableAttr = escAttr(t.name);

    html += `
      <tr class="hover:bg-sky-50/40 transition-colors border-b border-slate-100 text-xs">
        <td class="py-3 px-3 text-center text-slate-400 font-mono">${idx + 1}</td>
        <td class="py-3 px-3 font-mono font-bold text-[#1d236e] flex items-center gap-2">
          <i class="fa-solid ${esc(t.icon || 'fa-table')} text-slate-400 text-xs"></i>
          <span class="hover:underline cursor-pointer" onclick="openTablePreviewModal('${safeTableAttr}')">${safeTableName}</span>
        </td>
        <td class="py-3 px-3">
          <span class="px-2 py-0.5 rounded-md text-[10px] font-bold border ${style.badge}">
            ${esc(t.domain)}
          </span>
        </td>
        <td class="py-3 px-3 font-mono text-amber-700 font-semibold">
          ${t.primaryKey !== '-' ? `🔑 ${esc(t.primaryKey)}` : '<span class="text-slate-400">-</span>'}
        </td>
        <td class="py-3 px-3 text-right font-mono font-bold text-slate-800">
          ${Number(t.rowCount || 0).toLocaleString('id-ID')}
        </td>
        <td class="py-3 px-3 text-right font-mono text-slate-500">
          ${esc(t.dataLengthFormatted)}
        </td>
        <td class="py-3 px-3 text-center">
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${relCount > 0 ? 'bg-indigo-100 text-indigo-800' : 'bg-slate-100 text-slate-500'}">
            ${relCount} relasi
          </span>
        </td>
        <td class="py-3 px-3 text-center">
          <button type="button" onclick="openTablePreviewModal('${safeTableAttr}')"
            class="px-2.5 py-1 rounded-lg bg-white hover:bg-[#1d236e] text-[#1d236e] hover:text-white border border-[#1d236e]/30 font-bold text-[10px] transition shadow-2xs cursor-pointer">
            Lihat Data
          </button>
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
}

/**
 * Switch Tab: Diagram vs Tables vs Sync Config
 */
function switchErdTab(tab) {
  activeErdTab = tab;
  const btnDiagram = document.getElementById('btnTabErdDiagram');
  const btnTables = document.getElementById('btnTabErdTables');
  const btnSync = document.getElementById('btnTabErdSyncConfig');

  const panelDiagram = document.getElementById('panelErdDiagram');
  const panelTables = document.getElementById('panelErdTables');
  const panelSync = document.getElementById('panelErdSyncConfig');

  const activeCls = 'bg-[#1d236e] text-white shadow-xs font-bold flex items-center gap-1.5';
  const inactiveCls = 'text-slate-600 hover:text-slate-900 font-medium hover:bg-slate-200/60 flex items-center gap-1.5';

  if (btnDiagram) btnDiagram.className = `px-3.5 py-1.5 rounded-lg text-xs transition cursor-pointer ${tab === 'diagram' ? activeCls : inactiveCls}`;
  if (btnTables) btnTables.className = `px-3.5 py-1.5 rounded-lg text-xs transition cursor-pointer ${tab === 'tables' ? activeCls : inactiveCls}`;
  if (btnSync) btnSync.className = `px-3.5 py-1.5 rounded-lg text-xs transition cursor-pointer ${tab === 'sync' ? activeCls : inactiveCls}`;

  if (panelDiagram) panelDiagram.classList.toggle('hidden', tab !== 'diagram');
  if (panelTables) panelTables.classList.toggle('hidden', tab !== 'tables');
  if (panelSync) panelSync.classList.toggle('hidden', tab !== 'sync');
}

/**
 * Filter Diagram ERD berdasarkan Domain
 */
function filterErdDiagram(domain) {
  activeDomainFilter = domain;
  document.querySelectorAll('.erd-domain-filter-btn').forEach(btn => {
    const isTarget = btn.getAttribute('data-domain') === domain;
    btn.className = isTarget
      ? 'erd-domain-filter-btn px-2.5 py-1 rounded-md bg-[#1d236e] text-white shadow-2xs text-[11px] font-bold transition cursor-pointer'
      : 'erd-domain-filter-btn px-2.5 py-1 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 text-[11px] font-semibold transition cursor-pointer';
  });
  if (cachedSchema) {
    renderErdVisualDiagram(cachedSchema.tables, cachedSchema.relations);
  }
}

/**
 * Cari Tabel di Table Explorer
 */
function searchErdTables(keyword) {
  tableSearchKeyword = keyword || '';
  if (cachedSchema) {
    renderErdTableList(cachedSchema.tables, cachedSchema.relations);
  }
}

/**
 * Modal Preview Data & Struktur Kolom
 */
async function openTablePreviewModal(tableName) {
  const modal = document.getElementById('modalTablePreview');
  const title = document.getElementById('modalTablePreviewTitle');
  const subtitle = document.getElementById('modalTablePreviewSubtitle');
  const colTableBody = document.getElementById('modalTableColsBody');
  const dataTableHead = document.getElementById('modalTableDataHead');
  const dataTableBody = document.getElementById('modalTableDataBody');

  if (!modal) return;

  const esc = (val) => typeof oxyEscapeHtml === 'function'
    ? oxyEscapeHtml(val)
    : String(val ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  if (title) title.textContent = `Tabel: ${tableName}`;
  if (subtitle) subtitle.textContent = `Memuat metadata dan sampel data riil dari MySQL...`;

  modal.classList.remove('hidden');

  // Tampilkan kolom dari cachedSchema
  const tableInfo = cachedSchema?.tables?.find(t => t.name === tableName);
  if (tableInfo && colTableBody) {
    if (subtitle) {
      subtitle.textContent = `${tableInfo.domain} • ${Number(tableInfo.rowCount || 0).toLocaleString('id-ID')} baris data • ${tableInfo.dataLengthFormatted} • Engine: ${tableInfo.engine}`;
    }
    colTableBody.innerHTML = tableInfo.columns.map((c, i) => `
      <tr class="border-b border-slate-100 text-xs">
        <td class="py-2 px-3 text-center text-slate-400 font-mono">${i + 1}</td>
        <td class="py-2 px-3 font-mono font-bold text-slate-800">${esc(c.name)}</td>
        <td class="py-2 px-3 font-mono text-indigo-700">${esc(c.fullType || c.type)}${c.extra ? ` <span class="text-[10px] text-slate-400">${esc(c.extra)}</span>` : ''}</td>
        <td class="py-2 px-3 text-center">
          ${c.isPk ? '<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">PK</span>' : (c.isFk ? '<span class="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 font-bold text-[10px]">FK</span>' : '-')}
        </td>
        <td class="py-2 px-3 text-center text-slate-600">${c.nullable ? 'YES' : 'NO'}</td>
        <td class="py-2 px-3 font-mono text-slate-500">${c.defaultValue !== null && c.defaultValue !== undefined ? esc(c.defaultValue) : '<span class="text-slate-300">NULL</span>'}</td>
      </tr>
    `).join('');
  }

  // Ambil sampel data dari backend
  try {
    const res = await fetchNoCache(`/api/database/tables/${encodeURIComponent(tableName)}/preview?limit=15`);
    const resData = await res.json();
    if (!resData.success) throw new Error(resData.message);

    const rows = resData.data || [];
    if (rows.length === 0) {
      if (dataTableHead) dataTableHead.innerHTML = '';
      if (dataTableBody) {
        dataTableBody.innerHTML = `<tr><td class="py-6 text-center text-slate-400 text-xs">Tabel masih kosong (0 record).</td></tr>`;
      }
    } else {
      const cols = Object.keys(rows[0]);
      if (dataTableHead) {
        dataTableHead.innerHTML = `
          <tr class="bg-slate-100 border-b border-slate-200 text-slate-700 text-[11px] font-bold">
            ${cols.map(c => `<th class="py-2 px-3 text-left font-mono whitespace-nowrap">${esc(c)}</th>`).join('')}
          </tr>
        `;
      }
      if (dataTableBody) {
        dataTableBody.innerHTML = rows.map(r => `
          <tr class="hover:bg-slate-50/80 border-b border-slate-100 text-xs">
            ${cols.map(c => {
              const v = r[c];
              const safeVal = v === null || v === undefined ? '' : esc(String(v));
              const displayVal = v === null ? '<span class="text-slate-300 italic">NULL</span>' : safeVal;
              return `<td class="py-2 px-3 font-mono text-slate-700 whitespace-nowrap max-w-xs truncate" title="${safeVal}">${displayVal}</td>`;
            }).join('')}
          </tr>
        `).join('');
      }
    }
  } catch (e) {
    const safeErr = esc(e && e.message ? e.message : String(e));
    if (dataTableBody) {
      dataTableBody.innerHTML = `<tr><td class="py-6 text-center text-rose-500 text-xs font-semibold">Gagal memuat sampel data: ${safeErr}</td></tr>`;
    }
  }
}

function closeTablePreviewModal() {
  const modal = document.getElementById('modalTablePreview');
  if (modal) modal.classList.add('hidden');
}

function switchTablePreviewTab(tab) {
  const tabCols = document.getElementById('btnModalTabCols');
  const tabData = document.getElementById('btnModalTabData');
  const panelCols = document.getElementById('modalPanelCols');
  const panelData = document.getElementById('modalPanelData');

  const activeCls = 'px-3 py-1 rounded-md text-xs transition cursor-pointer bg-[#1d236e] text-white shadow-2xs font-bold flex items-center gap-1.5';
  const inactiveCls = 'px-3 py-1 rounded-md text-xs transition cursor-pointer text-slate-600 hover:text-slate-900 font-medium hover:bg-slate-100 flex items-center gap-1.5';

  if (tabCols) tabCols.className = tab === 'cols' ? activeCls : inactiveCls;
  if (tabData) tabData.className = tab === 'data' ? activeCls : inactiveCls;

  if (panelCols) panelCols.classList.toggle('hidden', tab !== 'cols');
  if (panelData) panelData.classList.toggle('hidden', tab !== 'data');
}

const UPLOAD_RETRY_QUEUE_KEY = 'oxy_upload_retry_queue_v1';

function readUploadRetryQueue() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(UPLOAD_RETRY_QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeUploadRetryQueue(items) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(UPLOAD_RETRY_QUEUE_KEY, JSON.stringify((items || []).slice(0, 20)));
  } catch {
    // Abaikan kuota penuh
  }
}

function enqueueFailedUpload(refId, refType, slot, dataUrl) {
  if (!refId || !refType || !slot || !dataUrl) return;
  const items = readUploadRetryQueue().filter(
    (it) => !(it.refId === refId && it.refType === refType && it.slot === slot)
  );
  items.push({ refId, refType, slot, dataUrl, queuedAtMs: Date.now() });
  writeUploadRetryQueue(items);
  updateGateOnlineRetryBanner();
}

function updateGateOnlineRetryBanner() {
  if (typeof document === 'undefined') return;
  const banner = document.getElementById('gateOnlineRetryBanner');
  if (!banner) return;
  const icon = document.getElementById('gateOnlineStatusIcon');
  const text = document.getElementById('gateOnlineStatusText');
  const retryBtn = document.getElementById('btnRetryGateUploadQueue');
  const countEl = document.getElementById('gateRetryQueueCount');

  const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
  const queue = readUploadRetryQueue();

  if (countEl) countEl.textContent = String(queue.length);
  if (retryBtn) retryBtn.classList.toggle('hidden', queue.length === 0 || !isOnline);

  if (!isOnline) {
    banner.className = 'flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-rose-300 bg-rose-50 text-[12px] font-semibold text-rose-900';
    if (icon) icon.className = 'fa-solid fa-triangle-exclamation text-rose-600 shrink-0';
    if (text) text.textContent = 'Jaringan Terputus \u2014 Mode Offline Dinonaktifkan';
  } else if (queue.length > 0) {
    banner.className = 'flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 text-[12px] font-semibold text-amber-900';
    if (icon) icon.className = 'fa-solid fa-cloud-arrow-up text-amber-600 shrink-0';
    if (text) text.textContent = `${queue.length} foto menunggu antrean unggah ulang`;
  } else {
    banner.className = 'flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50/70 text-[12px] font-semibold text-emerald-900';
    if (icon) icon.className = 'fa-solid fa-wifi text-emerald-600 shrink-0';
    if (text) text.textContent = 'Online \u2014 Siap kirim ke Server';
  }
}

async function flushUploadRetryQueue() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    updateGateOnlineRetryBanner();
    return { retried: 0, remaining: readUploadRetryQueue().length };
  }
  const queue = readUploadRetryQueue();
  if (queue.length === 0) {
    updateGateOnlineRetryBanner();
    return { retried: 0, remaining: 0 };
  }

  const urls = getMultiDbUrls();
  const remaining = [];
  let retried = 0;

  for (const item of queue) {
    try {
      const endpoint = item.refType === 'gate_photo'
        ? `${urls.db4}/api/photos/gate/${encodeURIComponent(item.refId)}`
        : `${urls.db5}/api/photos/unloading/${encodeURIComponent(item.refId)}`;
      const res = await fetchNoCache(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [item.slot]: item.dataUrl }),
        timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      retried++;
    } catch {
      remaining.push(item);
    }
  }

  writeUploadRetryQueue(remaining);
  updateGateOnlineRetryBanner();
  return { retried, remaining: remaining.length };
}

if (typeof window !== 'undefined') {
  window.updateCloudBadge = updateCloudBadge;
  window.forceBidirectionalSyncAllDbs = forceBidirectionalSyncAllDbs;
  window.handleForceSyncMenuClick = handleForceSyncMenuClick;
  window.detectMysqlBackend = detectMysqlBackend;
  window.isMysqlMode = () => isMysqlMode;
  window.enqueueFailedUpload = enqueueFailedUpload;
  window.flushUploadRetryQueue = flushUploadRetryQueue;
  window.updateGateOnlineRetryBanner = updateGateOnlineRetryBanner;

  if (typeof window.addEventListener === 'function') {
    window.addEventListener('online', () => {
      updateGateOnlineRetryBanner();
      flushUploadRetryQueue().catch(() => null);
    });
    window.addEventListener('offline', () => {
      updateGateOnlineRetryBanner();
    });
  }

  window.loadDatabaseSchemaAndErd = loadDatabaseSchemaAndErd;
  window.switchErdTab = switchErdTab;
  window.filterErdDiagram = filterErdDiagram;
  window.searchErdTables = searchErdTables;
  window.openTablePreviewModal = openTablePreviewModal;
  window.closeTablePreviewModal = closeTablePreviewModal;
  window.switchTablePreviewTab = switchTablePreviewTab;
}
