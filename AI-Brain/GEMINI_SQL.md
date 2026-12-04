# GEMINI.md — Inbound Management System (Oxygen Commerce Warehouse)

Panduan arsitektur sistem, alur operasional, basis data Multi-DB Firebase, otentikasi & RBAC, serta pedoman pengembangan AI untuk **Google Antigravity (Gemini)**.

> **Tautan Terkait (Brain Graph):**  
> [[PROJECT_IMS_SQL]] • [[CURRENT_TASK_SQL]] • [[DECISIONS_SQL]] • [[RELEASE_NOTES_SQL]]

---

## 1. Ringkasan Eksekutif & Karakteristik Aplikasi

| Atribut | Keterangan |
| :--- | :--- |
| **Nama Aplikasi** | Inbound Management System (IMS) — Oxygen Commerce Warehouse Bekasi |
| **Versi Rilis** | `v1.5.5` |
| **Pengembang Asli** | Delva Gestio • Powered by AI |
| **Teknologi Utama** | Vanilla JavaScript Modular (ES6+), Tailwind CSS (v4 / CDN), HTML5, Canvas API, Express.js REST API & SSE Server |
| **Pustaka Eksternal** | Font Awesome 6.5.1, SheetJS (XLSX v0.18.5), jsPDF (v2.5.1) + AutoTable (v3.5.31), Web Speech API, mysql2 |
| **Hosting & Target** | Node.js Express (port 5000) / Vite dev proxy (port 3002) / Firebase Hosting (`imsoxycom`) |
| **Basis Data** | **MySQL Database (`database_imsoxycom`)** + Dual-Engine Firebase RTDB Compatibility Layer + IndexedDB Local Cache |

> **Prinsip Dasar:** Aplikasi **TIDAK MENGGUNAKAN FRAMEWORK RUNTIME BERAT** (bukan React/Vue/Angular), melainkan Vanilla JavaScript modular murni yang di-bundle menggunakan Vite. Setiap perubahan harus menjaga pemisahan modul di folder `public/`.

---

## 2. Struktur Proyek & Peta Modul

```
inbound-management-system/
├── dist/                       # Output build produksi (100% identik dengan public/ saat dideploy)
├── node_modules/               # Dependensi lokal (Vite, esbuild, dll.)
├── public/                     # Source script modular & aset statis utama
│   ├── auth.js                 # Autentikasi, Role Management, Matriks Hak Akses & Session
│   ├── boot-session.js         # Bootstrap pre-render & theme persistence
│   ├── core.js                 # Helper global, State, Helper functions, Modal/Tab, Notifikasi (DB7)
│   ├── db.js                   # 9-DB Firebase RTDB engine, SSE live stream, offline cache, sync 2 arah
│   ├── export.js               # Berita Acara (BA) Inbound, Export CSV/Excel kustom & PDF Report
│   ├── master-sku.js           # Master SKU Gudang (DB8), kalkulasi CBM (m3), upload/template Excel
│   ├── monitor.js              # Dashboard Monitoring, visual chart, kalkulasi SLA, Photo Modal
│   ├── ops.js                  # Alur operasional: Input Antrian, Gate-In, Gate-Out, Bongkar QC, FU Seller
│   ├── queue-seq.js            # Engine nomor antrian harian (001, 002...), daily sequence lock
│   ├── schedule-inbound.js     # Input Schedule Inbound & Kalender Monitoring Harian/Mingguan/Bulanan (DB9)
│   ├── speaker-alert.js        # Audio alert, text-to-speech notifikasi suara armada (TTS)
│   ├── styles.css              # Custom styling, print media query & scrollbar CSS
│   └── *.png / *.jpg           # Aset grafis resmi Oxygen Commerce
├── tests/
│   └── qa-audit-v153.test.cjs  # Test suite audit komprehensif (350 checks automated QA end-to-end)
├── CLAUDE.md                   # Panduan AI Claude Code
├── GEMINI.md                   # Panduan AI Google Antigravity / Gemini (Dokumen Ini)
├── index.html                  # Entry point HTML tunggal aplikasi
├── package.json                # Skrip & metadata npm
├── vite.config.ts              # Konfigurasi bundling Vite
└── firebase.json               # Konfigurasi hosting Firebase
```

---

## 3. Klaster Multi-Database Firebase RTDB (11-DB Split Architecture)

Aplikasi memecah beban data ke dalam **11 Firebase Realtime Database terpisah** untuk optimasi kuota dan performa (didefinisikan di `public/core.js` dan `public/db.js`):

