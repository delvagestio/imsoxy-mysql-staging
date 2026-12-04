/**
 * MODUL 7: MASTER SKU & WAREHOUSE SETUP (v1.5.7 - Master SKU Module)
 * Aplikasi : Inbound Management System - Oxygen Commerce Warehouse
 * Created by Delva Gestio • Powered by AI
 */

function skuEscapeHtml(value) {
  if (typeof oxyEscapeHtml === 'function') return oxyEscapeHtml(value);
  return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function skuEscapeJsAttr(value) {
  if (typeof oxyEscapeJsAttr === 'function') return oxyEscapeJsAttr(value);
  return String(value == null ? '' : value)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

let masterSkuCurrentPage = 1;
let masterSkuPageSize = 500;
let masterSkuEditOriginalKey = '';

function getMasterSkuCompositeKey(kodeSku, skuDeskripsi) {
  const cleanSku = String(kodeSku || '').trim().toUpperCase();
  const cleanDesk = String(skuDeskripsi || '').trim().toUpperCase();
  return `${cleanSku}__${cleanDesk}`;
}

function sanitizeSkuFirebaseKey(kodeSku, skuDeskripsi = '') {
  const cleanSku = String(kodeSku || '').trim().toUpperCase().replace(/[.#$\[\]\/]/g, '_');
  const cleanDesk = String(skuDeskripsi || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '_').slice(0, 30);
  return cleanDesk ? `${cleanSku}__${cleanDesk}` : cleanSku;
}

function parseMasterSkuNumeric(val) {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  const cleaned = String(val).trim().replace(/,/g, '.').replace(/[^0-9.-]/g, '');
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : 0;
}

/**
 * Menghitung CBM (m³) dari dimensi dalam satuan sentimeter (cm).
 * Formula: (Length cm × Width cm × Height cm) / 1.000.000
 */
function calculateSkuCbmFromCm(lengthCm, widthCm, heightCm, fallbackCbm = 0) {
  const l = parseMasterSkuNumeric(lengthCm);
  const w = parseMasterSkuNumeric(widthCm);
  const h = parseMasterSkuNumeric(heightCm);
  if (l > 0 && w > 0 && h > 0) {
    return Number(((l * w * h) / 1000000).toFixed(6));
  }
  const fb = parseMasterSkuNumeric(fallbackCbm);
  return fb > 0 ? Number(fb.toFixed(6)) : 0;
}

function formatCbmDisplay(cbmValue) {
  const num = parseMasterSkuNumeric(cbmValue);
  if (num <= 0) return '0';
  return num.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 6 });
}

function resolveDefaultDeskripsiRules(skuRules, existingDesc = '') {
  const cleanRule = String(skuRules || '').trim().toUpperCase();
  const cleanDesc = String(existingDesc || '').trim();
  if (cleanDesc) return cleanDesc;
  if (cleanRule === 'FEFO') return 'First Expired First Out';
  if (cleanRule === 'FIFO') return 'First In First Out';
  if (cleanRule === 'LIFO') return 'Last In First Out';
  return cleanDesc || '-';
}

function normalizeSingleMasterSkuRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const kodeSku = String(
    raw.kodeSku ??
    raw['Kode SKU'] ??
    raw['KODE SKU'] ??
    raw.Kode_SKU ??
    raw.sku ??
    raw.SKU ??
    ''
  ).trim().toUpperCase();

  if (!kodeSku) return null;

  const skuDeskripsi = String(
    raw.skuDeskripsi ??
    raw['SKU Deksripsi'] ??
    raw['SKU Deskripsi'] ??
    raw.SKU_Deskripsi ??
    raw.SKU_Deksripsi ??
    raw.deskripsi ??
    raw.namaBarang ??
    raw.nama ??
    ''
  ).trim();

  const skuVarian = String(
    raw.skuVarian ??
    raw['SKU Varian'] ??
    raw.SKU_Varian ??
    raw.varian ??
    ''
  ).trim();

  const rawStatus = String(raw.status ?? raw['Status'] ?? 'Active').trim();
  const status = /^inactive|nonaktif|non-aktif|mati$/i.test(rawStatus) ? 'Inactive' : 'Active';

  const grossWeightGr = parseMasterSkuNumeric(
    raw.grossWeightGr ?? raw['Gross Weight (gr)'] ?? raw.Gross_Weight ?? raw.grossWeight ?? 0
  );
  const netWeightGr = parseMasterSkuNumeric(
    raw.netWeightGr ?? raw['Net Weight (gr)'] ?? raw.Net_Weight ?? raw.netWeight ?? 0
  );
  const lengthCm = parseMasterSkuNumeric(
    raw.lengthCm ?? raw['Length (cm)'] ?? raw.Length_cm ?? raw.length ?? 0
  );
  const widthCm = parseMasterSkuNumeric(
    raw.widthCm ?? raw['Width (cm)'] ?? raw.Width_cm ?? raw.width ?? 0
  );
  const heightCm = parseMasterSkuNumeric(
    raw.heightCm ?? raw['Height (cm)'] ?? raw.Height_cm ?? raw.height ?? 0
  );

  const skuRules = String(
    raw.skuRules ?? raw['SKU Rules'] ?? raw.SKU_Rules ?? 'FEFO'
  ).trim().toUpperCase() || 'FEFO';

  const deskripsiRules = resolveDefaultDeskripsiRules(
    skuRules,
    raw.deskripsiRules ?? raw['Deskripsi Rules'] ?? raw.Deskripsi_Rules ?? ''
  );

  const rawCbm = raw.cbmM3 ?? raw['CBM (m³)'] ?? raw['CBM (m3)'] ?? raw.CBM ?? 0;
  const cbmM3 = calculateSkuCbmFromCm(lengthCm, widthCm, heightCm, rawCbm);

  return {
    id: raw.id || sanitizeSkuFirebaseKey(kodeSku, skuDeskripsi),
    kodeSku,
    skuDeskripsi,
    skuVarian,
    status,
    grossWeightGr,
    netWeightGr,
    lengthCm,
    widthCm,
    heightCm,
    skuRules,
    deskripsiRules,
    cbmM3,
    updatedAtMs: Number(raw.updatedAtMs) || Date.now(),
    updatedBy: String(raw.updatedBy || '')
  };
}

function normalizeMasterSkuArray(rawInput) {
  if (!rawInput) return [];
  const items = Array.isArray(rawInput)
    ? rawInput
    : (typeof rawInput === 'object' ? Object.values(rawInput) : []);

  // Deduplicate by kodeSku & skuDeskripsi: jika ditemukan duplikat, replace dengan item terbaru (baris terakhir)
  const bySkuMap = new Map();
  items.forEach(item => {
    const norm = normalizeSingleMasterSkuRecord(item);
    if (norm && norm.kodeSku) {
      const compKey = getMasterSkuCompositeKey(norm.kodeSku, norm.skuDeskripsi);
      bySkuMap.set(compKey, norm);
    }
  });

  const result = Array.from(bySkuMap.values());
  result.sort((a, b) => String(a.kodeSku).localeCompare(String(b.kodeSku), 'id-ID', { numeric: true }));
  return result;
}

const DB8_IDB_CACHE_KEY = 'db8_master_sku_v2';
const DB8_META_STORAGE_KEY = 'oxy_db8_meta_cache_v2';
let _db8LoadInFlightPromise = null;

function readDb8LocalMeta() {
  try {
    return JSON.parse(localStorage.getItem(DB8_META_STORAGE_KEY) || '{}') || { updatedAtMs: 0, totalSkus: 0, versionHash: '' };
  } catch (_e) {
    return { updatedAtMs: 0, totalSkus: 0, versionHash: '' };
  }
}

function saveDb8LocalMeta(meta) {
  try {
    safeSetItem(DB8_META_STORAGE_KEY, JSON.stringify({
      updatedAtMs: Number(meta && meta.updatedAtMs) || 0,
      totalSkus: Number(meta && meta.totalSkus) || 0,
      versionHash: String((meta && meta.versionHash) || ''),
      lastCheckedAtMs: Number(meta && meta.lastCheckedAtMs) || Date.now()
    }));
  } catch (_e) {}
}

function computeMasterSkuVersionHash(list) {
  const arr = Array.isArray(list) ? list : [];
  let h = 2166136261;
  for (let i = 0; i < arr.length; i++) {
    const it = arr[i];
    if (!it) continue;
    const s = `${it.id || ''}|${it.kodeSku || ''}|${it.updatedAtMs || 0}|${it.cbmM3 || it.cbm || 0}|${it.status || ''}`;
    for (let j = 0; j < s.length; j++) {
      h ^= s.charCodeAt(j);
      h = Math.imul(h, 16777619);
    }
  }
  return `${arr.length}_${(h >>> 0).toString(16)}`;
}

async function readMasterSkuCacheFromIDBOrMigrate() {
  if (typeof readAppCacheFromIDB === 'function') {
    const idbData = await readAppCacheFromIDB(DB8_IDB_CACHE_KEY).catch(() => null);
    if (Array.isArray(idbData) && idbData.length > 0) {
      // Pastikan key lama >800KB di localStorage tidak membebani kuota 5MB
      try { localStorage.removeItem(MASTER_SKU_STORAGE_KEY); } catch (_e) {}
      return idbData;
    }
  }
  // Migrasi satu kali dari localStorage lama -> IndexedDB lalu bersihkan localStorage
  try {
    const raw = localStorage.getItem(MASTER_SKU_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        if (typeof writeAppCacheToIDB === 'function') {
          const ok = await writeAppCacheToIDB(DB8_IDB_CACHE_KEY, parsed).catch(() => false);
          if (ok) {
            try { localStorage.removeItem(MASTER_SKU_STORAGE_KEY); } catch (_e) {}
          }
        }
        return parsed;
      }
    }
  } catch (_e) {}
  return [];
}

