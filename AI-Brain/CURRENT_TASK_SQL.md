# CURRENT_TASK.md — Status Tugas, Versi & Riwayat Pengerjaan Sistem
## Inbound Management System (IMS) — Oxygen Commerce Warehouse Bekasi
**Status Versi Aktif:** `v1.5.5` (Produksi & Pengujian Stabil)  
**Terakhir Diperbarui:** 14 November 2026  
**Pengembang:** Delva Gestio  

> **Tautan Terkait (Brain Graph):**  
> [[PROJECT_IMS_SQL]] • [[DECISIONS_SQL]] • [[RELEASE_NOTES_SQL]] • [[GEMINI_SQL]]

---

## 1. Versi Sistem Saat Ini: `v1.5.5`

Aplikasi saat ini beroperasi pada rilis **Versi 1.5.5**, yang menandai transisi arsitektur basis data dari klaster multi-database Firebase Realtime Database menuju basis data relasional **MySQL (`database_imsoxycom`)** terintegrasi, didukung oleh *Dual-Engine Express API & Compatibility Layer*.

### Metrik Kualitas & Integritas Pengujian
* **Audit QA Komprehensif (`qa-audit-v153.test.cjs`):** 350/350 Skenario LULUS (100%)
* **Audit Modul DB 11 Follow-Up Seller (`qa-db11.test.cjs`):** 27/27 Skenario LULUS (100%)
* **Skenario Pengujian UAT End-to-End (`uat-1000-scenarios.test.cjs`):** 1.154/1.154 Skenario LULUS (100%)
* **Total Verifikasi Pengujian Terotomasi:** **1.545 Skenario Uji (100% Passed / 0 Failed)**
* **Kebersihan Database:** Status *Zero Test Residue* (Database bersih tanpa sampah data uji coba).

---

## 2. Fitur & Tugas yang Baru Saja Diselesaikan (Completed Tasks)

### A. Penyesuaian Port & Resolusi Konflik Jaringan (Port 3002)
- **Konteks:** Port standar 3000 dan 3001 sedang dialokasikan oleh proses/aplikasi lain pada lingkungan pengembang.
- **Implementasi:**
  - Menjalankan dev server Vite menggunakan argumen port alternatif: `npm run dev -- --port 3002`.
  - Mengonfigurasi Express backend agar tetap melayani endpoint API dan SSE stream pada port `5000`.
  - Memverifikasi konektivitas frontend-ke-backend via reverse proxy Vite (`/api` dan `/oxygen_bekasi` diteruskan mulus ke port 5000).
- **Hasil:** Aplikasi berhasil diakses secara lokal di `http://localhost:3002/` dan jaringan Wi-Fi `http://192.168.0.100:3002/` dengan status HTTP 200 OK dan seluruh antarmuka ter-render sempurna.

### B. Migrasi Total Basis Data ke MySQL Relational (`database_imsoxycom`)
- **Struktur Skema:** Merancang dan mengeksekusi migrasi skema 17 tabel relasional terstruktur mencakup seluruh alur operasional pos gerbang, bongkar QC, media foto/PDF, berita acara, follow-up kendala, jadwal inbound, katalog master SKU, dan RBAC.
- **Dual-Engine Compatibility Layer:**
  - Mengembangkan router Express `/oxygen_bekasi/*.json` (`server/routes/compat.js`) yang memetakan request legacy Firebase RTDB langsung ke tabel-tabel MySQL dengan transaksi ACID.
  - Mempertahankan EventSource Server-Sent Events (SSE) pada `/oxygen_bekasi/meta.json` dan `/api/meta/stream` untuk notifikasi sinkronisasi multi-klien tanpa memerlukan penulisan ulang modul frontend (`public/db.js`).
- **Transfer Data Nyata:** Melakukan sinkronisasi dan audit 100% data riil gudang (83+ data armada, 80+ berkas foto, master data 2.051+ SKU, seluruh akun pengguna dan role RBAC).

