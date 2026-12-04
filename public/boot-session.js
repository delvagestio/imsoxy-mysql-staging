/**
 * BOOT SESI LOGIN (v1.5.5)
 * Aplikasi : Inbound Management System - Oxygen Commerce Warehouse
 *
 * File ini dimuat SEBELUM script utama aplikasi (synchronous, di <head>).
 * Tujuannya: mencegah "kedip" Portal Login -> aplikasi setiap kali halaman
 * dimuat ulang / device bangun dari idle.
 *
 * Cara kerja:
 *  1. Cek apakah ada sesi login tersimpan di localStorage.
 *  2. Jika ada, set flag `data-oxy-authed="1"` pada <html>.
 *  3. CSS di styles.css memakai flag tersebut untuk menyembunyikan Portal Login
 *     sejak paint pertama, sebelum JS utama sempat dieksekusi.
 *
 * Catatan: file ini TIDAK boleh gagal. Semua akses dibungkus try/catch.
 */
(function () {
  try {
    var raw = localStorage.getItem('oxy_active_session_v10');
    if (!raw) return;
    var user = JSON.parse(raw);
    if (user && user.username) {
      document.documentElement.setAttribute('data-oxy-authed', '1');
    }
  } catch (e) {
    // Storage diblokir / data rusak: biarkan flow normal (Portal Login) yang menangani.
  }
})();