function saveMasterSkuToLocalCache(list) {
  const normalized = normalizeMasterSkuArray(list);
  masterSkuRecords = normalized;
  if (typeof window !== 'undefined') {
    window.masterSkuRecords = masterSkuRecords;
  }
  if (typeof writeAppCacheToIDB === 'function') {
    writeAppCacheToIDB(DB8_IDB_CACHE_KEY, normalized).then((ok) => {
      if (ok) {
        try { localStorage.removeItem(MASTER_SKU_STORAGE_KEY); } catch (_e) {}
      }
    }).catch(() => {});
  } else {
    try { safeSetItem(MASTER_SKU_STORAGE_KEY, JSON.stringify(normalized)); } catch (e) {}
  }
  const prevMeta = readDb8LocalMeta();
  saveDb8LocalMeta({
    ...prevMeta,
    totalSkus: normalized.length,
    versionHash: computeMasterSkuVersionHash(normalized),
    lastCheckedAtMs: prevMeta.lastCheckedAtMs || Date.now()
  });
  updateMasterSkuBadgeCount();
  return normalized;
}

function updateMasterSkuBadgeCount() {
  const count = Array.isArray(masterSkuRecords) ? masterSkuRecords.length : 0;
  const navBadge = getEl('navBadgeMasterSku');
  if (navBadge) {
    navBadge.textContent = count.toLocaleString('id-ID');
  }
  const db8Badge = getEl('cloudDb8CountBadge');
  if (db8Badge) {
    db8Badge.textContent = `${count.toLocaleString('id-ID')} SKU`;
  }
}

async function loadMasterSkuFromDB8(forceRemote = false, options = {}) {
  if (_db8LoadInFlightPromise && !forceRemote) {
    return _db8LoadInFlightPromise;
  }
  const runPromise = (async () => {
    const urls = typeof getMultiDbUrls === 'function' ? getMultiDbUrls() : {};
    const hasMysql = typeof isMysqlMode !== 'undefined' && isMysqlMode;
    const db8Url = cleanFirebaseUrl(
      urls.db8 !== undefined
        ? urls.db8
        : (hasMysql ? '' : ((typeof DEFAULT_MULTI_DB_URLS === 'object' && DEFAULT_MULTI_DB_URLS ? DEFAULT_MULTI_DB_URLS.db8 : '') || ''))
    );

    const localMeta = readDb8LocalMeta();
    let hasLocalCache = Array.isArray(masterSkuRecords) && masterSkuRecords.length > 0;

    // 1. Hydrate instan dari cache lokal (IDB / localStorage)
    if (!forceRemote || !hasLocalCache) {
      try {
        const cached = await readMasterSkuCacheFromIDBOrMigrate();
        if (Array.isArray(cached) && cached.length > 0) {
          saveMasterSkuToLocalCache(cached);
          hasLocalCache = true;
          renderMasterSkuSection();
        }
      } catch (e) {}
    }

    const hintUpdatedAt = Number(options && options.remoteUpdatedAt) || 0;
    if (!forceRemote && hasLocalCache && hintUpdatedAt > 0 && hintUpdatedAt <= (localMeta.updatedAtMs || 0)) {
      return masterSkuRecords;
    }

    // 2. Cek /oxygen_bekasi/meta_db8.json ringan sebelum menarik seluruh master_sku.json
    let remoteMetaTs = hintUpdatedAt;
    let remoteMarkedCleared = false;
    if (db8Url || hasMysql) {
      try {
        const metaRes = await fetchNoCache(`${db8Url}/oxygen_bekasi/meta_db8.json`, { timeoutMs: 10000 }).catch(() => null);
        if (metaRes && metaRes.ok) {
          const metaData = await metaRes.json().catch(() => null);
          if (metaData && typeof metaData === 'object') {
            remoteMetaTs = Math.max(remoteMetaTs, Number(metaData.updatedAtMs || metaData.masterSkuUpdatedAt) || 0);
            remoteMarkedCleared = metaData.lastAction === 'CLEAR_DB8' || metaData.totalSkus === 0;
            if (remoteMarkedCleared && (remoteMetaTs >= (localMeta.updatedAtMs || 0) || forceRemote || !hasLocalCache)) {
              masterSkuRecords = [];
              if (typeof window !== 'undefined') window.masterSkuRecords = masterSkuRecords;
              try { localStorage.removeItem(MASTER_SKU_STORAGE_KEY); } catch (_e) {}
              safeSetItem('oxy_db8_cleared_v154', '1');
              if (typeof deleteAppCacheFromIDB === 'function') {
                await deleteAppCacheFromIDB(DB8_IDB_CACHE_KEY).catch(() => null);
              }
              saveDb8LocalMeta({
                updatedAtMs: remoteMetaTs || Date.now(),
                totalSkus: 0,
                versionHash: '0_0',
                lastCheckedAtMs: Date.now()
              });
              if (typeof localCloudMeta === 'object' && localCloudMeta) {
                localCloudMeta.masterSkuUpdatedAt = Math.max(Number(localCloudMeta.masterSkuUpdatedAt) || 0, remoteMetaTs);
                if (typeof saveLocalCloudMeta === 'function') saveLocalCloudMeta();
              }
              updateMasterSkuBadgeCount();
              renderMasterSkuSection();
              return masterSkuRecords;
            }
            const remoteHash = String(metaData.versionHash || '');
            const hashMatches = Boolean(remoteHash && localMeta.versionHash && remoteHash === localMeta.versionHash);
            if (!forceRemote && hasLocalCache && ((remoteMetaTs > 0 && remoteMetaTs <= (localMeta.updatedAtMs || 0)) || hashMatches)) {
              saveDb8LocalMeta({
                updatedAtMs: Math.max(localMeta.updatedAtMs || 0, remoteMetaTs),
                totalSkus: masterSkuRecords.length,
                versionHash: localMeta.versionHash || remoteHash,
                lastCheckedAtMs: Date.now()
              });
              return masterSkuRecords;
            }
          }
        }
      } catch (_mErr) {}
    }

    // 3. Tarik data dari MySQL compat (/oxygen_bekasi/master_sku.json) jika cache lokal belum ada / meta lebih baru / forceRemote === true
    if (db8Url || hasMysql) {
      try {
        const res = await fetchNoCache(`${db8Url}/oxygen_bekasi/master_sku.json`, { timeoutMs: 30000 }).catch(() => null);
        if (res && res.ok) {
          const remoteData = await res.json().catch(() => null);
          if (remoteData === null || (Array.isArray(remoteData) && remoteData.length === 0 && remoteMarkedCleared)) {
            masterSkuRecords = [];
            if (typeof window !== 'undefined') window.masterSkuRecords = masterSkuRecords;
            safeSetItem('oxy_db8_cleared_v154', '1');
            try { localStorage.removeItem(MASTER_SKU_STORAGE_KEY); } catch (_e) {}
            if (typeof deleteAppCacheFromIDB === 'function') {
              await deleteAppCacheFromIDB(DB8_IDB_CACHE_KEY).catch(() => null);
            }
            saveDb8LocalMeta({
              updatedAtMs: Math.max(remoteMetaTs, Date.now()),
              totalSkus: 0,
              versionHash: '0_0',
              lastCheckedAtMs: Date.now()
            });
            updateMasterSkuBadgeCount();
            renderMasterSkuSection();
            return masterSkuRecords;
          }
          if (remoteData && typeof remoteData === 'object') {
            const remoteList = normalizeMasterSkuArray(remoteData);
            if (remoteList.length > 0) {
              localStorage.removeItem('oxy_db8_cleared_v154');
              const normSaved = saveMasterSkuToLocalCache(remoteList);
              const finalTs = Math.max(remoteMetaTs, Date.now());
              saveDb8LocalMeta({
                updatedAtMs: finalTs,
                totalSkus: normSaved.length,
                versionHash: computeMasterSkuVersionHash(normSaved),
                lastCheckedAtMs: Date.now()
              });
              if (typeof localCloudMeta === 'object' && localCloudMeta) {
                localCloudMeta.masterSkuUpdatedAt = Math.max(Number(localCloudMeta.masterSkuUpdatedAt) || 0, finalTs);
                if (typeof saveLocalCloudMeta === 'function') saveLocalCloudMeta();
              }
              renderMasterSkuSection();
              return masterSkuRecords;
            }
          }
        }
      } catch (err) {
        console.warn('Gagal memuat Master SKU dari DB 8:', err);
      }
    }

    // 4. Fallback ke seed bawaan (/master-sku-seed.json) hanya jika DB 8 benar-benar fresh (bukan CLEAR_DB8)
    const wasCleared = remoteMarkedCleared || localStorage.getItem('oxy_db8_cleared_v154') === '1';
    if ((!masterSkuRecords || masterSkuRecords.length === 0) && !wasCleared && typeof fetch === 'function') {
      try {
        const seedRes = await fetch('/master-sku-seed.json', { cache: 'no-store' }).catch(() => null);
        if (seedRes && seedRes.ok) {
          const seedData = await seedRes.json();
          if (Array.isArray(seedData) && seedData.length > 0) {
            saveMasterSkuToLocalCache(seedData);
            renderMasterSkuSection();
            pushBulkMasterSkuToDB8(masterSkuRecords, 'INITIAL_SEED').catch(() => null);
          }
        }
      } catch (e) {}
    }

    renderMasterSkuSection();
    return masterSkuRecords;
  })();

  if (!forceRemote) _db8LoadInFlightPromise = runPromise;
  try {
    return await runPromise;
  } finally {
    if (!forceRemote) _db8LoadInFlightPromise = null;
  }
}