| DB | Nama & Fungsi | URL Endpoint Default |
| :---: | :--- | :--- |
| **DB 1** | **Gate Text & Meta Coordinator**<br>Data antrian gerbang (teks), sequence harian, koordinasi SSE `meta.json` | `https://ims-oxy-db1-gate-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 2** | **Auth, Users & Roles**<br>Penyimpanan akun pengguna dan tabel hak akses Role Management | `https://ims-oxy-db2-auth-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 3** | **Unloading Progress & Qty**<br>Data proses bongkar, nama brand, koli, palet, pcs, SLA antrian & bongkar | `https://ims-oxy-db3-unloading-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 4** | **Storage Foto Gate**<br>Foto bukti Gate-In (Masuk) & Gate-Out (Keluar/Tolak) | `https://ims-oxy-db4-fotogate-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 5** | **Storage Foto Bongkar**<br>Foto Start Unloading, Finish Unloading, Total Barang, dan SJ/PO/DO | `https://ims-oxy-db5-fotobongkar-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 6** | **Rekap BA Inbound & SKU**<br>Dokumen Berita Acara (BA) Terima Kekurangan/Kelebihan & pemeriksaan SKU | `https://ims-oxy-db6-inbdtl-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 7** | **Log Aktivitas & Notifikasi**<br>Feed realtime log aktivitas sistem operasional (klik detail text-only) | `https://ims-oxy-db7-notifikasi-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 8** | **Master SKU Gudang (Warehouse Setup)**<br>Katalog SKU aktif gudang, berat gr, dimensi cm, kalkulasi CBM ($m^3$), FEFO/FIFO | `https://ims-oxy-db8-mastersku-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 9** | **Schedule Inbound Seller & Kalender Monitoring**<br>Jadwal kedatangan inbound seller, kalender Daily/Weekly/Monthly, & Tabel Reporting H+1 | `https://ims-oxy-db9-scheduleinb-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 10** | **Storage File PDF SJ/PO/DO**<br>Dokumen digital PDF Surat Jalan, Purchase Order, Delivery Order | `https://ims-oxy-db10-uploadsjpdf-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 11** | **Storage Log & Data FU Seller/BD**<br>Log riwayat kasus FU Seller/BD, multi-submissions, feedback & bukti foto kendala | `https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app` |

### Path Prefix Data Cloud:
* Seluruh data disimpan di bawah prefix `/oxygen_bekasi/`.
* EventSource realtime mendengarkan: `${db1Url}/oxygen_bekasi/meta.json`.
* Jika `meta.json` berubah (`gateUpdatedAt`, `unloadingUpdatedAt`, `queuesUpdatedAt`), aplikasi otomatis menarik pembaruan data secara silent tanpa mereload halaman.

---

## 4. Siklus Hidup Alur Operasional (Operational Workflow)

1. **Gate-In (Security):**
   * Diinput di menu **Input Antrian** / Gate-In.
   * Mengambil nomor antrian unik harian via `queue-seq.js` (`001`, `002`, `003`...). Reset otomatis ke `001` setiap pergantian tanggal.
   * Mengambil Foto Gate-In (Kamera / Galeri) dengan watermark otomatis Canvas: `OXYGEN COMMERCE WH BEKASI • GATE-MASUK • TIMESTAMP: YYYY-MM-DD HH:mm:ss WIB`.
   * Status awal: `Masuk`. Tersimpan ke DB 1 (teks) dan DB 4 (foto). Audio alert berbunyi via `speaker-alert.js`.

2. **Proses Bongkar & QC (Role QC Inbound):**
   * Di menu **Proses Bongkar** (tab `unloading`).
   * **Foto 1 (Start Unloading):** Mengubah status menjadi `Sedang Dibongkar`.
   * **Foto 2 (Finish Unloading):** Diambil saat armada kosong.
   * **Foto 3 (Total Barang / Pallet):** Diambil bersama Foto 2.
   * Input nama brand & jumlah palet. Status menjadi `Finish Unloading QC`. Tersimpan ke DB 3 (teks) dan DB 5 (foto).

