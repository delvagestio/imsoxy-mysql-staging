# PROJECT_IMS_SQL.md — Dokumen Spesifikasi Sistem Lengkap
## Inbound Management System (IMS) — Oxygen Commerce Warehouse Bekasi
**Versi Sistem:** `v1.5.5` (MySQL Relational + Dual-Engine Architecture)  
**Pengembang:** Delva Gestio  
**Hak Cipta:** &copy; 2026 Delva Gestio. All rights reserved.

> **Tautan Terkait (Brain Graph):**  
> [[CURRENT_TASK_SQL]] • [[DECISIONS_SQL]] • [[RELEASE_NOTES_SQL]] • [[GEMINI_SQL]]

---

## 1. Deskripsi Eksekutif Sistem

**Inbound Management System (IMS)** adalah platform perangkat lunak manajemen operasional terintegrasi kelas enterprise yang dirancang khusus untuk mengelola, melacak, memantau, dan mengaudit seluruh siklus hidup proses inbound logistik di **Oxygen Commerce Warehouse Bekasi**.

Sistem ini memfasilitasi koordinasi lintas divisi secara *real-time* tanpa jeda, meliputi:
- **Divisi Security (Pos Gerbang):** Registrasi armada masuk (*Gate-In*), alokasi nomor antrian unik harian, verifikasi dokumen fisik sopir, pengambilan foto armada dengan *watermark Canvas*, serta proses checkout keluar (*Gate-Out*).
- **Divisi QC Inbound (Bongkar Muat):** Pelaksanaan proses bongkar fisik di *loading dock*, dokumentasi foto bertahap (Mulai Bongkar, Selesai Bongkar, Penataan Palet), penghitungan jumlah palet & koli, serta audit SLA antrian dan bongkar.
- **Divisi Admin Inbound:** Verifikasi dokumen resmi Surat Jalan (SJ), Purchase Order (PO), Delivery Order (DO), penginputan rincian kuantitas Pcs/Koli, pengunggahan berkas digital PDF, dan penerbitan Berita Acara (BA) Fisik.
- **Divisi Koordinator & Leader Inbound:** Supervisi SLA operasional, investigasi keterlambatan, manajemen pengguna & role matriks RBAC, serta analitik performa harian.
- **Divisi BD Partnership & Supplier (Seller):** Reservasi jadwal kedatangan inbound (*Schedule Inbound*), pemantauan kalender operasional (Harian/Mingguan/Bulanan), serta tindak lanjut kendala barang (*Follow-Up Seller/BD*) seperti barang *damage*, *near-expired* (NED), atau ketidaksesuaian kemasan.

### Karakteristik Desain & Filosofi Rekayasa
1. **Vanilla JavaScript Modular Murni (ES6+):** Aplikasi dibangun tanpa ketergantungan pada runtime framework berat (bukan React/Vue/Angular), melainkan modular murni dengan pemisahan logika yang rapi di folder `public/`, dikompilasi menggunakan Vite untuk performa ultra-cepat dan rendering DOM instan.
2. **Dual-Engine Architecture:** Menggabungkan arsitektur REST API modern (`/api/...`) dan Firebase RTDB Compatibility Layer (`/oxygen_bekasi/*.json`) yang diproses 100% oleh basis data relasional **MySQL (`database_imsoxycom`)** dengan *Server-Sent Events (SSE)* untuk sinkronisasi multi-klien secara *real-time*.
3. **Offline-First & Local Cache IndexedDB:** Menyimpan salinan data lokal di browser untuk meminimalkan latensi antarmuka pengguna, menjamin aplikasi tetap dapat diakses meski jaringan lokal mengalami gangguan sesaat.
4. **Keamanan Berkas & Watermark Digital:** Seluruh bukti foto dilengkapi stempel *watermark* otomatis berbasis Canvas API di sisi browser untuk mencegah manipulasi waktu dan lokasi kejadian.

---

## 2. Arsitektur Basis Data MySQL (`database_imsoxycom`)

Basis data relasional MySQL menggunakan skema terstruktur dengan 17 tabel yang dikelompokkan ke dalam 8 domain fungsional:

