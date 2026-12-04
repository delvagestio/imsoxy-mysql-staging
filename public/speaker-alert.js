/**
 * MODUL: NOTIFIKASI SPEAKER GATE-IN (v1.5.7)
 * Aplikasi : Inbound Management System - Oxygen Commerce Warehouse
 *
 * Izin role: canReceiveGateInSpeakerAlert — default NONAKTIF untuk SEMUA role
 * termasuk Superuser, kecuali diatur secara manual oleh Administrator pada Role Management.
 *
 * Pada v1.5.2: Notifikasi Suara (TTS) Gate-In Security
 * Format: "NOMOR ANTRIAN [nomor antrian], DARI SUPLAYER [nama suplier] TELAH MEMASUKI GUDANG"
 *
 * Solusi Masalah Audio Browser:
 * 1. Menangani Browser Autoplay Policy: Mendaftarkan global gesture listener (click, touch, keydown)
 *    dan menampilkan banner/tombol aktivasi audio elegan jika peramban menangguhkan (suspend) AudioContext.
 * 2. Real-Time Push Tanpa Menunggu Buka Tab: Terintegrasi langsung dengan Firebase SSE & Cloud Sync di db.js.
 *    Ketika Gate-In diinput, perangkat admin langsung berbunyi dalam hitungan milidetik tanpa perlu membuka menu tertentu.
 * 3. Mandiri & Anti Gagal: Polling tetap berjalan di background tab (tanpa batasan document.hidden),
 *    dan mengambil data supplier langsung via API jika belum tersimpan di memori lokal.
 * 4. Web Notification API: Menyertakan notifikasi desktop sistem jika diizinkan oleh pengguna.
 */