async function pushBulkMasterSkuToDB8(skuList, actionLabelOrOpts = 'BULK_UPLOAD') {
  const opts = typeof actionLabelOrOpts === 'object' ? (actionLabelOrOpts || {}) : { actionLabel: String(actionLabelOrOpts || 'BULK_UPLOAD') };
  const actionLabel = opts.actionLabel || 'BULK_UPLOAD';
  const urls = typeof getMultiDbUrls === 'function' ? getMultiDbUrls() : {};
  const hasMysql = typeof isMysqlMode !== 'undefined' && isMysqlMode;
  const db8Url = cleanFirebaseUrl(
    urls.db8 !== undefined
      ? urls.db8
      : (hasMysql ? '' : ((typeof DEFAULT_MULTI_DB_URLS === 'object' && DEFAULT_MULTI_DB_URLS ? DEFAULT_MULTI_DB_URLS.db8 : '') || ''))
  );
  if (!db8Url && !hasMysql) return false;

  const prevList = Array.isArray(masterSkuRecords) ? masterSkuRecords.slice() : [];
  const prevById = new Map();
  prevList.forEach(p => { if (p && p.id) prevById.set(p.id, p); });

  const normalizedList = [];
  const nextIds = new Set();
  const nowTs = Date.now();
  (skuList || []).forEach(item => {
    const norm = normalizeSingleMasterSkuRecord(item);
    if (norm && norm.id) {
      normalizedList.push(norm);
      nextIds.add(norm.id);
    }
  });

  // Hitung Delta Diff agar update/upload parsial hanya mengirim item SKU yang berubah/baru/terhapus
  const changedItems = [];
  const deletedIds = [];

  for (const norm of normalizedList) {
    const oldItem = prevById.get(norm.id);
    const sameCore = oldItem &&
      oldItem.skuDeskripsi === norm.skuDeskripsi &&
      String(oldItem.skuVarian || '') === String(norm.skuVarian || '') &&
      String(oldItem.status || '') === String(norm.status || '') &&
      Number(oldItem.grossWeightGr || 0) === Number(norm.grossWeightGr || 0) &&
      Number(oldItem.netWeightGr || 0) === Number(norm.netWeightGr || 0) &&
      Number(oldItem.lengthCm || 0) === Number(norm.lengthCm || 0) &&
      Number(oldItem.widthCm || 0) === Number(norm.widthCm || 0) &&
      Number(oldItem.heightCm || 0) === Number(norm.heightCm || 0) &&
      String(oldItem.skuRules || '') === String(norm.skuRules || '') &&
      String(oldItem.deskripsiRules || '') === String(norm.deskripsiRules || '') &&
      Number(oldItem.cbmM3 || 0) === Number(norm.cbmM3 || 0) &&
      Number(oldItem.updatedAtMs || 0) === Number(norm.updatedAtMs || 0);
    if (!sameCore || opts.forceFullOverwrite) {
      changedItems.push({ ...norm, updatedAtMs: nowTs });
    }
  }
  prevById.forEach((_, oldId) => {
    if (!nextIds.has(oldId)) {
      deletedIds.push(oldId);
    }
  });

  const versionHash = computeMasterSkuVersionHash(normalizedList);
  saveDb8LocalMeta({
    updatedAtMs: nowTs,
    totalSkus: normalizedList.length,
    versionHash,
    lastCheckedAtMs: nowTs
  });
  if (typeof localCloudMeta === 'object' && localCloudMeta) {
    localCloudMeta.masterSkuUpdatedAt = Math.max(Number(localCloudMeta.masterSkuUpdatedAt) || 0, nowTs);
    if (typeof saveLocalCloudMeta === 'function') saveLocalCloudMeta();
  }

  const writeRequests = [];
  const payloadItems = (opts.forceFullOverwrite || prevList.length === 0) ? normalizedList : changedItems;
  if (payloadItems.length > 0) {
    writeRequests.push(
      fetchNoCache(`${db8Url}/oxygen_bekasi/master_sku.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadItems),
        timeoutMs: 60000
      })
    );
  }
  if (deletedIds.length > 0) {
    deletedIds.forEach(delId => {
      writeRequests.push(
        fetchNoCache(`${db8Url}/oxygen_bekasi/master_sku/${encodeURIComponent(delId)}.json`, {
          method: 'DELETE'
        }).catch(() => null)
      );
    });
  }

  writeRequests.push(
    fetchNoCache(`${db8Url}/oxygen_bekasi/meta_db8.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        masterSkuUpdatedAt: nowTs,
        updatedAtMs: nowTs,
        totalSkus: normalizedList.length,
        versionHash,
        lastAction: actionLabel
      })
    }).catch(() => null)
  );

  await Promise.all(writeRequests);

  if (typeof updateCloudMeta === 'function') {
    await updateCloudMeta({ masterSkuUpdatedAt: nowTs, lastAction: 'MASTER_SKU_UPDATE' }).catch(() => null);
  }
  return true;
}