```
                    ┌─────────────────────────┐
                    │    inbound_schedules    │
                    └────────────┬────────────┘
                                 │ 1:N (Optional)
                                 ▼
┌──────────────────────┐  1:1  ┌─────────────────────────┐  1:1  ┌──────────────────────────┐
│ inbound_photos_gate  │◄──────┤      inbound_gate       ├──────►│     inbound_unloading    │
└──────────────────────┘       │  (Entitas Sentral Pos)  │       └─────────────┬────────────┘
                               └───────────┬─────────────┘                     │ 1:1
                                           │                                   ▼
                                           │ 1:1                 ┌──────────────────────────┐
                                           ├────────────────────►│ inbound_photos_unloading │
                                           │                     └──────────────────────────┘
                                           │ 1:1                 ┌──────────────────────────┐
                                           ├────────────────────►│  inbound_pdf_documents   │
                                           │                     └──────────────────────────┘
                                           │ 1:N                 ┌──────────────────────────┐
                                           ├────────────────────►│    inbound_followups     │
                                           │                     └─────────────┬────────────┘
                                           │                                   │ 1:N
                                           │                                   ▼
                                           │                     ┌──────────────────────────┐
                                           │                     │inbound_followup_submiss..│
                                           │                     └──────────────────────────┘
                                           │ 1:N                 ┌──────────────────────────┐
                                           ├────────────────────►│    ba_document_armada    │
                                           │                     └─────────────┬────────────┘
                                           │                                   │ N:1
                                           │ 1:N                               ▼
                                           ├────────────────────►┌──────────────────────────┐
                                           │                     │       ba_documents       │
                                           │                     └─────────────┬────────────┘
                                           │                                   │ 1:N
                                           │                                   ▼
                                           │                     ┌──────────────────────────┐
                                           │                     │    ba_document_lines     │
                                           │                     └─────────────▲────────────┘
                                           │                                   │ N:1
                                           │                     ┌─────────────┴────────────┐
                                           │                     │        master_sku        │
                                           │                     └──────────────────────────┘
                                           │ 1:N                 ┌──────────────────────────┐
                                           └────────────────────►│  activity_notifications  │
                                                                 └──────────────────────────┘
```

### Rincian 17 Tabel Basis Data

#### 1. Domain: Operasional Pos Gerbang
* **`inbound_gate` (Entitas Utama Pos Gerbang):**
  * `id` (`VARCHAR(64)` PK): Format `INB-<timestamp_ms>`.
  * `no_antrian` (`VARCHAR(10)`): Nomor urut harian (`001`, `002`, dst).
  * `tanggal` (`DATE` INDEX): Tanggal kedatangan fisik armada.
  * `no_polisi` (`VARCHAR(20)` INDEX): Nomor plat kendaraan pengangkut.
  * `tipe_kendaraan` (`VARCHAR(50)`): Jenis armada (Blindvan, CDE, CDD, Fuso, Mobil Pribadi, Motor Kurir).
  * `nama_driver` (`VARCHAR(100)`): Nama pengemudi.
  * `no_hp_driver` (`VARCHAR(25)`): Kontak pengemudi.
  * `nama_supplier` (`VARCHAR(150)`): Nama entitas vendor / PT supplier.
  * `status` (`VARCHAR(20)` INDEX): Status operasional (`Masuk`, `Sedang Dibongkar`, `Finish Unloading QC`, `Selesai Lengkap (QC + SJ/PO/DO)`, `Keluar`, `Ditolak`).
  * `waktu_masuk` (`DATETIME`): Stempel waktu kedatangan pos masuk.
  * `security_masuk` (`VARCHAR(100)`): Petugas security pos masuk.
  * `waktu_keluar` (`DATETIME`): Stempel waktu checkout pos keluar.
  * `security_keluar` (`VARCHAR(100)`): Petugas security pos keluar.
  * `catatan` (`TEXT`): Catatan khusus pos gerbang.
  * `schedule_id` (`VARCHAR(64)`): Kunci referensi ke `inbound_schedules` (jika ada reservasi).
  * `has_foto_masuk` / `has_foto_keluar` (`TINYINT(1)`): Flag ketersediaan foto.
  * `created_at_ms` / `updated_at_ms` (`BIGINT(20)`): Penanda sinkronisasi waktu epoch.