3. **Follow-Up Seller / Kasus Kendala (Opsional):**
   * Jika ada kendala, tombol FU Seller mencatat riwayat submission kasus kendala.
   * **Kategori Kendala FU:** `BARANG DAMAGE (BARANG TIDAK LAYAK JUAL)`, `BARANG NED (EXPIRED <=18 BULAN)`, `KEMASAN BERBEDA (KEMASAN LAMA/KEMASAN BARU)`, `KATEGORI LAINNYA`, serta `+ Tambah Kategori Baru...` (tersimpan ke preferensi sistem).
   * **Manajemen Multi-FU:**
     * Setiap submission memiliki timestamp Start FU dan Done Feedback mandiri.
     * Tombol **Done FU** pada masing-masing item memungkinkan menutup feedback kasus yang sudah selesai terlebih dahulu sementara kasus lain tetap gantung (*Waiting Feedback*).
     * Tombol **Selesai Seluruh FU** (Done Sekaligus) tetap tersedia untuk menutup multi-FU secara serentak.
     * Tombol **Hapus FU** memungkinkan membatalkan/menghapus baris kiriman FU tertentu.
     * **Aturan Database Cloud (DB 3):** Mencatat `waktuFuSeller` dari timestamp kiriman FU yang pertama, dan `waktuDoneFeedback` dari penyelesaian yang paling terakhir (saat seluruh kiriman telah selesai).
   * **Hapus & Ganti Gambar (Foto):** Tersedia tombol hapus gambar pada preview foto Gate-In/Gate-Out, slot Foto Proses Bongkar 1-4, serta foto pendukung modal FU Seller.

4. **Upload SJ / PO / DO & Total Pcs/Koli (Role Admin Inbound):**
   * Diinput oleh Admin setelah QC selesai bongkar.
   * **Foto 4 (SJ / PO / DO):** Upload dokumen dan input total Pcs serta Koli.
   * Mengubah status menjadi `Selesai Lengkap (QC + SJ/PO/DO)`.
   * Mencatat `waktuUploadSj` dan `adminSjOfficer`.

5. **Gate-Out (Security):**
   * Armada yang telah selesai atau ditolak melakukan checkout di pos gerbang.
   * Mengambil Foto Gate-Out dengan watermark Canvas: `GATE-KELUAR`.
   * Status armada berubah menjadi `Keluar`. Waktu keluar (`waktuKeluar`) tercatat.

6. **Berita Acara (BA) Inbound:**
   * Di menu **Data BA Inbound**.
   * Badge navigasi sidebar `#navBadgeBaInbound` menghitung dokumen BA pada cakupan **Hari Ini + Armada Aktif** (bukan akumulasi seluruh riwayat tanggal).
   * Filter default di menu Data BA Inbound menggunakan mode `DEFAULT_TODAY_PENDING` (Hari Ini + Armada Aktif) dan dapat diganti ke `ALL` (Semua Tanggal Inbound) kapan saja oleh operator.
   * Pembuatan Berita Acara fisik/SKU per supplier, nomor SJ, foto per SKU barang rusak/kurang/lebih, dan export PDF BA formal dengan tanda tangan digital.

7. **Schedule Inbound Seller & Monitoring Kalender (DB 9):**
   * Di menu **Input Jadwal Inbound** & **Monitoring Schedule Inbound**.
   * **Form Input Jadwal:** Tanggal Kedatangan, PT Supplier, Nama Brand, Qty Pcs, Keterangan, serta **Multi-Input Nomor ASN / No. IN** (dapat diinput lebih dari 1 tag chip) dan **Nomor PO** (dapat diinput lebih dari 1 tag chip).
   * Informasi *Role Akun* dan *Input Tanggal PO Release* telah ditiadakan sesuai spesifikasi terbaru.
   * **Aturan Cutoff Jam 20.00 WIB (8 Malam), Larangan Hari Berjalan & Hari Libur:**
     * **Larangan Hari Berjalan (Same-Day) & Tanggal Lampau:** Jadwal tidak dapat dibuat, dipindahkan (drag & drop), atau di-reschedule ke hari yang sedang berjalan (`target === today`) maupun tanggal lampau (`target < today`).
     * **Cutoff Pukul 20.00 WIB:**
       * Pendaftaran / pemindahan jadwal sebelum pukul 20.00 WIB (`< 20.00`) $\rightarrow$ tanggal kedatangan paling cepat adalah **H+1** (hari esok).
       * Pendaftaran / pemindahan jadwal mulai pukul 20.00 WIB (`>= 20.00`) $\rightarrow$ kuota H+1 ditutup, tanggal paling cepat bergeser ke **H+2** (lusa).
     * **Lompatan Hari Minggu & Libur Nasional:** Jika tanggal tercepat jatuh pada Hari Minggu atau Hari Libur Nasional resmi Indonesia, sistem otomatis melompat (*skip*) ke hari kerja aktif operasional berikutnya (Senin–Sabtu).
     * **Konsistensi Drag & Drop dan Reschedule:** Fitur pergeseran tanggal drag & drop pada kalender serta modal Reschedule wajib mematuhi aturan cutoff operasional yang identik.
   * Kalender interaktif (Daily/Weekly/Monthly) auto-link dengan Libur Nasional, Tabel Reporting H+1, dan ekspor Excel/CSV lengkap dengan kolom Nomor PO & Nomor ASN/IN.