async function upsertSingleMasterSkuToDB8(rawRecord) {
  const norm = normalizeSingleMasterSkuRecord(rawRecord);
  if (!norm || !norm.kodeSku) {
    throw new Error('Kode SKU wajib diisi!');
  }

  const nowTs = Date.now();
  norm.updatedAtMs = nowTs;
  norm.updatedBy = currentUser ? (currentUser.fullName || currentUser.username) : 'Sistem';

  const currentList = Array.isArray(masterSkuRecords) ? masterSkuRecords.slice() : [];
  const compKey = getMasterSkuCompositeKey(norm.kodeSku, norm.skuDeskripsi);
  const existingIdx = currentList.findIndex(
    x => getMasterSkuCompositeKey(x.kodeSku, x.skuDeskripsi) === compKey
  );
  const isReplaced = existingIdx >= 0;

  if (isReplaced) {
    currentList[existingIdx] = norm;
  } else {
    currentList.push(norm);
  }

  localStorage.removeItem('oxy_db8_cleared_v154');
  saveMasterSkuToLocalCache(currentList);
  renderMasterSkuSection();

  const versionHash = computeMasterSkuVersionHash(masterSkuRecords);
  saveDb8LocalMeta({ updatedAtMs: nowTs, totalSkus: masterSkuRecords.length, versionHash, lastCheckedAtMs: nowTs });
  if (typeof localCloudMeta === 'object' && localCloudMeta) {
    localCloudMeta.masterSkuUpdatedAt = Math.max(Number(localCloudMeta.masterSkuUpdatedAt) || 0, nowTs);
    if (typeof saveLocalCloudMeta === 'function') saveLocalCloudMeta();
  }

  const urls = typeof getMultiDbUrls === 'function' ? getMultiDbUrls() : {};
  const hasMysql = typeof isMysqlMode !== 'undefined' && isMysqlMode;
  const db8Url = cleanFirebaseUrl(
    urls.db8 !== undefined
      ? urls.db8
      : (hasMysql ? '' : ((typeof DEFAULT_MULTI_DB_URLS === 'object' && DEFAULT_MULTI_DB_URLS ? DEFAULT_MULTI_DB_URLS.db8 : '') || ''))
  );

  if (db8Url || hasMysql) {
    await Promise.all([
      fetchNoCache(`${db8Url}/oxygen_bekasi/master_sku/${encodeURIComponent(norm.id)}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(norm)
      }),
      fetchNoCache(`${db8Url}/oxygen_bekasi/meta_db8.json`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          masterSkuUpdatedAt: nowTs,
          updatedAtMs: nowTs,
          totalSkus: masterSkuRecords.length,
          versionHash,
          lastAction: isReplaced ? 'REPLACE_SKU' : 'CREATE_SKU',
          lastSku: norm.kodeSku
        })
      }).catch(() => null)
    ]);

    if (typeof updateCloudMeta === 'function') {
      await updateCloudMeta({ masterSkuUpdatedAt: nowTs, lastAction: 'MASTER_SKU_UPDATE' }).catch(() => null);
    }
  }

  return { record: norm, isReplaced };
}

async function deleteMasterSkuFromDB8(kodeSku, skuDeskripsi = '') {
  if (typeof canCurrentUserManageMasterSku === 'function' && !canCurrentUserManageMasterSku()) {
    alert('Akses Ditolak: Anda tidak memiliki izin mengelola Master SKU.');
    return false;
  }
  const cleanCode = String(kodeSku || '').trim().toUpperCase();
  const cleanDesk = String(skuDeskripsi || '').trim().toUpperCase();
  if (!cleanCode) return false;

  const targetKey = cleanDesk ? `${cleanCode}__${cleanDesk}` : '';
  const existing = (masterSkuRecords || []).find(x => {
    const k = getMasterSkuCompositeKey(x.kodeSku, x.skuDeskripsi);
    return targetKey ? k === targetKey : String(x.kodeSku || '').trim().toUpperCase() === cleanCode;
  });
  if (!existing) return false;

  const confirmed = await showCustomConfirm({
    title: 'Hapus Master SKU',
    message: `Yakin ingin menghapus SKU "${existing.kodeSku}" (${existing.skuDeskripsi || '-'}) dari Master SKU (DB 8)?`,
    confirmText: 'Ya, Hapus SKU',
    cancelText: 'Batal',
    isDanger: true
  });
  if (!confirmed) return false;

  const keyId = existing.id || sanitizeSkuFirebaseKey(existing.kodeSku, existing.skuDeskripsi);
  const nextList = (masterSkuRecords || []).filter(x => {
    if (targetKey) {
      return getMasterSkuCompositeKey(x.kodeSku, x.skuDeskripsi) !== targetKey;
    }
    return String(x.kodeSku || '').trim().toUpperCase() !== cleanCode;
  });
  saveMasterSkuToLocalCache(nextList);
  renderMasterSkuSection();

  const nowTs = Date.now();
  const versionHash = computeMasterSkuVersionHash(masterSkuRecords);
  saveDb8LocalMeta({ updatedAtMs: nowTs, totalSkus: masterSkuRecords.length, versionHash, lastCheckedAtMs: nowTs });
  if (typeof localCloudMeta === 'object' && localCloudMeta) {
    localCloudMeta.masterSkuUpdatedAt = Math.max(Number(localCloudMeta.masterSkuUpdatedAt) || 0, nowTs);
    if (typeof saveLocalCloudMeta === 'function') saveLocalCloudMeta();
  }

  const urls = typeof getMultiDbUrls === 'function' ? getMultiDbUrls() : {};
  const hasMysql = typeof isMysqlMode !== 'undefined' && isMysqlMode;
  const db8Url = cleanFirebaseUrl(
    urls.db8 !== undefined
      ? urls.db8
      : (hasMysql ? '' : ((typeof DEFAULT_MULTI_DB_URLS === 'object' && DEFAULT_MULTI_DB_URLS ? DEFAULT_MULTI_DB_URLS.db8 : '') || ''))
  );

  if (db8Url || hasMysql) {
    await Promise.all([
      fetchNoCache(`${db8Url}/oxygen_bekasi/master_sku/${encodeURIComponent(keyId)}.json`, {
        method: 'DELETE'
      }).catch(() => null),
      fetchNoCache(`${db8Url}/oxygen_bekasi/meta_db8.json`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          masterSkuUpdatedAt: nowTs,
          updatedAtMs: nowTs,
          totalSkus: masterSkuRecords.length,
          versionHash,
          lastAction: 'DELETE_SKU',
          lastSku: cleanCode
        })
      }).catch(() => null)
    ]);
    if (typeof updateCloudMeta === 'function') {
      await updateCloudMeta({ masterSkuUpdatedAt: nowTs, lastAction: 'MASTER_SKU_DELETE' }).catch(() => null);
    }
  }

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'DELETE_MASTER_SKU',
      title: 'Hapus Master SKU',
      message: `SKU "${existing.kodeSku}" (${existing.skuDeskripsi || '-'}) dihapus dari Master SKU DB 8.`,
      icon: 'fa-box-open',
      badgeClass: 'bg-rose-100 text-rose-800'
    });
  }

  if (typeof showCustomToast === 'function') {
    showCustomToast(`Master SKU "${existing.kodeSku}" berhasil dihapus.`, true);
  }
  return true;
}

// ============================================================================
// FILTERING, PENCARIAN & RENDER TABEL MASTER SKU
// ============================================================================
function getFilteredMasterSkuRecords() {
  const list = Array.isArray(masterSkuRecords) ? masterSkuRecords : [];
  const searchEl = getEl('masterSkuSearchInput');
  const statusEl = getEl('masterSkuStatusFilter');
  const rulesEl = getEl('masterSkuRulesFilter');
  const cbmEl = getEl('masterSkuCbmFilter');

  const q = searchEl ? String(searchEl.value || '').trim().toLowerCase() : '';
  const statusFilter = statusEl ? statusEl.value : 'ALL';
  const rulesFilter = rulesEl ? rulesEl.value : 'ALL';
  const cbmFilter = cbmEl ? cbmEl.value : 'ALL';

  return list.filter(item => {
    if (!item) return false;
    if (statusFilter !== 'ALL' && String(item.status || '').toLowerCase() !== statusFilter.toLowerCase()) {
      return false;
    }
    if (rulesFilter !== 'ALL' && String(item.skuRules || '').toUpperCase() !== rulesFilter.toUpperCase()) {
      return false;
    }
    if (cbmFilter === 'WITH_CBM' && !(Number(item.cbmM3) > 0)) {
      return false;
    }
    if (cbmFilter === 'NO_CBM' && Number(item.cbmM3) > 0) {
      return false;
    }
    if (q) {
      const hay = `${item.kodeSku || ''} ${item.skuDeskripsi || ''} ${item.skuVarian || ''} ${item.skuRules || ''} ${item.deskripsiRules || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function handleMasterSkuFilterChange(resetPage = true) {
  if (resetPage) masterSkuCurrentPage = 1;
  const pageSizeEl = getEl('masterSkuPageSizeSelect');
  if (pageSizeEl) {
    const val = pageSizeEl.value;
    masterSkuPageSize = val === 'ALL' ? 999999 : (parseInt(val, 10) || 500);
  }
  renderMasterSkuSection();
}

function resetMasterSkuFilters() {
  const searchEl = getEl('masterSkuSearchInput');
  const statusEl = getEl('masterSkuStatusFilter');
  const rulesEl = getEl('masterSkuRulesFilter');
  const cbmEl = getEl('masterSkuCbmFilter');
  const pageSizeEl = getEl('masterSkuPageSizeSelect');
  if (searchEl) searchEl.value = '';
  if (statusEl) statusEl.value = 'ALL';
  if (rulesEl) rulesEl.value = 'ALL';
  if (cbmEl) cbmEl.value = 'ALL';
  if (pageSizeEl) pageSizeEl.value = '500';
  masterSkuPageSize = 500;
  masterSkuCurrentPage = 1;
  renderMasterSkuSection();
}

function applyMasterSkuSummaryFilter(type) {
  const statusFilter = getEl('masterSkuStatusFilter');
  const rulesFilter = getEl('masterSkuRulesFilter');
  const cbmFilter = getEl('masterSkuCbmFilter');
  const searchInput = getEl('masterSkuSearchInput');

  if (type === 'ALL') {
    if (statusFilter) statusFilter.value = 'ALL';
    if (rulesFilter) rulesFilter.value = 'ALL';
    if (cbmFilter) cbmFilter.value = 'ALL';
    if (searchInput) searchInput.value = '';
  } else if (type === 'ACTIVE') {
    if (statusFilter) statusFilter.value = 'Active';
    if (rulesFilter) rulesFilter.value = 'ALL';
    if (cbmFilter) cbmFilter.value = 'ALL';
  } else if (type === 'RULES') {
    if (rulesFilter) {
      rulesFilter.value = rulesFilter.value === 'FEFO' ? 'FIFO' : 'FEFO';
    }
  } else if (type === 'WITH_CBM') {
    if (cbmFilter) cbmFilter.value = 'WITH_CBM';
  }
  handleMasterSkuFilterChange(true);
}

function changeMasterSkuPage(delta) {
  const filtered = getFilteredMasterSkuRecords();
  const totalPages = Math.max(1, Math.ceil(filtered.length / masterSkuPageSize));
  const next = Math.min(totalPages, Math.max(1, masterSkuCurrentPage + delta));
  if (next !== masterSkuCurrentPage) {
    masterSkuCurrentPage = next;
    renderMasterSkuSection();
  }
}

function renderMasterSkuSection() {
  updateMasterSkuBadgeCount();
  const tbody = getEl('masterSkuTableBody');
  if (!tbody) return;

  const allList = Array.isArray(masterSkuRecords) ? masterSkuRecords : [];
  const activeCount = allList.filter(x => String(x.status || '').toLowerCase() === 'active').length;
  const fefoCount = allList.filter(x => String(x.skuRules || '').toUpperCase() === 'FEFO').length;
  const fifoCount = allList.filter(x => String(x.skuRules || '').toUpperCase() === 'FIFO').length;
  const withCbmCount = allList.filter(x => Number(x.cbmM3) > 0).length;

  const setStat = (id, val) => {
    const els = document.querySelectorAll(`.${id}, #${id}`);
    if (els && els.length > 0) {
      els.forEach(el => { el.textContent = val; });
    } else {
      const el = getEl(id);
      if (el) el.textContent = val;
    }
  };
  setStat('statMasterSkuTotal', allList.length.toLocaleString('id-ID'));
  setStat('statMasterSkuActive', activeCount.toLocaleString('id-ID'));
  setStat('statMasterSkuFefoFifo', `${fefoCount.toLocaleString('id-ID')} / ${fifoCount.toLocaleString('id-ID')}`);
  setStat('statMasterSkuWithCbm', withCbmCount.toLocaleString('id-ID'));

  const filtered = getFilteredMasterSkuRecords();
  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / masterSkuPageSize));
  if (masterSkuCurrentPage > totalPages) masterSkuCurrentPage = totalPages;
  if (masterSkuCurrentPage < 1) masterSkuCurrentPage = 1;

  const startIndex = (masterSkuCurrentPage - 1) * masterSkuPageSize;
  const pageItems = filtered.slice(startIndex, startIndex + masterSkuPageSize);

  const infoEl = getEl('masterSkuPaginationInfo');
  if (infoEl) {
    if (totalItems === 0) {
      infoEl.textContent = 'Menampilkan 0 SKU';
    } else {
      const endNum = Math.min(totalItems, startIndex + pageItems.length);
      infoEl.textContent = `Menampilkan ${(startIndex + 1).toLocaleString('id-ID')}–${endNum.toLocaleString('id-ID')} dari ${totalItems.toLocaleString('id-ID')} SKU`;
    }
  }

  const pageLabelEl = getEl('masterSkuPageIndicator');
  if (pageLabelEl) {
    pageLabelEl.textContent = `Hal ${masterSkuCurrentPage} / ${totalPages}`;
  }

  const prevBtn = getEl('btnMasterSkuPrevPage');
  const nextBtn = getEl('btnMasterSkuNextPage');
  if (prevBtn) prevBtn.disabled = masterSkuCurrentPage <= 1;
  if (nextBtn) nextBtn.disabled = masterSkuCurrentPage >= totalPages;

  if (pageItems.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="13" class="py-10 px-4 text-center text-slate-400">
          <div class="flex flex-col items-center justify-center gap-2">
            <div class="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center text-xl">
              <i class="fa-solid fa-boxes-packing"></i>
            </div>
            <p class="font-bold text-xs text-slate-600">Tidak ada data Master SKU yang sesuai filter pencarian.</p>
            <p class="text-[11px] text-slate-400">Gunakan tombol <strong>+ Input Manual SKU</strong> atau <strong>Upload Excel</strong> untuk menambahkan SKU baru.</p>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = pageItems.map((item, idx) => {
    const rowNo = startIndex + idx + 1;
    const isActive = String(item.status || '').toLowerCase() === 'active';
    const isFefo = String(item.skuRules || '').toUpperCase() === 'FEFO';
    const cbmVal = Number(item.cbmM3) || 0;
    const safeSkuAttr = skuEscapeJsAttr(item.kodeSku || '');
    const safeDeskAttr = skuEscapeJsAttr(item.skuDeskripsi || '');

    return `
      <tr class="hover:bg-sky-50/50 transition border-b border-slate-100 last:border-b-0 text-[11px]">
        <td class="py-2 px-2 text-center font-bold text-slate-400">${rowNo}</td>
        <td class="py-2 px-2 font-extrabold text-[#1d236e] whitespace-nowrap">
          <span class="inline-flex items-center gap-1 bg-indigo-50 border border-indigo-200/80 px-2 py-0.5 rounded text-[10.5px] font-mono">
            <i class="fa-solid fa-barcode text-[#0077d8] text-[9.5px]"></i>
            <span>${skuEscapeHtml(item.kodeSku || '-')}</span>
          </span>
        </td>
        <td class="py-2 px-2.5 font-bold text-slate-800 min-w-[180px] max-w-[260px]">
          <div class="leading-tight break-words line-clamp-2" title="${skuEscapeHtml(item.skuDeskripsi || '-')}">${skuEscapeHtml(item.skuDeskripsi || '-')}</div>
        </td>
        <td class="py-2 px-2 text-slate-600 font-semibold whitespace-nowrap">${skuEscapeHtml(item.skuVarian || '-')}</td>
        <td class="py-2 px-2 text-center whitespace-nowrap">
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase ${
            isActive
              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
              : 'bg-slate-200 text-slate-600 border border-slate-300'
          }">
            <span class="w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-slate-400'}"></span>
            <span>${skuEscapeHtml(item.status || 'Active')}</span>
          </span>
        </td>
        <td class="py-2 px-2 text-right font-semibold text-slate-700 whitespace-nowrap">${Number(item.grossWeightGr || 0).toLocaleString('id-ID')}</td>
        <td class="py-2 px-2 text-right font-semibold text-slate-700 whitespace-nowrap">${Number(item.netWeightGr || 0).toLocaleString('id-ID')}</td>
        <td class="py-2 px-2 text-right font-semibold text-slate-700 whitespace-nowrap">${Number(item.lengthCm || 0).toLocaleString('id-ID')}</td>
        <td class="py-2 px-2 text-right font-semibold text-slate-700 whitespace-nowrap">${Number(item.widthCm || 0).toLocaleString('id-ID')}</td>
        <td class="py-2 px-2 text-right font-semibold text-slate-700 whitespace-nowrap">${Number(item.heightCm || 0).toLocaleString('id-ID')}</td>
        <td class="py-2 px-2 text-center whitespace-nowrap">
          <span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
            isFefo
              ? 'bg-amber-100 text-amber-800 border border-amber-300'
              : 'bg-sky-100 text-sky-800 border border-sky-300'
          }">${skuEscapeHtml(item.skuRules || 'FEFO')}</span>
        </td>
        <td class="py-2 px-2 text-right whitespace-nowrap">
          <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-extrabold text-[10.5px] ${
            cbmVal > 0
              ? 'bg-teal-50 text-teal-800 border border-teal-200'
              : 'bg-slate-100 text-slate-400'
          }">
            <i class="fa-solid fa-cube text-[8.5px] ${cbmVal > 0 ? 'text-teal-600' : 'text-slate-400'}"></i>
            <span>${formatCbmDisplay(cbmVal)}</span>
          </span>
        </td>
        <td class="py-2 px-2 text-center whitespace-nowrap">
          <div class="inline-flex items-center gap-1">
            <button type="button" onclick="openMasterSkuFormModal('${safeSkuAttr}', '${safeDeskAttr}')"
              class="px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#0077d8] border border-sky-200 font-bold text-[11px] transition cursor-pointer"
              title="Edit SKU ${skuEscapeHtml(item.kodeSku)}">
              <i class="fa-solid fa-pen-to-square"></i>
            </button>
            <button type="button" onclick="deleteMasterSkuFromDB8('${safeSkuAttr}', '${safeDeskAttr}')"
              class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-bold text-[11px] transition cursor-pointer"
              title="Hapus SKU ${skuEscapeHtml(item.kodeSku)}">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// ============================================================================
// FORM MODAL INPUT / EDIT MANUAL MASTER SKU & KALKULATOR CBM (m³)
// ============================================================================
function openMasterSkuFormModal(editKodeSku = '', editDeskripsi = '') {
  const modal = getEl('masterSkuFormModal');
  const form = getEl('formMasterSkuManual');
  if (!modal || !form) return;

  form.reset();
  const cleanTargetSku = String(editKodeSku || '').trim().toUpperCase();
  const cleanTargetDesk = String(editDeskripsi || '').trim().toLowerCase();
  const existing = cleanTargetSku
    ? (masterSkuRecords || []).find(x => {
        const matchSku = String(x.kodeSku || '').trim().toUpperCase() === cleanTargetSku;
        if (!matchSku) return false;
        if (!cleanTargetDesk) return true;
        return String(x.skuDeskripsi || '').trim().toLowerCase() === cleanTargetDesk;
      })
    : null;

  masterSkuEditOriginalKey = existing ? getMasterSkuCompositeKey(existing.kodeSku, existing.skuDeskripsi) : '';

  const titleEl = getEl('masterSkuModalTitle');
  const subtitleEl = getEl('masterSkuModalSubtitle');
  const badgeEl = getEl('masterSkuReplaceNoticeBadge');

  if (existing) {
    if (titleEl) titleEl.textContent = `Edit / Update Master SKU: ${existing.kodeSku}`;
    if (subtitleEl) subtitleEl.textContent = 'Perubahan akan langsung memperbarui data SKU di DB 8 Cloud.';
    if (badgeEl) badgeEl.classList.remove('hidden');

    getEl('inputSkuKode').value = existing.kodeSku || '';
    getEl('inputSkuDeskripsi').value = existing.skuDeskripsi || '';
    getEl('inputSkuVarian').value = existing.skuVarian || '';
    getEl('inputSkuStatus').value = existing.status || 'Active';
    getEl('inputSkuGrossWeight').value = existing.grossWeightGr || 0;
    getEl('inputSkuNetWeight').value = existing.netWeightGr || 0;
    getEl('inputSkuLength').value = existing.lengthCm || 0;
    getEl('inputSkuWidth').value = existing.widthCm || 0;
    getEl('inputSkuHeight').value = existing.heightCm || 0;
    getEl('inputSkuRules').value = existing.skuRules || 'FEFO';
    getEl('inputSkuDeskripsiRules').value = existing.deskripsiRules || resolveDefaultDeskripsiRules(existing.skuRules);
    getEl('inputSkuCbmPreview').value = formatCbmDisplay(existing.cbmM3);
  } else {
    if (titleEl) titleEl.textContent = 'Input Manual Master SKU Baru';
    if (subtitleEl) subtitleEl.textContent = 'Jika Kode SKU dan Deskripsi sudah ada di database, sistem otomatis me-replace data lama dengan data baru ini.';
    if (badgeEl) badgeEl.classList.add('hidden');

    getEl('inputSkuStatus').value = 'Active';
    getEl('inputSkuRules').value = 'FEFO';
    getEl('inputSkuDeskripsiRules').value = 'First Expired First Out';
    getEl('inputSkuGrossWeight').value = 0;
    getEl('inputSkuNetWeight').value = 0;
    getEl('inputSkuLength').value = 0;
    getEl('inputSkuWidth').value = 0;
    getEl('inputSkuHeight').value = 0;
    getEl('inputSkuCbmPreview').value = '0';
  }

  modal.classList.remove('hidden');
  modal.classList.add('flex');
  setTimeout(() => {
    const firstIn = getEl('inputSkuKode');
    if (firstIn) firstIn.focus();
  }, 50);
}

function closeMasterSkuFormModal() {
  const modal = getEl('masterSkuFormModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function handleSkuKodeLiveCheck() {
  const codeEl = getEl('inputSkuKode');
  const deskEl = getEl('inputSkuDeskripsi');
  const badgeEl = getEl('masterSkuReplaceNoticeBadge');
  if (!codeEl || !badgeEl) return;
  const cleanCode = String(codeEl.value || '').trim().toUpperCase();
  const cleanDesk = String(deskEl ? deskEl.value : '').trim().toLowerCase();
  const exists = cleanCode && cleanDesk && (masterSkuRecords || []).some(
    x => String(x.kodeSku || '').trim().toUpperCase() === cleanCode &&
         String(x.skuDeskripsi || '').trim().toLowerCase() === cleanDesk
  );
  badgeEl.classList.toggle('hidden', !exists);
}

function handleSkuRulesSelectChange() {
  const rulesEl = getEl('inputSkuRules');
  const descRulesEl = getEl('inputSkuDeskripsiRules');
  if (!rulesEl || !descRulesEl) return;
  descRulesEl.value = resolveDefaultDeskripsiRules(rulesEl.value, '');
}

function updateModalSkuCbmPreview() {
  const l = getEl('inputSkuLength') ? getEl('inputSkuLength').value : 0;
  const w = getEl('inputSkuWidth') ? getEl('inputSkuWidth').value : 0;
  const h = getEl('inputSkuHeight') ? getEl('inputSkuHeight').value : 0;
  const cbm = calculateSkuCbmFromCm(l, w, h, 0);
  const outEl = getEl('inputSkuCbmPreview');
  if (outEl) {
    const formatted = cbm > 0 ? `${cbm.toFixed(6)} m³` : '0 m³';
    if ('value' in outEl && outEl.tagName === 'INPUT') {
      outEl.value = cbm > 0 ? cbm.toFixed(6) : '0';
    } else {
      outEl.textContent = formatted;
    }
  }
}

async function handleMasterSkuFormSubmit(e) {
  e.preventDefault();
  if (typeof canCurrentUserManageMasterSku === 'function' && !canCurrentUserManageMasterSku()) {
    alert('Akses Ditolak: Anda tidak memiliki izin mengelola Master SKU.');
    return;
  }
  const kodeSku = String(getEl('inputSkuKode')?.value || '').trim().toUpperCase();
  const skuDeskripsi = String(getEl('inputSkuDeskripsi')?.value || '').trim();
  const skuVarian = String(getEl('inputSkuVarian')?.value || '').trim();
  const status = String(getEl('inputSkuStatus')?.value || 'Active').trim();
  const grossWeightGr = parseMasterSkuNumeric(getEl('inputSkuGrossWeight')?.value);
  const netWeightGr = parseMasterSkuNumeric(getEl('inputSkuNetWeight')?.value);
  const lengthCm = parseMasterSkuNumeric(getEl('inputSkuLength')?.value);
  const widthCm = parseMasterSkuNumeric(getEl('inputSkuWidth')?.value);
  const heightCm = parseMasterSkuNumeric(getEl('inputSkuHeight')?.value);
  const skuRules = String(getEl('inputSkuRules')?.value || 'FEFO').trim().toUpperCase();
  const deskripsiRules = resolveDefaultDeskripsiRules(
    skuRules,
    getEl('inputSkuDeskripsiRules')?.value
  );
  const cbmM3 = calculateSkuCbmFromCm(lengthCm, widthCm, heightCm, 0);

  if (!kodeSku) {
    alert('Kode SKU wajib diisi!');
    return;
  }
  if (!skuDeskripsi) {
    alert('SKU Deskripsi wajib diisi!');
    return;
  }

  try {
    const { record, isReplaced } = await upsertSingleMasterSkuToDB8({
      kodeSku,
      skuDeskripsi,
      skuVarian,
      status,
      grossWeightGr,
      netWeightGr,
      lengthCm,
      widthCm,
      heightCm,
      skuRules,
      deskripsiRules,
      cbmM3
    });

    closeMasterSkuFormModal();

    if (typeof pushSystemNotification === 'function') {
      pushSystemNotification({
        type: isReplaced ? 'REPLACE_MASTER_SKU' : 'CREATE_MASTER_SKU',
        title: isReplaced ? 'Replace / Update Master SKU' : 'Input Master SKU Baru',
        message: `SKU "${record.kodeSku}" (${record.skuDeskripsi}) ${isReplaced ? 'berhasil di-replace/diperbarui' : 'berhasil ditambahkan'} ke DB 8 (CBM: ${formatCbmDisplay(record.cbmM3)} m³).`,
        icon: 'fa-boxes-packing',
        badgeClass: isReplaced ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
      });
    }

    if (typeof showInteractiveActionNotification === 'function') {
      showInteractiveActionNotification({
        title: isReplaced ? 'Master SKU Berhasil Di-Replace!' : 'Master SKU Baru Berhasil Disimpan!',
        subtitle: isReplaced
          ? `Kode SKU "${record.kodeSku}" sudah ada sebelumnya dan telah digantikan (replace) dengan data terbaru.`
          : `Kode SKU "${record.kodeSku}" telah ditambahkan ke katalog aktif gudang (DB 8).`,
        badgeText: isReplaced ? 'DUPLICATE REPLACED (DB 8)' : 'NEW MASTER SKU (DB 8)',
        theme: isReplaced ? 'amber' : 'emerald',
        icon: 'fa-boxes-packing',
        details: [
          { label: 'Kode SKU', value: record.kodeSku },
          { label: 'Status & Rules', value: `${record.status} • ${record.skuRules}` },
          { label: 'SKU Deskripsi', value: record.skuDeskripsi, fullWidth: true },
          { label: 'Dimensi (P×L×T)', value: `${record.lengthCm} × ${record.widthCm} × ${record.heightCm} cm` },
          { label: 'Kalkulasi CBM (m³)', value: `${formatCbmDisplay(record.cbmM3)} m³` }
        ],
        autoCloseMs: 4200
      });
    }
  } catch (err) {
    alert('Gagal menyimpan Master SKU: ' + (err.message || err));
  }
}

// ============================================================================
// WIDGET KALKULATOR CBM CEPAT (cm -> m³) DI HALAMAN MASTER SKU
// ============================================================================
function toggleQuickCbmCalculatorPanel() {
  const panel = getEl('quickCbmCalculatorPanel');
  if (!panel) return;
  panel.classList.toggle('hidden');
}

function updateQuickCbmCalculator() {
  const l = parseMasterSkuNumeric(getEl('quickCbmLengthCm')?.value);
  const w = parseMasterSkuNumeric(getEl('quickCbmWidthCm')?.value);
  const h = parseMasterSkuNumeric(getEl('quickCbmHeightCm')?.value);
  const qty = Math.max(1, parseMasterSkuNumeric(getEl('quickCbmQtyPcs')?.value) || 1);

  const singleCbm = calculateSkuCbmFromCm(l, w, h, 0);
  const totalCbm = Number((singleCbm * qty).toFixed(6));

  const singleEl = getEl('quickCbmSingleResult');
  const totalEl = getEl('quickCbmTotalResult');
  if (singleEl) singleEl.textContent = `${formatCbmDisplay(singleCbm)} m³`;
  if (totalEl) totalEl.textContent = `${formatCbmDisplay(totalCbm)} m³`;
}

// ============================================================================
// TEMPLATE EXCEL & BULK UPLOAD MASTER SKU (AUTO-REPLACE DUPLICATE)
// ============================================================================
function downloadMasterSkuTemplateExcel() {
  if (typeof XLSX === 'undefined') {
    alert('Pustaka Excel (SheetJS) sedang dimuat. Silakan coba sesaat lagi.');
    return;
  }

  const sampleRows = [
    {
      'Kode SKU': '8997236410104',
      'SKU Deksripsi': 'Glowsophy Cica Panthenol Soothing Moisturizer Size 100ml',
      'SKU Varian': '',
      'Status': 'Active',
      'Gross Weight (gr)': 135,
      'Net Weight (gr)': 100,
      'Length (cm)': 6.5,
      'Width (cm)': 6.5,
      'Height (cm)': 7.2,
      'SKU Rules': 'FEFO',
      'Deskripsi Rules': 'First Expired First Out',
      'CBM (m³)': calculateSkuCbmFromCm(6.5, 6.5, 7.2)
    },
    {
      'Kode SKU': '8997236410081',
      'SKU Deksripsi': 'Glowsophy Watermelon Brightening Moisturizer [Size 100 ml]',
      'SKU Varian': '',
      'Status': 'Active',
      'Gross Weight (gr)': 135,
      'Net Weight (gr)': 100,
      'Length (cm)': 6.5,
      'Width (cm)': 6.5,
      'Height (cm)': 7.2,
      'SKU Rules': 'FEFO',
      'Deskripsi Rules': 'First Expired First Out',
      'CBM (m³)': calculateSkuCbmFromCm(6.5, 6.5, 7.2)
    },
    {
      'Kode SKU': '9551015111011',
      'SKU Deksripsi': 'YOU Golden Age Refining Serum',
      'SKU Varian': '',
      'Status': 'Active',
      'Gross Weight (gr)': 95,
      'Net Weight (gr)': 20,
      'Length (cm)': 4.2,
      'Width (cm)': 4.2,
      'Height (cm)': 10.5,
      'SKU Rules': 'FIFO',
      'Deskripsi Rules': 'First In First Out',
      'CBM (m³)': calculateSkuCbmFromCm(4.2, 4.2, 10.5)
    }
  ];

  const ws = XLSX.utils.json_to_sheet(sampleRows);
  ws['!cols'] = [
    { wch: 20 },
    { wch: 48 },
    { wch: 16 },
    { wch: 12 },
    { wch: 18 },
    { wch: 16 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 12 },
    { wch: 24 },
    { wch: 16 }
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'SKU LIST');
  XLSX.writeFile(wb, 'Template_Master_SKU_Oxygen_v154.xlsx');

  if (typeof showCustomToast === 'function') {
    showCustomToast('Template Excel Master SKU berhasil diunduh!', true);
  }
}

async function handleMasterSkuExcelUpload(event) {
  const inputEl = event && event.target ? event.target : null;
  if (typeof canCurrentUserManageMasterSku === 'function' && !canCurrentUserManageMasterSku()) {
    alert('Akses Ditolak: Anda tidak memiliki izin mengelola Master SKU.');
    if (inputEl) inputEl.value = '';
    return;
  }
  const file = inputEl && inputEl.files ? inputEl.files[0] : null;
  if (!file) return;

  if (typeof XLSX === 'undefined') {
    alert('Pustaka Excel belum siap. Silakan muat ulang halaman.');
    if (inputEl) inputEl.value = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = async function (e) {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: 'array' });
      const sheetName = workbook.SheetNames.includes('SKU LIST')
        ? 'SKU LIST'
        : workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

      if (!rows || rows.length === 0) {
        alert('File Excel/CSV kosong atau tidak memiliki baris data SKU!');
        if (inputEl) inputEl.value = '';
        return;
      }

      const existingMap = new Map();
      (masterSkuRecords || []).forEach(item => {
        if (item && item.kodeSku) {
          const compKey = getMasterSkuCompositeKey(item.kodeSku, item.skuDeskripsi);
          existingMap.set(compKey, item);
        }
      });

      let newCount = 0;
      let replacedCount = 0;
      let skippedCount = 0;
      const seenInFile = new Set();
      const actorName = currentUser ? (currentUser.fullName || currentUser.username) : 'Sistem';
      const nowTs = Date.now();

      rows.forEach(rawRow => {
        const norm = normalizeSingleMasterSkuRecord(rawRow);
        if (!norm || !norm.kodeSku) {
          skippedCount++;
          return;
        }
        norm.updatedAtMs = nowTs;
        norm.updatedBy = actorName;

        const compKey = getMasterSkuCompositeKey(norm.kodeSku, norm.skuDeskripsi);
        if (existingMap.has(compKey) || seenInFile.has(compKey)) {
          replacedCount++;
        } else {
          newCount++;
        }
        seenInFile.add(compKey);
        existingMap.set(compKey, norm);
      });

      const mergedList = Array.from(existingMap.values());
      localStorage.removeItem('oxy_db8_cleared_v154');
      saveMasterSkuToLocalCache(mergedList);
      renderMasterSkuSection();
      if (inputEl) inputEl.value = '';

      await pushBulkMasterSkuToDB8(masterSkuRecords, 'EXCEL_UPLOAD');

      if (typeof pushSystemNotification === 'function') {
        pushSystemNotification({
          type: 'UPLOAD_MASTER_SKU',
          title: 'Upload Excel Master SKU (DB 8)',
          message: `Upload "${file.name}" selesai: ${newCount} SKU baru ditambahkan, ${replacedCount} SKU duplikat di-replace (Total: ${masterSkuRecords.length} SKU).`,
          icon: 'fa-file-arrow-up',
          badgeClass: 'bg-emerald-100 text-emerald-800'
        });
      }

      if (typeof showInteractiveActionNotification === 'function') {
        showInteractiveActionNotification({
          title: 'Upload Master SKU Selesai!',
          subtitle: 'Data SKU dari file Excel/CSV berhasil diproses, dikalkulasi CBM (m³), dan disinkronkan ke DB 8.',
          badgeText: 'DB 8 MASTER SKU SYNCED',
          theme: 'emerald',
          icon: 'fa-file-circle-check',
          details: [
            { label: 'Nama File', value: file.name, fullWidth: true },
            { label: 'SKU Baru Ditambahkan', value: `${newCount.toLocaleString('id-ID')} SKU` },
            { label: 'SKU Duplikat (Di-Replace)', value: `${replacedCount.toLocaleString('id-ID')} SKU` },
            { label: 'Baris Kosong / Dilewati', value: `${skippedCount.toLocaleString('id-ID')} Baris` },
            { label: 'Total Master SKU Aktif', value: `${masterSkuRecords.length.toLocaleString('id-ID')} SKU` }
          ],
          autoCloseMs: 5000
        });
      }
    } catch (err) {
      console.error('Upload Master SKU error:', err);
      alert('Gagal memproses file Excel Master SKU. Pastikan format sesuai Template Excel.');
      if (inputEl) inputEl.value = '';
    }
  };
  reader.readAsArrayBuffer(file);
}

// ============================================================================
// EXPORT LANGSUNG MASTER SKU KE EXCEL / CSV ( MENGIKUTI TABEL YANG TERSEDIA )
// ============================================================================
function buildMasterSkuExportRows(sourceList) {
  const list = Array.isArray(sourceList) ? sourceList : getFilteredMasterSkuRecords();
  return list.map(item => ({
    'Kode SKU': item.kodeSku || '',
    'SKU Deksripsi': item.skuDeskripsi || '',
    'SKU Varian': item.skuVarian || '',
    'Status': item.status || 'Active',
    'Gross Weight (gr)': Number(item.grossWeightGr) || 0,
    'Net Weight (gr)': Number(item.netWeightGr) || 0,
    'Length (cm)': Number(item.lengthCm) || 0,
    'Width (cm)': Number(item.widthCm) || 0,
    'Height (cm)': Number(item.heightCm) || 0,
    'SKU Rules': item.skuRules || 'FEFO',
    'Deskripsi Rules': item.deskripsiRules || '',
    'CBM (m³)': Number(item.cbmM3) || 0
  }));
}

function exportMasterSkuDirect(format = 'xlsx') {
  const fmt = String(format || 'xlsx').toLowerCase();
  const filtered = getFilteredMasterSkuRecords();
  if (!filtered || filtered.length === 0) {
    alert('Tidak ada data Master SKU pada tabel saat ini untuk diekspor!');
    return;
  }

  const exportRows = buildMasterSkuExportRows(filtered);
  const dateStr = typeof getTodayDateStr === 'function' ? getTodayDateStr() : 'Export';

  if (fmt === 'csv' || typeof XLSX === 'undefined') {
    const headers = Object.keys(exportRows[0]);
    const csvLines = [
      headers.join(','),
      ...exportRows.map(row =>
        headers.map(h => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(',')
      )
    ];
    const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Master_SKU_Oxygen_${dateStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  } else {
    const ws = XLSX.utils.json_to_sheet(exportRows);
    ws['!cols'] = [
      { wch: 20 }, { wch: 48 }, { wch: 16 }, { wch: 12 },
      { wch: 18 }, { wch: 16 }, { wch: 14 }, { wch: 14 },
      { wch: 14 }, { wch: 12 }, { wch: 24 }, { wch: 16 }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'SKU LIST');
    XLSX.writeFile(wb, `Master_SKU_Oxygen_${dateStr}.xlsx`);
  }

  if (typeof showCustomToast === 'function') {
    showCustomToast(`Berhasil mengekspor ${exportRows.length.toLocaleString('id-ID')} baris Master SKU!`, true);
  }
}

function openMasterSkuInCustomExportMenu() {
  if (typeof switchTab === 'function') {
    switchTab('exportcsv');
    setTimeout(() => {
      const reportTypeSelect = getEl('exportReportType');
      if (reportTypeSelect) {
        reportTypeSelect.value = 'MASTER_SKU';
        if (typeof handleExportReportTypeChange === 'function') {
          handleExportReportTypeChange();
        }
      }
    }, 80);
  }
}

if (typeof window !== 'undefined') {
  window.applyMasterSkuSummaryFilter = applyMasterSkuSummaryFilter;
  window.getMasterSkuCompositeKey = getMasterSkuCompositeKey;
  window.sanitizeSkuFirebaseKey = sanitizeSkuFirebaseKey;
  window.calculateSkuCbmFromCm = calculateSkuCbmFromCm;
  window.normalizeSingleMasterSkuRecord = normalizeSingleMasterSkuRecord;
  window.normalizeMasterSkuArray = normalizeMasterSkuArray;
  window.loadMasterSkuFromDB8 = loadMasterSkuFromDB8;
  window.pushBulkMasterSkuToDB8 = pushBulkMasterSkuToDB8;
  window.upsertSingleMasterSkuToDB8 = upsertSingleMasterSkuToDB8;
  window.deleteMasterSkuFromDB8 = deleteMasterSkuFromDB8;
  window.getFilteredMasterSkuRecords = getFilteredMasterSkuRecords;
  window.handleMasterSkuFilterChange = handleMasterSkuFilterChange;
  window.handleMasterSkuSearchOrFilter = handleMasterSkuFilterChange;
  window.resetMasterSkuFilters = resetMasterSkuFilters;
  window.changeMasterSkuPage = changeMasterSkuPage;
  window.renderMasterSkuSection = renderMasterSkuSection;
  window.openMasterSkuFormModal = openMasterSkuFormModal;
  window.openMasterSkuModal = openMasterSkuFormModal;
  window.closeMasterSkuFormModal = closeMasterSkuFormModal;
  window.closeMasterSkuModal = closeMasterSkuFormModal;
  window.handleSkuKodeLiveCheck = handleSkuKodeLiveCheck;
  window.checkMasterSkuDuplicateLive = handleSkuKodeLiveCheck;
  window.handleSkuRulesSelectChange = handleSkuRulesSelectChange;
  window.handleModalSkuRulesChange = handleSkuRulesSelectChange;
  window.updateModalSkuCbmPreview = updateModalSkuCbmPreview;
  window.updateModalMasterSkuCbmPreview = updateModalSkuCbmPreview;
  window.handleMasterSkuFormSubmit = handleMasterSkuFormSubmit;
  window.handleSaveMasterSkuSubmit = handleMasterSkuFormSubmit;
  window.toggleQuickCbmCalculatorPanel = toggleQuickCbmCalculatorPanel;
  window.toggleQuickCbmCalculator = toggleQuickCbmCalculatorPanel;
  window.updateQuickCbmCalculator = updateQuickCbmCalculator;
  window.handleQuickCbmCalculatorInput = updateQuickCbmCalculator;
  window.downloadMasterSkuTemplateExcel = downloadMasterSkuTemplateExcel;
  window.handleMasterSkuExcelUpload = handleMasterSkuExcelUpload;
  window.buildMasterSkuExportRows = buildMasterSkuExportRows;
  window.exportMasterSkuDirect = exportMasterSkuDirect;
  window.openMasterSkuInCustomExportMenu = openMasterSkuInCustomExportMenu;
}