(function () {
  const DEDUPE_STORAGE_KEY = 'oxy_gate_in_speaker_seen_v152';
  const MUTE_STORAGE_KEY = 'oxy_gate_in_speaker_muted_v152';
  const VOICE_PREF_KEY = 'oxy_gate_in_voice_pref_v152';
  const SEEN_LIMIT = 400;
  const POLL_MS = 7000;

  let pollTimer = null;
  let audioContext = null;
  let audioUnlocked = false;
  let globalGestureAttached = false;
  let controlEl = null;
  let pendingAnnouncement = null;
  let cachedVoices = [];
  let isVoicePickerOpen = false;
  let areSpeakerControlsVisible = false;

  // Sistem Antrian Notifikasi Suara Gate-In (FIFO Queue & Anti-Cutoff)
  let alertQueue = [];
  let isQueueProcessing = false;
  let currentUtterance = null;
  let watchdogTimer = null;
  let keepAliveInterval = null;

  function refreshVoices() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const v = window.speechSynthesis.getVoices();
        if (Array.isArray(v) && v.length > 0) cachedVoices = v;
      } catch (e) {}
    }
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    refreshVoices();
    if (typeof window.speechSynthesis.onvoiceschanged !== 'undefined') {
      window.speechSynthesis.onvoiceschanged = () => {
        refreshVoices();
        if (controlEl) renderControl();
      };
    }
  }

  function getAvailableVoices() {
    refreshVoices();
    return (cachedVoices && cachedVoices.length > 0)
      ? cachedVoices
      : (typeof window !== 'undefined' && window.speechSynthesis ? window.speechSynthesis.getVoices() : []);
  }

  function pickPrabowoVoice() {
    const voices = getAvailableVoices();
    if (!Array.isArray(voices) || voices.length === 0) return null;

    // 0. Cek jika pengguna memilih suara manual di menu dropdown
    try {
      const savedName = localStorage.getItem(VOICE_PREF_KEY);
      if (savedName) {
        const matched = voices.find(v => v.name === savedName);
        if (matched) return matched;
      }
    } catch (e) {}

    // 1. Prioritas Utama: Microsoft Andika (Suara Native Offline Windows - 100% Stabil Tanpa Putus)
    const andika = voices.find(v => {
      const n = String(v.name || '').toLowerCase();
      const l = String(v.lang || '').toLowerCase();
      return (l.startsWith('id') || l.includes('id')) && n.includes('andika');
    });
    if (andika) return andika;

    // 2. Prioritas 2: Microsoft Ardi (Suara Natural Edge)
    const ardi = voices.find(v => {
      const n = String(v.name || '').toLowerCase();
      const l = String(v.lang || '').toLowerCase();
      return (l.startsWith('id') || l.includes('id')) && n.includes('ardi');
    });
    if (ardi) return ardi;

    // 3. Prioritas 3: Suara bahasa Indonesia dengan kata 'male' atau 'pria'
    const maleIndo = voices.find(v => {
      const n = String(v.name || '').toLowerCase();
      const l = String(v.lang || '').toLowerCase();
      const isId = l.startsWith('id') || l.includes('id');
      return isId && (n.includes('male') || n.includes('pria') || n.includes('laki'));
    });
    if (maleIndo) return maleIndo;

    // 4. Prioritas 4: Suara bahasa Indonesia apapun (Google Bahasa Indonesia / Gadis / id-ID)
    const anyIndo = voices.find(v => {
      const l = String(v.lang || '').toLowerCase();
      return l.startsWith('id') || l.includes('id');
    });
    if (anyIndo) return anyIndo;

    // 5. Prioritas 5: Fallback suara sistem umum jika suara bahasa Indonesia tidak terpasang
    const systemMale = voices.find(v => {
      const n = String(v.name || '').toLowerCase();
      return n.includes('david') || n.includes('mark') || n.includes('guy') || n.includes('george') || n.includes('male');
    });

    return systemMale || voices[0] || null;
  }

  function formatGateInTtsSentence(noAntrian, supplier) {
    const cleanQ = String(noAntrian || '').replace(/[^0-9a-zA-Z]/g, ' ').trim() || '1';
    let cleanS = String(supplier || '')
      .replace(/\bPT\.?\b/gi, 'PT ')
      .replace(/\bCV\.?\b/gi, 'CV ')
      .replace(/\bUD\.?\b/gi, 'UD ')
      .replace(/[^a-zA-Z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || 'Supplier';

    return `Nomor antrian ${cleanQ} dari supplier ${cleanS} telah memasuki gudang.`;
  }

  function hasSpeakerPermission() {
    const user = (typeof currentUser !== 'undefined' && currentUser)
      ? currentUser
      : (typeof window !== 'undefined' ? window.currentUser : null);
    if (!user) return false;
    const permFn = (typeof getRolePermission === 'function')
      ? getRolePermission
      : (typeof window !== 'undefined' ? window.getRolePermission : null);
    if (!permFn) return false;
    const perm = permFn(user.role);
    return !!(perm && perm.canReceiveGateInSpeakerAlert);
  }

  function readSeenIds() {
    try {
      const raw = JSON.parse(localStorage.getItem(DEDUPE_STORAGE_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) { return []; }
  }

  function rememberSeenId(id) {
    if (!id) return;
    const list = readSeenIds();
    const strId = String(id).trim();
    if (!strId || list.includes(strId)) return;
    list.push(strId);
    while (list.length > SEEN_LIMIT) list.shift();
    try { localStorage.setItem(DEDUPE_STORAGE_KEY, JSON.stringify(list)); } catch (e) {}
  }

  function isMuted() {
    try { return localStorage.getItem(MUTE_STORAGE_KEY) === '1'; } catch (e) { return false; }
  }

  function setMuted(value) {
    try { localStorage.setItem(MUTE_STORAGE_KEY, value ? '1' : '0'); } catch (e) {}
    if (value) {
      clearQueueAndStopSpeech();
    }
    if (controlEl) renderControl();
  }

  function logSpeakerFailure(reason, id) {
    console.warn('[Speaker Gate-In] ' + reason + (id ? ' id=' + id : ''));
  }

  function requestDesktopNotificationPermission() {
    try {
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
    } catch (e) {}
  }

  function showDesktopNotification(noAntrian, supplier) {
    try {
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        new Notification('Armada Inbound Telah Masuk!', {
          body: `No. Antrian: ${noAntrian}\nSupplier: ${supplier}\nSegera tim inbound bersiap untuk pembongkaran.`,
          icon: '/favicon.ico',
          tag: 'gate-in-' + noAntrian
        });
      }
    } catch (e) {}
  }

  function removeAudioNoticeBanner() {
    if (typeof document === 'undefined') return;
    const banner = document.getElementById('gateInAudioNoticeBanner');
    if (banner && banner.parentNode) {
      banner.parentNode.removeChild(banner);
    }
  }

  function unlockAudio(playTestSound = false) {
    try {
      const Ctx = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
      if (Ctx) {
        if (!audioContext) audioContext = new Ctx();
        if (audioContext.state === 'suspended') {
          audioContext.resume().catch(() => {});
        }
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        if (typeof window.speechSynthesis.getVoices === 'function') {
          window.speechSynthesis.getVoices();
        }
        try {
          window.speechSynthesis.resume();
        } catch (e) {}
      }
      audioUnlocked = true;
      removeAudioNoticeBanner();
      if (controlEl) renderControl();

      if (playTestSound) {
        speakGateInArrival('001', 'PT PARAMA GLOBAL INSPIRA');
      }
    } catch (e) {
      logSpeakerFailure('gagal membuka audio: ' + e.message);
    }
  }

  function initGlobalGestureListeners() {
    if (globalGestureAttached || typeof window === 'undefined') return;
    globalGestureAttached = true;
    const events = ['click', 'pointerdown', 'touchstart', 'keydown', 'scroll', 'mousedown'];
    const onGesture = function () {
      unlockAudio(false);
      requestDesktopNotificationPermission();
      events.forEach(ev => window.removeEventListener(ev, onGesture, true));
    };
    events.forEach(ev => window.addEventListener(ev, onGesture, { capture: true, passive: true }));
  }

  function playGateInChime() {
    if (!hasSpeakerPermission() || isMuted()) return;
    try {
      const Ctx = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
      if (!Ctx) return;
      if (!audioContext) {
        try { audioContext = new Ctx(); } catch (e) { return; }
      }
      if (audioContext.state === 'suspended') {
        audioContext.resume().catch(() => {});
        if (audioContext.state === 'suspended') {
          return;
        }
      }

      const now = audioContext.currentTime;
      const master = audioContext.createGain();
      master.gain.value = 0.16;
      master.connect(audioContext.destination);
      [880, 1174.66, 1567.98].forEach((freq, i) => {
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = now + i * 0.16;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(1, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.32);
        osc.connect(gain);
        gain.connect(master);
        osc.start(start);
        osc.stop(start + 0.34);
      });
    } catch (e) { logSpeakerFailure('gagal memutar bunyi chime: ' + e.message); }
  }

  // Animasi lonceng header mengikuti pemutaran notifikasi suara antrian kedatangan.
  function startNotificationBellAnimation() {
    if (typeof document === 'undefined') return;
    const btn = document.getElementById('headerNotificationBtn');
    const icon = btn ? btn.querySelector('i.fa-bell, .material-symbols-outlined') : null;
    if (!icon) return;
    icon.classList.remove('oxy-bell-active');
    // Paksa reflow agar animasi dapat diputar ulang secara berurutan.
    void icon.offsetWidth;
    icon.classList.add('oxy-bell-active');
  }

  function stopNotificationBellAnimation() {
    if (typeof document === 'undefined') return;
    const btn = document.getElementById('headerNotificationBtn');
    const icon = btn ? btn.querySelector('i.fa-bell, .material-symbols-outlined') : null;
    if (icon) icon.classList.remove('oxy-bell-active');
  }

  function clearWatchdog() {
    if (watchdogTimer) {
      clearTimeout(watchdogTimer);
      watchdogTimer = null;
    }
    if (keepAliveInterval) {
      clearInterval(keepAliveInterval);
      keepAliveInterval = null;
    }
  }

  function startWatchdog(onDone) {
    clearWatchdog();
    // Watchdog: jika setelah 15 detik onend belum terpicu, lanjut ke antrian berikutnya agar tidak macet
    watchdogTimer = setTimeout(() => {
      console.warn('[Speaker Gate-In] Watchdog timeout: melanjutkan ke antrian armada berikutnya');
      onDone();
    }, 15000);

    // Chrome SpeechSynthesis heartbeat: resume jika status audio ter-pause
    keepAliveInterval = setInterval(() => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        if (window.speechSynthesis.paused) {
          try { window.speechSynthesis.resume(); } catch (e) {}
        }
      }
    }, 3000);
  }

  function clearQueueAndStopSpeech() {
    alertQueue = [];
    clearWatchdog();
    currentUtterance = null;
    if (typeof window !== 'undefined') {
      window._oxySpeakerUtterance = null;
      if (Array.isArray(window._activeUtterancePool)) {
        window._activeUtterancePool.length = 0;
      }
    }
    isQueueProcessing = false;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
    stopNotificationBellAnimation();
  }

  function finishCurrentAnnouncement() {
    clearWatchdog();
    currentUtterance = null;
    if (typeof window !== 'undefined') {
      window._oxySpeakerUtterance = null;
    }
    isQueueProcessing = false;
    if (alertQueue.length === 0) {
      stopNotificationBellAnimation();
    } else {
      // Jalankan armada berikutnya dari antrian secara sekuensial
      processAlertQueue();
    }
  }

  function playSingleAnnouncement(item) {
    if (!hasSpeakerPermission() || isMuted()) {
      finishCurrentAnnouncement();
      return;
    }

    const noAntrian = item.noAntrian || '-';
    const supplier = item.supplier || '-';

    // Desktop notification sistem (jika diizinkan)
    showDesktopNotification(noAntrian, supplier);

    // 1. Putar nada chime pembuka
    try {
      playGateInChime();
    } catch (e) {
      logSpeakerFailure('chime error: ' + e.message);
    }

    // 2. Langsung eksekusi TTS tanpa delay setTimeout agar user activation token browser tidak expired
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      finishCurrentAnnouncement();
      return;
    }

    try {
      // Pastikan engine TTS browser aktif dan bersih dari state pending
      window.speechSynthesis.cancel();
      window.speechSynthesis.resume();

      const text = formatGateInTtsSentence(noAntrian, supplier);
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'id-ID';

      const chosenVoice = pickPrabowoVoice();
      let isMaleVoice = false;
      if (chosenVoice) {
        try {
          utterance.voice = chosenVoice;
          const vName = (chosenVoice.name || '').toLowerCase();
          isMaleVoice = vName.includes('ardi') || vName.includes('andika') || vName.includes('male') || vName.includes('pria') || vName.includes('david');
        } catch (e) {}
      }

      utterance.pitch = isMaleVoice ? 0.95 : 0.9;
      utterance.rate = 1.0;
      utterance.volume = 1.0;

      // PENTING: Mengikat referensi utterance ke pool array global agar TIDAK diputus/dihapus
      // oleh Garbage Collector (GC) browser Chrome/Edge di tengah-tengah kalimat.
      if (typeof window !== 'undefined') {
        if (!window._activeUtterancePool) window._activeUtterancePool = [];
        window._activeUtterancePool.push(utterance);
        window._oxySpeakerUtterance = utterance;
      }
      currentUtterance = utterance;

      startNotificationBellAnimation();

      let isFinished = false;
      const onDone = function () {
        if (isFinished) return;
        isFinished = true;
        clearWatchdog();
        if (typeof window !== 'undefined' && Array.isArray(window._activeUtterancePool)) {
          const idx = window._activeUtterancePool.indexOf(utterance);
          if (idx !== -1) window._activeUtterancePool.splice(idx, 1);
        }
        // Jeda natural 500ms antar armada agar antrian berikutnya terdengar rapi
        setTimeout(() => {
          finishCurrentAnnouncement();
        }, 500);
      };

      utterance.onboundary = function () {
        // Boundary listener aktif memaksa thread audio Chromium tetap terhubung ke JavaScript
      };

      utterance.onstart = function () {
        startNotificationBellAnimation();
      };

      utterance.onend = function () {
        onDone();
      };

      utterance.onerror = function (e) {
        logSpeakerFailure('TTS utterance error: ' + (e && e.error ? e.error : 'unknown'));
        onDone();
      };

      startWatchdog(onDone);

      if (typeof console !== 'undefined' && typeof console.log === 'function') {
        console.log('[Speaker Gate-In: TTS Antrian]', text, '| Voice:', utterance.voice ? utterance.voice.name : 'Default', '| Sisa Antrian:', alertQueue.length);
      }

      window.speechSynthesis.speak(utterance);
    } catch (err) {
      logSpeakerFailure('TTS speak exception: ' + (err && err.message ? err.message : String(err)));
      finishCurrentAnnouncement();
    }
  }

  function processAlertQueue() {
    if (!hasSpeakerPermission() || isMuted()) {
      clearQueueAndStopSpeech();
      return;
    }

    if (isQueueProcessing) {
      // Sedang memutar suara armada sebelumnya; armada ini akan diputar otomatis setelahnya
      return;
    }

    if (alertQueue.length === 0) {
      stopNotificationBellAnimation();
      return;
    }

    isQueueProcessing = true;
    const currentItem = alertQueue.shift();
    playSingleAnnouncement(currentItem);
  }

  function enqueueGateInAlert(noAntrian, supplier, recordId) {
    if (!hasSpeakerPermission() || isMuted()) return;
    const q = String(noAntrian || '').trim();
    const s = String(supplier || '').trim();
    if (!q && !s) return;

    if (recordId) {
      const idStr = String(recordId).trim();
      const seen = new Set(readSeenIds().map(String));
      if (seen.has(idStr)) {
        return; // Sudah pernah diumumkan sebelumnya
      }
      rememberSeenId(idStr);
    }

    // Hindari item antrian persis sama yang dobel di antrian saat bersamaan
    const isDuplicate = alertQueue.some(item =>
      (recordId && item.recordId && String(item.recordId) === String(recordId)) ||
      (item.noAntrian === q && item.supplier === s)
    );
    if (isDuplicate) return;

    alertQueue.push({
      noAntrian: q,
      supplier: s,
      recordId: recordId ? String(recordId).trim() : ''
    });

    processAlertQueue();
  }

  function speakGateInArrival(noAntrian, supplier) {
    if (!hasSpeakerPermission() || isMuted()) return;
    enqueueGateInAlert(noAntrian, supplier, null);
  }

  function triggerLocalVoiceAlert(noAntrian, supplier, recordId) {
    try {
      if (!hasSpeakerPermission() || isMuted()) return;
      unlockAudio(false);
      enqueueGateInAlert(noAntrian, supplier, recordId);
    } catch (err) {
      logSpeakerFailure('triggerLocalVoiceAlert error: ' + (err && err.message ? err.message : String(err)));
    }
  }

  function handleRemoteGateIn(record) {
    if (!hasSpeakerPermission() || isMuted()) return;
    if (!record || record.status !== 'Masuk') return;

    const id = String(record.id || record.noAntrian || '').trim();
    if (!id) return;

    const noAntrian = record.noAntrian || '-';
    const supplier = record.namaSupplier || '-';

    enqueueGateInAlert(noAntrian, supplier, id);
  }

  function checkRemoteGateIns(records) {
    if (!hasSpeakerPermission() || isMuted()) return;
    if (!Array.isArray(records) || records.length === 0) return;

    const isFirstRun = localStorage.getItem(DEDUPE_STORAGE_KEY) === null;
    const seen = new Set(readSeenIds().map(String));

    if (isFirstRun) {
      records.forEach(r => { if (r && r.id) rememberSeenId(r.id); });
      return;
    }

    const fresh = records.filter(r => r && r.status === 'Masuk' && r.id && !seen.has(String(r.id)));

    if (fresh.length > 0 && fresh.length <= 8) {
      // Urutkan berdasarkan waktu kedatangan agar antrian yang lebih dahulu diumumkan terlebih dahulu
      fresh.sort((a, b) => (Number(a.createdAtMs || 0) - Number(b.createdAtMs || 0)));
      fresh.forEach(item => {
        handleRemoteGateIn(item);
      });
    } else if (fresh.length > 8) {
      fresh.forEach(r => rememberSeenId(r.id));
      logSpeakerFailure('melompati ' + fresh.length + ' event karena terlalu banyak sekaligus');
    }
  }

  async function getGateInRecordDetails(recordId) {
    if (typeof findRecordByIdRobust === 'function') {
      const rec = findRecordByIdRobust(recordId);
      if (rec && rec.noAntrian && rec.namaSupplier) return rec;
    }
    try {
      const urls = typeof getMultiDbUrls === 'function' ? getMultiDbUrls() : {};
      const db1 = urls.db1;
      if (db1) {
        const recordUrl = `${db1}/oxygen_bekasi/queues_gate/${encodeURIComponent(recordId)}.json`;
        if (typeof fetchNoCache === 'function') {
          const res = await fetchNoCache(recordUrl, { timeoutMs: 6000 });
          if (res && res.ok) {
            const remoteRec = await res.json();
            if (remoteRec) return remoteRec;
          }
        } else {
          const abortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
          const abortTimer = abortCtrl ? setTimeout(() => abortCtrl.abort(), 6000) : null;
          const res = await fetch(recordUrl, {
            cache: 'no-store',
            signal: abortCtrl ? abortCtrl.signal : undefined
          }).finally(() => {
            if (abortTimer) clearTimeout(abortTimer);
          });
          if (res && res.ok) {
            const remoteRec = await res.json();
            if (remoteRec) return remoteRec;
          }
        }
      }
    } catch (e) {}
    return null;
  }

  function renderControl() {
    if (!hasSpeakerPermission()) {
      if (controlEl && controlEl.parentNode) controlEl.parentNode.removeChild(controlEl);
      controlEl = null;
      return;
    }
    if (!controlEl) {
      controlEl = document.createElement('div');
      controlEl.id = 'gateInSpeakerControl';
      controlEl.className = 'oxy-speaker-control';
      document.body.appendChild(controlEl);
    }
    const muted = isMuted();
    const activeVoice = pickPrabowoVoice();
    const activeVoiceName = activeVoice ? activeVoice.name : 'Otomatis';
    const shortVoiceName = activeVoiceName.replace(/Microsoft |Online \(Natural\) - |\(Indonesia\)|\(United States\)/gi, '').trim() || 'Otomatis';
    const isMale = (activeVoiceName.toLowerCase().includes('ardi') || activeVoiceName.toLowerCase().includes('andika') || activeVoiceName.toLowerCase().includes('male') || activeVoiceName.toLowerCase().includes('pria'));

    const allVoices = getAvailableVoices();

    controlEl.innerHTML = `
      ${isVoicePickerOpen ? `
        <div id="gateInVoicePickerCard" class="bg-white/95 backdrop-blur-md border border-indigo-200 shadow-2xl rounded-2xl p-3 w-[min(20rem,calc(100vw-24px))] sm:w-80 text-slate-800 mb-2 transition-all">
          <div class="font-bold text-xs text-slate-800 pb-2 mb-2 border-b border-slate-100 flex items-center justify-between">
            <span class="flex items-center gap-1.5"><i class="fa-solid fa-microphone-lines text-indigo-600"></i> Pilih Karakter Suara Pengumuman</span>
            <button type="button" id="btnCloseVoicePicker" class="text-slate-400 hover:text-slate-600 text-xs px-1 cursor-pointer">&times;</button>
          </div>
          <div class="max-h-52 overflow-y-auto space-y-1 text-[11px] pr-1">
            ${allVoices.map(v => {
              const isSelected = v.name === activeVoiceName;
              const isVArdi = v.name.toLowerCase().includes('ardi');
              const isVAndika = v.name.toLowerCase().includes('andika');
              const isVMale = isVArdi || isVAndika || v.name.toLowerCase().includes('male') || v.name.toLowerCase().includes('pria');
              const isIndo = (v.lang || '').toLowerCase().includes('id');
              return `
                <button type="button" data-voicename="${v.name}" class="btnSelectVoiceItem w-full text-left px-2.5 py-1.5 rounded-xl border flex items-center justify-between gap-1.5 cursor-pointer transition ${isSelected ? 'bg-indigo-50 border-indigo-300 font-bold text-indigo-900' : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'}">
                  <div class="truncate">
                    <span class="block truncate">${v.name.replace(/Online \(Natural\) - /g, '').trim()}</span>
                    <span class="text-[9.5px] text-slate-400">${v.lang} ${isVMale ? '&bull; Pria' : ''}</span>
                  </div>
                  <div class="shrink-0 flex items-center gap-1">
                    ${isVArdi ? '<span class="px-1 py-0.5 bg-emerald-100 text-emerald-800 font-semibold text-[9px] rounded">Natural Edge</span>' : (isVMale && isIndo ? '<span class="px-1 py-0.5 bg-sky-100 text-sky-800 font-semibold text-[9px] rounded">Pria</span>' : '')}
                    ${isSelected ? '<i class="fa-solid fa-check text-indigo-600 text-xs"></i>' : ''}
                  </div>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}

      <div class="flex flex-wrap justify-end items-center gap-1.5 lg:gap-2">
        <button type="button" id="btnGateInSpeakerControlsToggle" title="${areSpeakerControlsVisible ? 'Sembunyikan kontrol suara' : 'Tampilkan kontrol suara'}"
          class="oxy-speaker-btn group bg-white/95 border border-slate-300 hover:border-indigo-300 hover:bg-indigo-50 hover:text-[#1d236e] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/70 text-slate-600 text-[10px] font-bold px-2 py-1 rounded-lg shadow-sm cursor-pointer flex items-center gap-1 transition-all duration-150">
          <i class="fa-solid ${areSpeakerControlsVisible ? 'fa-xmark' : 'fa-sliders'} text-indigo-500 transition-transform duration-200 group-hover:rotate-45"></i>
          <span>Suara</span>
        </button>
        ${areSpeakerControlsVisible ? `
        <button type="button" id="btnGateInVoicePickerToggle" title="Ganti Karakter Suara Pengumuman"
          class="oxy-speaker-btn bg-white/95 border border-indigo-200 hover:border-indigo-400 hover:bg-indigo-50 hover:shadow-sm active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/70 text-[#1d236e] text-[10px] font-bold px-2 py-1 rounded-lg shadow-xs cursor-pointer flex items-center gap-1 transition-all duration-150">
          <i class="fa-solid fa-microphone-lines text-indigo-600"></i>
          <span>${isMale ? 'Suara: Pria' : 'Suara: ' + shortVoiceName.slice(0, 10)}</span>
          <i class="fa-solid fa-chevron-${isVoicePickerOpen ? 'down' : 'up'} text-[9px] text-slate-400"></i>
        </button>

        <button type="button" id="btnGateInAudioUnlock" title="Tes Pengumuman Suara Gate-In"
          class="oxy-speaker-btn bg-white/95 border border-indigo-200 hover:border-sky-300 hover:bg-sky-50 hover:shadow-sm active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 text-[#1d236e] text-[10px] font-bold px-2 py-1 rounded-lg shadow-xs cursor-pointer flex items-center gap-1 transition-all duration-150">
          <i class="fa-solid fa-volume-high text-indigo-600"></i>
          <span>Tes Suara</span>
        </button>

        <button type="button" id="btnGateInSpeakerMute" title="Bisukan sementara"
          class="oxy-speaker-btn ${muted ? 'bg-slate-200 text-slate-600' : 'bg-white/95 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'} border border-slate-300 hover:border-emerald-300 hover:shadow-sm active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 text-[10px] font-bold px-2 py-1 rounded-lg shadow-xs cursor-pointer flex items-center gap-1 transition-all duration-150">
          <i class="fa-solid ${muted ? 'fa-bell-slash text-slate-500' : 'fa-bell text-indigo-600'} text-[10px]"></i>
          <span>${muted ? 'Mute: ON' : 'Mute: OFF'}</span>
        </button>
        ` : ''}
      </div>
    `;

    const btnControlsToggle = controlEl.querySelector('#btnGateInSpeakerControlsToggle');
    if (btnControlsToggle) {
      btnControlsToggle.addEventListener('click', function (ev) {
        ev.stopPropagation();
        areSpeakerControlsVisible = !areSpeakerControlsVisible;
        isVoicePickerOpen = false;
        renderControl();
      });
    }

    const btnTogglePicker = controlEl.querySelector('#btnGateInVoicePickerToggle');
    if (btnTogglePicker) {
      btnTogglePicker.addEventListener('click', function (ev) {
        ev.stopPropagation();
        isVoicePickerOpen = !isVoicePickerOpen;
        renderControl();
      });
    }

    const btnClosePicker = controlEl.querySelector('#btnCloseVoicePicker');
    if (btnClosePicker) {
      btnClosePicker.addEventListener('click', function (ev) {
        ev.stopPropagation();
        isVoicePickerOpen = false;
        renderControl();
      });
    }

    const voiceItemBtns = controlEl.querySelectorAll('.btnSelectVoiceItem');
    voiceItemBtns.forEach(btn => {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        const vName = btn.getAttribute('data-voicename');
        if (vName) {
          try { localStorage.setItem(VOICE_PREF_KEY, vName); } catch (e) {}
        }
        isVoicePickerOpen = false;
        renderControl();
        // Langsung uji suara dengan karakter yang baru dipilih!
        speakGateInArrival('001', 'PT PARAMA GLOBAL INSPIRA');
      });
    });

    const btnUnlock = controlEl.querySelector('#btnGateInAudioUnlock');
    if (btnUnlock) {
      btnUnlock.addEventListener('click', function (ev) {
        ev.stopPropagation();
        unlockAudio(true);
        requestDesktopNotificationPermission();
      });
    }

    const btnMute = controlEl.querySelector('#btnGateInSpeakerMute');
    if (btnMute) {
      btnMute.addEventListener('click', function (ev) {
        ev.stopPropagation();
        setMuted(!isMuted());
      });
    }
  }

  async function pollGateIns() {
    if (!hasSpeakerPermission()) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    // Jika SSE meta sudah OPEN, event Gate-In datang realtime lewat handleRemoteGateIn -> 0 byte idle polling!
    if (typeof cloudEventSource !== 'undefined' && cloudEventSource && typeof EventSource !== 'undefined' && cloudEventSource.readyState === EventSource.OPEN) {
      if (typeof allRecords !== 'undefined' && Array.isArray(allRecords) && allRecords.length > 0) {
        checkRemoteGateIns(allRecords);
      }
      return;
    }
    const urls = typeof getMultiDbUrls === 'function' ? getMultiDbUrls() : {};
    const db1 = urls.db1;
    if (!db1) return;

    try {
      const shallowUrl = db1 + '/oxygen_bekasi/queues_gate.json?shallow=true';
      let res = null;
      if (typeof fetchNoCache === 'function') {
        res = await fetchNoCache(shallowUrl, { timeoutMs: 7000 });
      } else {
        const abortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const abortTimer = abortCtrl ? setTimeout(() => abortCtrl.abort(), 7000) : null;
        res = await fetch(shallowUrl, {
          cache: 'no-store',
          signal: abortCtrl ? abortCtrl.signal : undefined
        }).finally(() => {
          if (abortTimer) clearTimeout(abortTimer);
        });
      }
      if (!res || !res.ok) return;
      const raw = await res.json();
      if (!raw || typeof raw !== 'object') return;
      const isFirstRun = localStorage.getItem(DEDUPE_STORAGE_KEY) === null;
      const seen = new Set(readSeenIds().map(String));
      const ids = Array.isArray(raw) ? raw.filter(Boolean).map((v, i) => (v && v.id) ? String(v.id) : String(i)) : Object.keys(raw);
      const freshIds = [];

      ids.forEach(id => {
        if (seen.has(String(id))) return;
        freshIds.push(id);
      });

      if (isFirstRun) {
        ids.forEach(id => rememberSeenId(id));
        return;
      }

      if (freshIds.length > 0 && freshIds.length <= 5) {
        for (const fid of freshIds) {
          const rec = await getGateInRecordDetails(fid);
          if (rec && rec.status === 'Masuk' && rec.noAntrian && rec.namaSupplier) {
            handleRemoteGateIn(rec);
          } else {
            rememberSeenId(fid);
          }
        }
      } else if (freshIds.length > 5) {
        freshIds.forEach(id => rememberSeenId(id));
        logSpeakerFailure('melompati ' + freshIds.length + ' event pada sinkronisasi awal');
      }
    } catch (err) {
      logSpeakerFailure('gagal memuat event Gate-In: ' + (err && err.message ? err.message : 'network'));
    }
  }

  function startSpeakerMonitoring() {
    if (!hasSpeakerPermission()) return;
    renderControl();
    initGlobalGestureListeners();

    // Otomatis aktifkan audio tanpa perlu klik tombol
    unlockAudio(false);

    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(pollGateIns, POLL_MS);
    setTimeout(pollGateIns, 1200);
  }

  function stopSpeakerMonitoring() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    clearQueueAndStopSpeech();
    removeAudioNoticeBanner();
    if (controlEl && controlEl.parentNode) controlEl.parentNode.removeChild(controlEl);
    controlEl = null;
  }

  window.GateInSpeakerAlerts = {
    start: startSpeakerMonitoring,
    stop: stopSpeakerMonitoring,
    hasPermission: hasSpeakerPermission,
    unlockAudio: unlockAudio,
    playGateInChime: playGateInChime,
    speakGateInArrival: speakGateInArrival,
    triggerLocalVoiceAlert: triggerLocalVoiceAlert,
    handleRemoteGateIn: handleRemoteGateIn,
    checkRemoteGateIns: checkRemoteGateIns,
    formatGateInTtsSentence: formatGateInTtsSentence,
    getAvailableVoices: getAvailableVoices,
    getSelectedVoice: pickPrabowoVoice,
    requestDesktopNotificationPermission: requestDesktopNotificationPermission,
    isUnlocked: function () { return audioUnlocked; },
    getQueueLength: function () { return alertQueue.length; },
    clearQueue: clearQueueAndStopSpeech
  };
})();