---

## 5. Formula & Batasan SLA (Service Level Agreement)

Aplikasi memiliki aturan SLA baku yang **tidak boleh diubah formulanya**:
* **SLA Antrian (Max 2 Jam):**
  * Dihitung dari `waktuMasuk` sampai `waktuStartUnloading`.
  * $\le 2$ jam $\rightarrow$ **On-Time**. $> 2$ jam $\rightarrow$ **Late**. Wajib mengisi alasan keterlambatan antrian.
* **SLA Bongkar (Max 4 Jam):**
  * Dihitung dari `waktuStartUnloading` sampai `waktuFinishUnloading`.
  * $\le 4$ jam $\rightarrow$ **On-Time**. $> 4$ jam $\rightarrow$ **Late / Delay**. Wajib mengisi alasan delay bongkar.
* **SLA Turnaround Armada (Max 16 Jam):**
  * Dihitung dari `waktuMasuk` sampai armada `waktuKeluar`.
  * $\le 16$ jam $\rightarrow$ **On-Time**. $> 16$ jam $\rightarrow$ **Late**.

---

## 6. Autentikasi & Role-Based Access Control (RBAC)

* **Akun Bawaan Utama:**
  * Username: `superuser`
  * Password: `123456`
  * Role: `Superuser`
* **Daftar Role Standar:**
  1. `Superuser` (Akses penuh ke semua menu & pengaturan)
  2. `Koordinator` (Supervisi operasional, kelola akun, monitoring)
  3. `Komandan Security` (Gate-In, Gate-Out, antrian)
  4. `Security` (Gate-In, Gate-Out)
  5. `QC Inbound` (Proses bongkar QC foto 1-3, palet, brand, BA)
  6. `Admin Inbound` (Foto 4 SJ/DO, total pcs, total koli, BA, export report)
  7. `Seller` (Hanya view monitoring)

### Aturan Izin Tombol "Force Sync DB 2-Ways":
* Parameter izin: `canForceDb2Ways`.
* Default: **Hanya aktif pada role Superuser** (`true`), dan **tersembunyi (`false`) untuk seluruh role lainnya**.
* Pengaturan dapat diaktifkan / dinonaktifkan oleh Superuser sewaktu-waktu melalui menu **Role Management**.

### Aturan Izin Menu "Antrian Aktif Inbound":
* **Edit Data Antrian (`canEditActiveVehicle`):** Mengizinkan pengeditan data armada (nopol, supir, vendor, jenis armada).
* **Edit Foto Antrian (`canEditActiveVehiclePhoto`):** Mengizinkan pengambilan ulang foto Gate-In via modal Bukti Foto Gate-In.
* **Tampilan Tombol:** Kartu antrian aktif hanya menampilkan tombol "Bukti Foto Gate-In" dan "Edit Data" (jika diizinkan). Tombol ambil ulang foto tidak muncul di kartu armada antrian aktif, melainkan tersemat di dalam modal Bukti Foto Gate-In dan otomatis disembunyikan jika izin dinonaktifkan.

---

## 7. Fitur Lonceng Notifikasi & Detail Log Aktivitas

* **Penempatan Responsif:**
  * **Desktop:** Tampil di bawah tombol lonceng (`right-0 mt-2 w-96`).
  * **Mobile:** Memakai posisi `fixed inset-x-2 top-14 w-auto max-w-sm mx-auto` agar proporsional dan tidak pernah terpotong ke tepi layar.
* **Scrollable & Compact:** Container memakai `max-h-[62vh]` (mobile) / `max-h-84` (desktop) dengan padding ringkas.
* **Log Detail Modal (Text-Only):**
  * Setiap baris log aktivitas di lonceng notifikasi **dapat diklik**.
  * Menampilkan pop-up dialog rincian teks lengkap:
    * Kategori aksi & badge status
    * Waktu kejadian lengkap dalam WIB (format formal Indonesia) & waktu relatif
    * Petugas / Pelaksana aksi
    * Ringkasan pesan aktivitas
    * Detail data armada terkait (No. Antrian, Nopol, Supplier, Driver, Status Gate, Status Bongkar)
    * Metadata teknis (Log ID & Record ID)
    * Tombol *Salin Info Log* ke clipboard
  * Sesuai ketentuan operasional: **murni bentuk tulisan (text-only) tanpa menampilkan foto**.