* **`daily_queue_sequence` (Engine Nomor Antrian Harian):**
  * `tanggal` (`DATE` PK): Tanggal operasional kerja.
  * `last_sequence` (`INT(11)`): Nomor urut terakhir yang dialokasikan (otomatis me-reset ke `0` saat pergantian tanggal).
  * `updated_at` (`TIMESTAMP`): Waktu pembaruan nomor terakhir.

#### 2. Domain: Proses Bongkar Muat & QC
* **`inbound_unloading` (Aktivitas Bongkar & Evaluasi SLA):**
  * `inbound_id` (`VARCHAR(64)` PK): Relasi 1:1 ke `inbound_gate.id`.
  * `nama_brand` (`VARCHAR(100)`): Merek produk yang dibongkar.
  * `unloading_status` (`VARCHAR(50)` INDEX): Status tahapan bongkar.
  * `qc_officer` (`VARCHAR(100)`): Petugas QC pemeriksa barang.
  * `admin_sj_officer` (`VARCHAR(100)`): Petugas admin input dokumen SJ.
  * `admin_pdf_sj_officer` (`VARCHAR(100)`): Petugas admin pengunggah file PDF.
  * `total_koli` / `total_pcs` / `total_palet` (`INT(11)`): Kuantitas fisik barang bongkar.
  * `waktu_start_unloading` (`DATETIME`): Mulai bongkar (Foto 1).
  * `waktu_finish_unloading` (`DATETIME`): Selesai bongkar (Foto 2 & 3).
  * `waktu_upload_sj` (`DATETIME`): Waktu submit input koli/pcs & Foto 4 SJ.
  * `waktu_upload_pdf_sj` (`DATETIME`): Waktu submit berkas PDF digital.
  * `alasan_late_antrian` (`TEXT`): Alasan jika waktu tunggu antrian $> 2$ jam.
  * `alasan_delay_bongkar` (`TEXT`): Alasan jika durasi bongkar $> 4$ jam.
  * `has_foto_start`, `has_foto_finish`, `has_foto_barang`, `has_foto_dokumen`, `has_pdf_sj_do` (`TINYINT(1)`): Flag kelengkapan berkas fisik.

#### 3. Domain: Media & Berkas Digital
* **`inbound_photos_gate`:**
  * `inbound_id` (`VARCHAR(64)` PK): Relasi 1:1 ke `inbound_gate.id`.
  * `foto_masuk` (`LONGTEXT`): Base64 data URL foto Gate-In ber-watermark.
  * `foto_keluar` (`LONGTEXT`): Base64 data URL foto Gate-Out ber-watermark.
* **`inbound_photos_unloading`:**
  * `inbound_id` (`VARCHAR(64)` PK): Relasi 1:1 ke `inbound_gate.id`.
  * `foto_start_unloading` (`LONGTEXT`): Foto 1 (Armada mulai dibongkar).
  * `foto_finish_unloading` (`LONGTEXT`): Foto 2 (Armada selesai/kosong).
  * `foto_barang_unloading` (`LONGTEXT`): Foto 3 (Susunan palet & barang).
  * `foto_dokumen_unloading` (`LONGTEXT`): Foto 4 (Fisik Surat Jalan / PO / DO).
* **`inbound_pdf_documents`:**
  * `inbound_id` (`VARCHAR(64)` PK): Relasi 1:1 ke `inbound_gate.id`.
  * `pdf_sj_do_filename` (`VARCHAR(255)`): Nama asli dokumen PDF.
  * `pdf_sj_do_filesize` (`BIGINT(20)`): Ukuran file PDF dalam bytes.
  * `pdf_sj_do_data` (`LONGTEXT`): Konten berkas PDF ter-encode Base64 (mendukung berkas hingga 60MB).

