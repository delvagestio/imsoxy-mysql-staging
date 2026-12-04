/**
 * public/queue-seq.js — Inbound Management System (v1.5.6)
 * Oxygen Commerce Warehouse Bekasi
 *
 * Modul Khusus: Daily Queue Sequence & Nomor Antrian Security Engine
 * - Menjamin penomoran antrian harian berurutan secara konsisten (001, 002, 003, ...)
 * - Menyinkronkan memori antrian (allRecords & window.allRecords) secara instan & real-time
 * - Mencegah duplikasi nomor antrian dan race condition antar form reset
 * - Mendukung sequence lock dan sinkronisasi multi-storage (IndexedDB, Memory, LocalStorage)
 */

(function (window) {
  'use strict';

  const DAILY_MAX_SEQ_STORAGE_PREFIX = 'oxy_daily_locked_seq_';

  // Helper tanggal lokal YYYY-MM-DD
  function getSafeTodayDateStr() {
    if (typeof window.getTodayDateStr === 'function') {
      return window.getTodayDateStr();
    }
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  // Sinkronisasi memori allRecords dan window.allRecords
  function syncAllRecordsState(records) {
    if (!Array.isArray(records)) return;
    if (typeof window !== 'undefined') {
      window.allRecords = records;
    }
    // Jika variabel allRecords global ada di skop luar
    try {
      if (typeof allRecords !== 'undefined' && allRecords !== records) {
        // eslint-disable-next-line no-global-assign
        allRecords = records;
      }
    } catch (e) {
      // Ignored
    }
  }

  // Mengumpulkan seluruh records dari berbagai sumber yang tersedia
  function getUnifiedQueueRecords() {
    let records = [];
    if (typeof window !== 'undefined' && Array.isArray(window.allRecords) && window.allRecords.length > 0) {
      records = window.allRecords;
    } else {
      try {
        if (typeof allRecords !== 'undefined' && Array.isArray(allRecords) && allRecords.length > 0) {
          records = allRecords;
        }
      } catch (e) {}
    }

    if (records.length === 0) {
      try {
        const raw = localStorage.getItem('oxy_fallback_queues');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            records = parsed;
          }
        }
      } catch (e) {}
    }
    return records;
  }

  // Mengambil sequence maksimal yang pernah tercatat/terkunci pada tanggal tertentu
  function getSavedDailyMaxSeqForDate(dateStr) {
    if (!dateStr) return 0;
    try {
      const val = parseInt(localStorage.getItem(DAILY_MAX_SEQ_STORAGE_PREFIX + dateStr) || '0', 10);
      return isNaN(val) ? 0 : val;
    } catch (e) {
      return 0;
    }
  }

  // Menyimpan/mengunci sequence maksimal pada tanggal tertentu
  function setSavedDailyMaxSeqForDate(dateStr, seqNum) {
    if (!dateStr) return;
    try {
      const cleanNum = Math.max(0, parseInt(seqNum || 0, 10) || 0);
      localStorage.setItem(DAILY_MAX_SEQ_STORAGE_PREFIX + dateStr, String(cleanNum));
    } catch (e) {}
  }

  // Mendaftarkan alokasi nomor antrian baru secara seketika ke sequence storage
  function registerAllocatedQueueNumber(dateStr, seqNum) {
    if (!dateStr) return;
    const num = parseInt(String(seqNum || '').replace(/\D/g, ''), 10) || 0;
    if (num <= 0) return;
    const curMax = getSavedDailyMaxSeqForDate(dateStr);
    if (num > curMax) {
      setSavedDailyMaxSeqForDate(dateStr, num);
    }
  }

  // Menghitung ulang sequence harian berdasarkan daftar record yang tersisa
  function recalculateDailyMaxSeqForDate(dateStr, remainingRecordsList) {
    if (!dateStr) return 0;
    let maxRemaining = 0;
    const list = Array.isArray(remainingRecordsList) ? remainingRecordsList : getUnifiedQueueRecords();
    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      if (r && r.tanggal === dateStr) {
        const num = parseInt(String(r.noAntrian).replace(/\D/g, ''), 10) || 0;
        if (num > maxRemaining) maxRemaining = num;
      }
    }
    setSavedDailyMaxSeqForDate(dateStr, maxRemaining);
    return maxRemaining;
  }

  // Mengunci sequence sebelum data antrian dihapus jika memiliki aktivitas bongkar
  function lockDailySeqBeforeDelete(record) {
    if (!record || !record.tanggal) return;
    const seq = parseInt(String(record.noAntrian).replace(/\D/g, ''), 10) || 0;
    const currentMax = getSavedDailyMaxSeqForDate(record.tanggal);
    if (seq > currentMax) {
      setSavedDailyMaxSeqForDate(record.tanggal, seq);
    }
  }

  // Rekonsiliasi sequence lokal dengan sumber otoritatif cloud & daftar record aktual.
  // Mencegah sisa nilai localStorage lama (akibat hapus/reset di device lain) terus terbawa naik
  // atau menyebabkan nomor antrian melompat.
  function reconcileDailyMaxSeqFromCloud(dateStr, cloudSeqVal, recordsList) {
    if (!dateStr) return 0;
    let maxRecSeq = 0;
    const list = Array.isArray(recordsList) ? recordsList : getUnifiedQueueRecords();
    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      if (r && r.tanggal === dateStr) {
        const num = parseInt(String(r.noAntrian).replace(/\D/g, ''), 10) || 0;
        if (num > maxRecSeq) maxRecSeq = num;
      }
    }
    const cleanCloud = Math.max(0, parseInt(cloudSeqVal || 0, 10) || 0);
    const authoritative = Math.max(cleanCloud, maxRecSeq);
    setSavedDailyMaxSeqForDate(dateStr, authoritative);
    return authoritative;
  }

  /**
   * Menghasilkan nomor antrian harian berikutnya (3 digit format, misal: '001', '002', '003').
   * Menjamin nomor selalu berurutan naik dan tidak akan mengulang antrian yang telah dialokasikan hari ini.
   */
  function getNextDailyQueueNumber() {
    const today = getSafeTodayDateStr();
    const savedMax = getSavedDailyMaxSeqForDate(today);
    const records = getUnifiedQueueRecords();

    const usedNumbers = new Set();
    let maxRecordSeq = 0;

    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      if (r && r.tanggal === today) {
        const num = parseInt(String(r.noAntrian).replace(/\D/g, ''), 10);
        if (!isNaN(num) && num > 0) {
          usedNumbers.add(num);
          if (num > maxRecordSeq) {
            maxRecordSeq = num;
          }
        }
      }
    }

    // Nomor berikutnya harus lebih besar dari sequence tertinggi yang pernah ada
    const baseline = Math.max(savedMax, maxRecordSeq);
    let nextSeq = baseline + 1;

    // Pastikan tidak ada collision dengan nomor yang sudah dipakai hari ini
    while (usedNumbers.has(nextSeq)) {
      nextSeq++;
    }

    return String(nextSeq).padStart(3, '0');
  }

  // Mengekspor fungsi ke window global untuk diakses oleh modul lain
  window.DAILY_MAX_SEQ_STORAGE_PREFIX = DAILY_MAX_SEQ_STORAGE_PREFIX;
  window.getSavedDailyMaxSeqForDate = getSavedDailyMaxSeqForDate;
  window.setSavedDailyMaxSeqForDate = setSavedDailyMaxSeqForDate;
  window.registerAllocatedQueueNumber = registerAllocatedQueueNumber;
  window.recalculateDailyMaxSeqForDate = recalculateDailyMaxSeqForDate;
  window.lockDailySeqBeforeDelete = lockDailySeqBeforeDelete;
  window.reconcileDailyMaxSeqFromCloud = reconcileDailyMaxSeqFromCloud;
  window.getNextDailyQueueNumber = getNextDailyQueueNumber;
  window.getUnifiedQueueRecords = getUnifiedQueueRecords;
  window.syncAllRecordsState = syncAllRecordsState;

})(typeof window !== 'undefined' ? window : this);