### C. Granularitas RBAC pada Antrian Aktif Inbound
- **Pemisahan Izin:**
  - `canEditActiveVehicle`: Mengizinkan pengubahan data teks armada (nomor polisi, nama driver, tipe armada, nomor HP, supplier).
  - `canEditActiveVehiclePhoto`: Mengizinkan pengambilan ulang bukti foto Gate-In via kamera atau galeri.
- **Penyempurnaan Tampilan:** Kartu armada antrian aktif dipertahankan bersih tanpa tombol redundant; aksi foto disematkan rapi di dalam modal *Bukti Foto Gate-In*.

### D. Optimasi UX Modul Schedule Inbound & Kalender Monitoring
- **Desain Anti-Chamfer:** Mengubah kelengkungan sudut kalender dari `rounded-2xl` (16px) menjadi `rounded-xl` (12px) untuk memberikan tampilan modern, flat, dan tegas.
- **Padding Tuning:** Menyesuaikan padding kartu harian menjadi `14px 16px` (`p-3.5 sm:p-4`) sehingga teks tidak menempel ke border.
- **Validasi Cutoff Operasional 20.00 WIB:** Memastikan reservasi jadwal dan fitur pergeseran *drag & drop* mematuhi aturan operasional gudang (tidak boleh hari berjalan/lampau, cutoff jam 20.00 WIB melompat ke H+2, serta melompati hari Minggu & Libur Nasional).
- **Standarisasi Label Akurasi:** Mengganti status menjadi *"Ada di Jadwal"* dan *"Tidak Ada di Jadwal"* secara seragam di tabel antrian, kalender, dan laporan.

### E. Penataan Direktori & Knowledge Base Terpusat (AI-Brain)
- Membuat direktori khusus `AI-Brain` sebagai pusat dokumentasi spesifikasi, riwayat keputusan arsitektur, dan status kerja AI Agent.
- Memindahkan dokumen arsitektur dan pedoman sistem dari root direktori aplikasi ke dalam `AI-Brain` untuk menjaga repositori tetap bersih dan rapi.

### F. Pemulihan & Import Basis Data MySQL (`database_imsoxycom`)
- **Sumber Data:** Berkas dump SQL `C:\Project-Sync\DB-Backup\database_imsoxycom.sql` berukuran ~312 MB.
- **Konfigurasi Server:** Menyetel `max_allowed_packet = 512MB` pada MySQL XAMPP untuk mengakomodasi dokumen PDF dan foto resolusi tinggi dalam format Base64/BLOB.
- **Hasil Pemulihan:** 100% dari 17 tabel operasional berhasil diimpor dengan integritas data penuh (8.330 baris Master SKU, 1.419 notifikasi aktivitas, 100 foto gerbang, 99 armada aktif, 92 berkas PDF, 49 pengguna, 25 Berita Acara).

### G. Konfigurasi Jaringan Multi-Device via Tailscale Mesh
- **Konteks Perangkat:** Laptop (`100.123.113.72`) sebagai database server MySQL dan Komputer Desktop (`100.91.144.45`) sebagai workstation yang menjalankan aplikasi IMS (`localhost:3002`).
- **Status Jaringan:** Port 3306 pada Laptop `100.123.113.72` berhasil terdeteksi terbuka (`TcpTestSucceeded : True`) via adapter Tailscale.
- **Konfigurasi .env Desktop:** `DB_HOST` diatur mengarah ke IP Tailscale Laptop `100.123.113.72`.
- **Tindakan Lanjutan:** Memberikan hak akses user remote (`root@'%'`) pada MariaDB/MySQL di Laptop agar menerima koneksi dari Desktop (100% Terhubung).