#### 4. Domain: Berita Acara (BA) Inbound Fisik
* **`ba_documents` (Header Berita Acara):**
  * `id` (`VARCHAR(64)` PK): Format `BA-<timestamp_ms>`.
  * `nama_supplier` (`VARCHAR(150)` INDEX): Nama supplier penerima BA.
  * `tanggal` (`DATE` INDEX): Tanggal penerbitan BA.
  * `tipe_kunjungan` (`VARCHAR(50)`): Jenis kunjungan / kendala.
  * `leader_inbound` (`VARCHAR(100)`): Leader penanggung jawab verifikasi.
  * `pic_inbound` (`TEXT`): Tim pelaksana lapangan.
* **`ba_document_lines` (Rincian SKU Selisih / Kerusakan):**
  * `id` (`INT(11)` PK Auto-Increment).
  * `ba_document_id` (`VARCHAR(64)` INDEX): FK ke `ba_documents.id`.
  * `no_sj` (`VARCHAR(100)`): Nomor Surat Jalan terkait.
  * `sku` (`VARCHAR(100)` INDEX): Kode SKU barang bermasalah.
  * `nama_barang` (`VARCHAR(255)`), `varian` (`VARCHAR(100)`).
  * `qty_surat_jalan`, `qty_fisik`, `selisih` (`INT(11)`): Angka komparasi.
  * `kondisi_barang` / `kategori_tolakan` (`VARCHAR(100)`): Kerusakan/kekurangan.
  * `foto_barang` (`LONGTEXT`): Foto bukti fisik kendala per baris SKU.
* **`ba_document_armada` (Jembatan Many-to-Many BA & Armada):**
  * `id` (`INT(11)` PK Auto-Increment).
  * `ba_document_id` (`VARCHAR(64)` INDEX): FK ke `ba_documents.id`.
  * `inbound_id` (`VARCHAR(64)`): Referensi armada `inbound_gate.id`.
  * `no_antrian`, `no_polisi`, `nama_driver`.

#### 5. Domain: Follow-Up Kendala Seller / BD
* **`inbound_followups` (Header Kasus Kendala):**
  * `id` (`VARCHAR(64)` PK): Format `FU-<inbound_id>`.
  * `inbound_id` (`VARCHAR(64)` INDEX): FK ke `inbound_gate.id`.
  * `status_fu_seller` (`VARCHAR(50)` INDEX): `Waiting Feedback`, `Done Feedback`.
  * `kolom_fu_seller` (`VARCHAR(150)`): Kategori kendala (`BARANG DAMAGE`, `BARANG NED`, `KEMASAN BERBEDA`, dll).
  * `waktu_fu_seller` (`DATETIME`): Stempel waktu pertama pengajuan kendala.
  * `waktu_done_feedback` (`DATETIME`): Stempel waktu penyelesaian seluruh kendala.
* **`inbound_followup_submissions` (Log Riwayat Submisi Multi-Kasus):**
  * `id` (`VARCHAR(64)` PK): ID pengajuan mandiri.
  * `fu_header_id` (`VARCHAR(64)` INDEX): FK ke `inbound_followups.id`.
  * `waktu` (`DATETIME`), `pengirim` (`VARCHAR(100)`), `catatan` (`TEXT`).
  * `is_done` (`TINYINT(1)`): Status terselesaikan untuk item kendala ini.
  * `waktu_done_feedback`, `petugas_done_feedback`, `catatan_done_feedback`.
  * `fotos` (`LONGTEXT`): Bukti-bukti foto pendukung kendala.

#### 6. Domain: Perencanaan & Master Data
* **`inbound_schedules` (Reservasi Kedatangan Supplier):**
  * `id` (`VARCHAR(64)` PK): Format `SCH-<timestamp_ms>`.
  * `tanggal_kedatangan` (`DATE` INDEX): Tanggal rencana tiba di gudang.
  * `nama_pt_supplier` (`VARCHAR(150)` INDEX), `nama_brand` (`VARCHAR(100)`).
  * `qty_pcs` (`INT(11)`), `keterangan` (`TEXT`).
  * `status` (`VARCHAR(50)` INDEX): `Belum Datang`, `Sudah di Gudang`, `Sedang Bongkar`, `Selesai Bongkar`, `Done`, `Reschedule`.
  * `list_nomor_in` (`LONGTEXT`): Array JSON nomor ASN/IN (Multi-tag chips).
  * `list_nomor_po` (`LONGTEXT`): Array JSON nomor PO (Multi-tag chips).
  * `rescheduled_to_date` / `rescheduled_from_date` (`DATE`): Riwayat pemindahan jadwal.