---

## 8. Perintah Operasional & Development (Commands)

| Perintah | Deskripsi |
| :--- | :--- |
| `npm run server` | Menjalankan backend REST API & SSE Realtime Express di port 5000 (`http://localhost:5000/`) |
| `npm run dev` | Menjalankan local dev server Vite di port 3002 (`http://localhost:3002/`), otomatis mem-proxy `/api` & `/oxygen_bekasi` ke port 5000 |
| `npm run db:clean` | Membersihkan seluruh residu data pengujian (QA test) di database MySQL secara tuntas |
| `npm test` | Menjalankan comprehensive QA test suite (350 checks audit v1.5.5 + 27 checks DB11 + 1,154 UAT scenarios) |
| `npm run test:mysql` | Menjalankan 14 checks end-to-end integration test terhadap Express API & MySQL `database_imsoxycom` (dengan auto-cleanup pre & post test) |
| `npm run test:all` | Menjalankan seluruh test suite (total 1,545 checks, 100% Pass) |
| `npm run build` | Menjalankan Vite build dari `index.html` dan `public/` ke folder `dist/` |
| `npm run preview` | Menjalankan preview lokal dari isi folder `dist/` pada port 3002 |
| `npm run deploy` | Melakukan build otomatis lalu deploy ke Firebase Hosting |

---

## 9. Pedoman Wajib untuk AI Agent (Golden Rules)

1. **Pertahankan Pendekatan Modular Vanilla JS:**
   * Jangan pernah menggabungkan file-file di dalam `public/` menjadi satu file besar.
   * Lakukan pengeditan pada modul spesifik yang bertanggung jawab (`auth.js`, `core.js`, `db.js`, `ops.js`, `monitor.js`, `export.js`, `speaker-alert.js`).
2. **Sinkronisasi Build (`dist/`):**
   * Folder produksi yang di-host di Firebase adalah `dist/`.
   * Setelah mengedit file di `public/` atau `index.html`, **selalu jalankan `npm test` atau `npm run build`** agar file di `dist/` sinkron.
3. **Cache Busting di `index.html`:**
   * Jika mengedit script di `public/*.js`, naikkan query string versinya di bagian bawah `index.html` (misal: `?v=1.5.3-sync2` $\rightarrow$ `?v=1.5.3-sync3`) agar browser klien tidak tertahan cache lama.
4. **Integritas Formula SLA & RBAC:**
   * Jangan mengubah batasan waktu SLA (Antrian 2 jam, Bongkar 4 jam, Armada 16 jam).
   * Jangan mengizinkan akses `canForceDb2Ways` pada role non-Superuser kecuali diubah via antarmuka Role Management.
5. **Kebersihan Database dari Data Pengujian (Zero Test Residue):**
   * Setiap pengujian integrasi database MySQL (`npm run test:mysql`) **WAJIB MEMBERSIHKAN SELURUH DATA UJI COBA (Clean Teardown)**.
   * Tidak boleh ada baris data test (`TEST-*`, `BA-TEST-*`, `SCH-TEST-*`, `SKU-TEST-*`, `NOTIF-TEST-*`, foto dummy, dsb) yang tersisa di tabel manapun setelah pengujian selesai.
   * Nomor antrian operasional dan daily sequence harian **tidak boleh rusak atau terkontaminasi nomor dummy pengujian** (gunakan tanggal dummy khusus pengujian seperti `1999-01-01` dan bersihkan sequence-nya setelah selesai).
6. **Verifikasi Selalu dengan `npm test` & `npm run test:all`:**
   * Sebelum menyelesaikan sesi, pastikan `npm test` dan `npm run test:all` menghasilkan 100% Pass dan database tetap bersih tanpa residu.
7. **Sinkronisasi AI-Brain (Second Brain Persistence):**
   * Proyek ini terhubung dengan Obsidian Vault di `./AI-Brain/` (atau `C:/Users/User - IDE/OneDrive/Desktop/Aplikasi Delva/Inbound Management System/IMS SQL/AI-Brain/`).
   * Seluruh file dokumentasi `.md` proyek disimpan dan diakses eksklusif melalui folder `./AI-Brain/`.
   * Setiap awal sesi, periksa `AI-Brain/CURRENT_TASK_SQL.md` dan `AI-Brain/DECISIONS_SQL.md` untuk memahami konteks terakhir.
   * Setiap selesai tugas penting, update progres di `AI-Brain/CURRENT_TASK_SQL.md` dan `AI-Brain/DECISIONS_SQL.md`.