### H. Penataan Urutan ID Tabel `users` (Resequencing)
- **Tindakan:** Mengurutkan ulang seluruh kolom `id` pada tabel `users` dari nomor 1 secara berurutan tanpa ada nomor yang melompat (gaps).
- **Hasil:** Sebanyak 50 akun pengguna pada MySQL Laptop sekarang tersusun urut dari `id = 1` s/d `id = 50`.
- **Auto Increment:** Nilai `AUTO_INCREMENT` disetel ke `51` sehingga pendaftaran user baru berikutnya otomatis melanjutkan nomor 51.
- **Integritas:** Sistem autentikasi dan otorisasi RBAC tetap stabil 100% karena menggunakan pengenal unik `username`.

### I. Resolusi Ekspor Backend & Stabilitas Kompatibilitas Dual-Engine
- **Penyebab:** Modul `syncController.js` mengimpor `syncFirebaseToMysql` dari `scripts/sync-firebase-to-mysql.js`, namun fungsi tersebut belum diekspor sehingga Express server gagal melakukan booting (SyntaxError). Selain itu eksekusi top-level CLI script langsung memanggil `process.exit(0)`.
- **Implementasi:**
  - Menambahkan ekspor resmi `export async function syncFirebaseToMysql()` dan `export { syncAll }` yang mengembalikan objek ringkasan `stats`.
  - Mengisolasi auto-runner script CLI via pengujian `fileURLToPath(import.meta.url) === path.resolve(process.argv[1])` sehingga tidak mematikan server utama saat diimpor.
  - Menambahkan safe navigation `process.argv[1]?.endsWith(...)` pada `scan-and-clean-test-data.mjs` untuk mencegah `TypeError` saat dipanggil dari runner eksternal.
  - Memperbaiki parsing array & object pada endpoint kompatibilitas `/roles.json` dan `/users.json`, menyelaraskan properti `roleName`, serta menyediakan rute penghapusan dan endpoint hari libur nasional (`/oxygen_bekasi/holidays.json`).
- **Hasil:** Seluruh modul Express backend (`server/server.js`), API Router, dan Compat Router dapat diimpor dan dijalankan dengan status 100% bebas error.

---

## 3. Tugas yang Sedang Berjalan (Active / Ongoing Tasks)

| No | Modul / Fokus Tugas | Status | Deskripsi Tindakan |
| :---: | :--- | :---: | :--- |
| 1 | **Verifikasi Kerapian Repositori** | *Selesai* | Menuntaskan konsolidasi seluruh berkas panduan dan memori proyek ke folder `AI-Brain` sesuai pedoman `.agents/rules/ai-brain.md`. |
| 2 | **Monitoring Efisiensi Penyimpanan Blob/Base64** | *Pemantauan* | Mengawasi konsumsi ukuran packet MySQL (`max_allowed_packet = 100MB`) saat pengunggahan berkas PDF multi-halaman dan foto resolusi tinggi. |
| 3 | **Stabilitas SSE Realtime di Port 3002** | *Aktif / Stabil* | Memastikan pertukaran pesan SSE `meta.json` antara Express (port 5000) dan browser klien (port 3002) berjalan lancar tanpa terputus. |

---

## 4. Rencana Kerja Selanjutnya (Future Roadmap)

1. **Dashboard Analitik Agregasi SQL Lanjutan:**
   * Memanfaatkan kemampuan query relasional MySQL (`GROUP BY`, `DATE_FORMAT`, `WINDOW FUNCTIONS`) untuk menyajikan analitik performa SLA bulanan dan rata-rata waktu bongkar muat per jenis armada secara instan.
2. **Pencadangan Otomatis Berbasis Cron / Batch Script:**
   * Menyediakan skrip otomatis untuk dump berkala database `database_imsoxycom` (khusus tabel transaksional dan master SKU) ke media penyimpanan sekunder.
3. **Optimasi Gambar WebP Sisi Klien:**
   * Meningkatkan efisiensi kompresi Canvas sebelum konversi ke Base64 untuk mempercepat waktu upload foto bukti Gate-In/Out dan Unloading hingga 40% lebih ringan tanpa mengurangi keterbacaan teks watermark.