* **`master_sku` (Katalog SKU Gudang):**
  * `id` / `kode_sku` (`VARCHAR(100)` PK/INDEX): Barcode/Kode SKU unik barang.
  * `sku_deskripsi` (`VARCHAR(255)`), `sku_varian` (`VARCHAR(100)`).
  * `status` (`ENUM('Active', 'Inactive')` INDEX).
  * `gross_weight_gr`, `net_weight_gr` (`DECIMAL(12,2)`): Berat kotor & bersih (gram).
  * `length_cm`, `width_cm`, `height_cm` (`DECIMAL(10,2)`): Dimensi fisik (cm).
  * `cbm_m3` (`DECIMAL(12,6)`): Volume otomatis meter kubik ($P \times L \times T / 1.000.000$).
  * `sku_rules` (`ENUM('FEFO', 'FIFO', 'LIFO')`): Prioritas alur barang keluar gudang.

#### 7. Domain: Keamanan, Autentikasi & RBAC
* **`users` (Akun Pengguna Sistem):**
  * `id` (`INT(11)` PK Auto-Increment).
  * `username` (`VARCHAR(50)` UNIQUE): ID akun login unik.
  * `password` (`VARCHAR(255)`): Kredensial autentikasi.
  * `full_name` (`VARCHAR(100)`): Nama lengkap resmi personel.
  * `role` (`VARCHAR(50)` INDEX): FK ke `roles.role_name`.
  * `email`, `phone`, `birth_date`, `gender`, `department`.
  * `is_active` (`TINYINT(1)`): Status keaktifan akun (1 = Aktif, 0 = Nonaktif).
* **`roles` (Matriks Hak Akses RBAC):**
  * `role_name` (`VARCHAR(50)` PK): Nama role baku.
  * `is_system` (`TINYINT(1)`): Penanda role sistem inti (`Superuser`).
  * 33 kolom izin boolean granular (`can_input_inbound`, `can_view_pending`, `can_edit_active_vehicle`, `can_edit_active_vehicle_photo`, `can_process_unloading`, `can_upload_pdf_sj_do`, `can_manage_ba_inbound`, `can_force_db_2ways`, `can_manage_master_sku`, `can_input_schedule_inbound`, dst).

#### 8. Domain: Sistem, Audit Log & Koordinasi
* **`activity_notifications` (Audit Trail & Log Notifikasi):**
  * `id` (`VARCHAR(64)` PK): ID aktivitas.
  * `type` (`VARCHAR(50)`): Kategori aktivitas (`GATE_IN`, `UNLOADING_START`, `FU_SELLER`, dll).
  * `title` (`VARCHAR(150)`), `message` (`TEXT`), `actor` (`VARCHAR(100)` INDEX).
  * `record_id` (`VARCHAR(64)`): Kaitan ID transaksi armada/dokumen.
  * `created_at` (`DATETIME` INDEX): Stempel waktu kejadian.
* **`system_meta_sync` (Sinkronisasi Antarmesin & SSE Coordinator):**
  * `module` (`VARCHAR(50)` PK): Modul yang dipantau (`GATE_COORDINATOR`, `UNLOADING`, `SCHEDULE`, `MASTER_SKU`).
  * `updated_at_ms` (`BIGINT(20)`): Timestamp pembaruan data terakhir dalam milidetik.
  * `last_record_id` (`VARCHAR(64)`), `last_action` (`VARCHAR(50)`).

---

## 3. Kredensial Bawaan & Matriks 9 Role Pengguna

### Akun Bawaan Utama
* **Username:** `superuser`
* **Password:** `123456`
* **Role:** `Superuser` (Hak akses mutlak ke seluruh modul dan pengaturan sistem).

### Matriks 9 Role Operasional

| No | Nama Role | Cakupan Tugas & Hak Akses Utama |
| :---: | :--- | :--- |
| 1 | **Superuser** | Akses penuh ke seluruh menu, Role Management, Force 2-Ways Sync, Master SKU, Hapus Data, Pengaturan Cloud. |
| 2 | **Koordinator** | Supervisi alur gudang, monitoring antrian aktif, approval SLA delay, input BA Inbound, kelola akun tim. |
| 3 | **Leader Inbound** | Memimpin regu kerja inbound, memverifikasi hasil bongkar QC dan dokumen BA Inbound. |
| 4 | **Komandan Security** | Supervisi pos gerbang, input Gate-In, eksekusi Gate-Out, monitor antrian parkir gudang. |
| 5 | **Security** | Registrasi armada Gate-In, pengambilan foto armada masuk/keluar, cetak nomor antrian, eksekusi checkout Gate-Out. |
| 6 | **QC Inbound** | Pelaksanaan proses bongkar fisik di dock, upload Foto 1 (Start), Foto 2 (Finish), Foto 3 (Pallet), input koli & brand, pembuatan Berita Acara (BA). |
| 7 | **Admin Inbound** | Upload Foto 4 (Surat Jalan/PO/DO), upload berkas digital PDF, input Pcs & Koli akhir, finalisasi status selesai lengkap, ekspor laporan Excel/PDF. |
| 8 | **BD Partnership** | Memantau jadwal kedatangan brand binaan, menindaklanjuti kasus kendala barang (FU Seller), input feedback resolusi seller. |
| 9 | **Seller** | Reservasi mandiri jadwal kedatangan inbound (*Schedule Inbound*), monitoring kalender kedatangan, melihat status penerimaan barang. |

---

## 4. Alur Kerja Siklus Hidup Operasional (Operational Lifecycle)

```
[Supplier Reservasi Jadwal] ── (Cutoff 20.00 WIB) ──► Terdaftar di Kalender Monitoring
                                                                  │
                                                                  ▼
[Armada Tiba di Gerbang] ── (Security Input Gate-In) ──► Nomor Antrian Harian (001...)
                                                          Foto Masuk + Watermark Canvas
                                                          Status: "Masuk"
                                                                  │
                                                                  ▼
[Dock Bongkar Muat] ───── (QC Inbound) ───────────────► Foto 1 (Start Unloading)
                                                          Status: "Sedang Dibongkar"
                                                          Evaluasi SLA Antrian (Max 2 Jam)
                                                                  │
                                                                  ▼
[Selesai Bongkar Fisik] ── (QC Inbound) ───────────────► Foto 2 (Armada Kosong)
                                                          Foto 3 (Susunan Palet Barang)
                                                          Input Brand & Jumlah Palet
                                                          Status: "Finish Unloading QC"
                                                          Evaluasi SLA Bongkar (Max 4 Jam)
                                                                  │
                                                                  ├─► Ada Kendala? ──► [Modul FU Seller/BD]
                                                                  │                     Log Masalah & Foto
                                                                  │                     Multi-Submission
                                                                  ▼
[Administrasi Dokumen] ── (Admin Inbound) ────────────► Foto 4 (Fisik Surat Jalan)
                                                          Upload Berkas PDF SJ/PO/DO
                                                          Input Total Pcs & Total Koli
                                                          Status: "Selesai Lengkap (QC+SJ)"
                                                                  │
                                                                  ├─► Ada Selisih/Rusak? ──► [Terbitkan BA Inbound]
                                                                  │                           Tanda Tangan Digital
                                                                  │                           Export PDF Formal
                                                                  ▼
[Pos Keluar Gerbang] ──── (Security Gate-Out) ────────► Foto Keluar + Watermark Canvas
                                                          Status: "Keluar"
                                                          Evaluasi Turnaround (Max 16 Jam)
```

---

## 5. Fitur-Fitur Unggulan Sistem

1. **Engine Nomor Urut Antrian Harian (`queue-seq.js`):**
   * Alokasi otomatis nomor urut antrian (`001`, `002`, `003`...).
   * Dilengkapi *sequence lock* anti duplikasi dan reset otomatis ke `001` setiap pergantian tanggal kalender.
2. **Sistem Watermark Otomatis Berbasis Canvas API:**
   * Setiap foto Gate-In, Gate-Out, maupun foto kendala secara otomatis distempel teks formal:
     `OXYGEN COMMERCE WH BEKASI • GATE-MASUK • TIMESTAMP: YYYY-MM-DD HH:mm:ss WIB`.
3. **Modul Schedule Inbound & Kalender Interaktif (3 Mode):**
   * **Daily, Weekly, Monthly View** terintegrasi dengan daftar Hari Libur Nasional resmi Indonesia.
   * **Aturan Cutoff Jam 20.00 WIB:** Pendaftaran $< 20.00$ WIB tercepat adalah H+1; pendaftaran $\ge 20.00$ WIB otomatis melompat ke H+2.
   * **Larangan Hari Berjalan & Hari Libur:** Dilarang mendaftar untuk hari yang sama (*same-day*) atau tanggal lampau, serta otomatis melompati hari Minggu dan hari libur operasional.
   * **Multi-Input Tag Chips:** Mendukung pengisian banyak nomor ASN/IN dan nomor PO secara dinamis.
4. **Manajemen Kendala Multi-Submission Follow-Up Seller/BD:**
   * Pencatatan riwayat kendala terperinci (*Barang Damage, NED $\le 18$ bulan, Kemasan Berbeda*).
   * Fitur *Done Feedback* per item kendala maupun *Done Sekaligus*.
5. **Penyimpanan Berkas Digital PDF Dokumen SJ/PO/DO:**
   * Unggah dokumen PDF hingga ukuran besar (didukung buffer Express 60MB & MySQL `LONGTEXT`).
   * Terbuka untuk diunduh dan dipratinjau langsung di browser.
6. **Berita Acara (BA) Inbound & Tanda Tangan Digital:**
   * Komparasi rincian kuantitas fisik vs dokumen per baris SKU.
   * Cetak dokumen formal dan ekspor PDF resmi via `jsPDF` + `AutoTable`.
7. **Katalog Master SKU Gudang (2.051+ SKU):**
   * Perhitungan otomatis volume CBM ($m^3$) berbasis formula: $\frac{\text{Panjang} \times \text{Lebar} \times \text{Tinggi}}{1.000.000}$.
   * Aturan perputaran barang: FEFO (*First Expired First Out*), FIFO, LIFO.
   * Impor dan ekspor massal via berkas Excel (`SheetJS XLSX`).
8. **Pengawasan SLA Otomatis & Notifikasi Audio:**
   * Peringatan suara armada tiba (*Text-To-Speech* & lonceng audio Web Speech API).
   * Deteksi otomatis keterlambatan SLA: Antrian ($> 2$ jam), Bongkar ($> 4$ jam), Turnaround ($> 16$ jam) dengan form wajib pengisian alasan keterlambatan.

---

## 6. Konfigurasi Lingkungan & Perintah Operasional

### Port & Alamat Akses Layanan

| Komponen | Port Default | Alamat Akses | Keterangan |
| :--- | :---: | :--- | :--- |
| **Express Backend API** | `5000` | `http://localhost:5000/` | REST API, SSE Stream, dan koneksi ke MySQL |
| **Vite Dev Server** | `3000` / `3002` | `http://localhost:3002/` | Frontend HMR bundler, mem-proxy `/api` ke port 5000 |
| **MySQL Server** | `3306` | `127.0.0.1:3306` | MariaDB / MySQL Server (`database_imsoxycom`) |

### Skrip Perintah Penting (NPM Scripts)

```bash
# Menjalankan dev server frontend Vite di port alternatif 3002
npm run dev -- --port 3002

# Menjalankan backend Express REST API & SSE Server di port 5000
npm run server

# Menjalankan seluruh test suite QA komprehensif (1.545 checks, 100% Pass)
npm run test:all

# Membersihkan seluruh data uji coba tanpa meninggalkan residu di MySQL
npm run db:clean

# Melakukan kompilasi produksi ke folder dist/
npm run build
```
