# DECISIONS.md — Catatan Keputusan Arsitektur & Rekayasa Sistem (ADR)
## Inbound Management System (IMS) — Oxygen Commerce Warehouse Bekasi
**Dokumentasi Arsitektur Resmi** &bull; Disusun oleh: Delva Gestio

> **Tautan Terkait (Brain Graph):**  
> [[PROJECT_IMS_SQL]] • [[CURRENT_TASK_SQL]] • [[RELEASE_NOTES_SQL]] • [[GEMINI_SQL]]

---

## 1. ADR-001: Migrasi dari Multi-Cluster Firebase RTDB (11 Database) ke MySQL Relational Database (`database_imsoxycom`)

### Status:
**DITERIMA & DIIMPLEMENTASIKAN (v1.5.5)**

### Konteks & Latar Belakang Masalah:
Pada versi awal, sistem mengandalkan Firebase Realtime Database (RTDB). Seiring pertumbuhan volume operasional di Oxygen Commerce Warehouse Bekasi:
1. **Ledakan Beban Kuota & Biaya Bandwidth:** Penyimpanan foto beresolusi tinggi (bukti Gate-In/Out, 4 foto tahapan QC) dan dokumen PDF Surat Jalan berukuran puluhan megabyte dalam format string Base64 menyebabkan kuota unduhan Firebase cepat habis (*bandwidth quota exhaustion*).
2. **Fragmentasi Data 11 Klaster:** Untuk memitigasi limitasi koneksi simultan Firebase, tim terpaksa memecah beban ke dalam 11 URL basis data terpisah (`db1` s/d `db11`). Hal ini menciptakan kompleksitas arsitektur yang sangat tinggi, risiko *desynchronization*, dan kesulitan konsistensi data.
3. **Ketiadaan Transaksi ACID & Query Relasional:** Firebase RTDB (NoSQL hierarchical JSON) tidak mendukung transaksi relasional lintas entitas, kueri *join*, pengindeksan gabungan kompleks, maupun integritas referensial antar entitas (misalnya: armada $\leftrightarrow$ jadwal $\leftrightarrow$ berita acara $\leftrightarrow$ master SKU).

### Keputusan:
Memigrasikan basis data inti aplikasi ke basis data relasional **MySQL / MariaDB (`database_imsoxycom`)** yang di-host pada infrastruktur server lokal/internal.

### Konsekuensi & Keuntungan:
* **Zero Cloud Bandwidth Cost:** Seluruh transfer data teks, gambar Base64 (`LONGTEXT`), dan dokumen PDF tersimpan di MySQL lokal tanpa batasan kuota cloud berbayar.
* **Integritas ACID Terjamin:** Dukungan transaksi penuh (`withTransaction()`) mencegah kondisi *race condition* pada nomor urut antrian harian dan data bongkar muat.
* **Performa Kueri Relasional:** Kemampuan relasi tabel (Foreign Keys, Inner/Left Join, GROUP BY) memungkinkan pelaporan analitik instan tanpa harus mengunduh seluruh pohon JSON ke browser.

---

## 2. ADR-002: Arsitektur Dual-Engine (REST API Modern + Firebase RTDB Compatibility Layer)

### Status:
**DITERIMA & DIIMPLEMENTASIKAN**

### Konteks:
Frontend aplikasi dibangun dengan modul Vanilla JavaScript yang matang (`public/db.js`, `public/core.js`, `public/ops.js`) yang memanggil pola endpoint Firebase RTDB (`.json`) dan memanfaatkan *EventSource SSE* untuk koordinasi real-time. Menulis ulang seluruh modul frontend secara total ke format REST murni akan berisiko memunculkan regresi *bug* pada 6 modul operasional yang sudah berjalan stabil.

### Keputusan:
Membangun **Compatibility Layer** di backend Express:
1. Endpoint `/oxygen_bekasi/*.json` dihandle oleh `server/routes/compat.js` yang secara transparan membaca dan menulis ke tabel MySQL `database_imsoxycom`.
2. Menyediakan endpoint Server-Sent Events (SSE) `/oxygen_bekasi/meta.json` dan `/api/meta/stream` via `server/sse/sseHub.js` untuk menjaga mekanisme *silent realtime refresh* pada frontend tanpa perlu mereload browser.
3. Menyediakan router REST API modern (`/api/...`) di `server/routes/api.js` untuk integrasi baru, skrip audit, dan modul analitik masa depan.

### Keuntungan:
* **Nol Waktu Henti & Bebas Regresi:** Frontend tidak memerlukan perombakan arsitektur besar. Modul `public/` tetap stabil 100%.
* **Kompatibilitas Penuh:** Sistem mendapatkan performa dan ketangguhan MySQL namun tetap mempertahankan kemudahan komunikasi data real-time ala Firebase RTDB.

---

## 3. ADR-003: Alokasi Port Jaringan & Mekanisme Failover Port (Port 5000 & 3002)

### Status:
**DITERIMA & DIIMPLEMENTASIKAN**

### Konteks:
Aplikasi memerlukan backend Express (melayani REST API, SSE, koneksi pool MySQL2) dan dev server Vite (melayani static assets, HMR, bundling). Standar port dev Vite (`3000` atau `3001`) sering kali bertabrakan dengan layanan lain yang sedang berjalan di komputer operasional pengembang.

### Keputusan:
1. **Backend Express:** Ditetapkan secara konsisten pada **Port 5000** (`http://localhost:5000/`).
2. **Frontend Vite Dev Server:** Dikonfigurasi dinamis. Jika port 3000 atau 3001 sedang sibuk, dev server dialokasikan ke **Port 3002** (`http://localhost:3002/`).
3. **Proxying Vite:** Vite mengarahkan seluruh panggilan `/api` dan `/oxygen_bekasi` ke `http://localhost:5000`, sehingga aplikasi klien di port 3002 dapat berkomunikasi tanpa terkendala isu CORS (*Cross-Origin Resource Sharing*).

---

## 4. ADR-004: Pemisahan Tabel Khusus untuk Berkas Ukuran Besar (Media Foto & Dokumen PDF)

### Status:
**DITERIMA & DIIMPLEMENTASIKAN**

### Konteks:
Foto armada masuk/keluar, 4 foto proses bongkar, dan file PDF Surat Jalan memiliki ukuran berkas yang sangat besar (ratusan kilobyte hingga puluhan megabyte dalam string Base64). Jika kolom foto tersebut disatukan di tabel transaksional utama (`inbound_gate` atau `inbound_unloading`), maka setiap query monitoring antrian (`SELECT * FROM inbound_gate`) akan membebani memori server (*RAM buffer bloat*) dan memperlambat transmisi data ke klien.

### Keputusan:
Memisahkan data media ke dalam 3 tabel terisolasi dengan relasi 1:1:
1. `inbound_photos_gate`: Khusus menampung `foto_masuk` dan `foto_keluar`.
2. `inbound_photos_unloading`: Khusus menampung `foto_start_unloading`, `foto_finish_unloading`, `foto_barang_unloading`, dan `foto_dokumen_unloading`.
3. `inbound_pdf_documents`: Khusus menampung berkas digital PDF Surat Jalan, PO, dan DO.

### Keuntungan:
* Query monitoring antrian harian di tabel `inbound_gate` dan `inbound_unloading` berjalan secepat kilat (hanya memproses string metadata teks ringan).
* Data foto dan PDF hanya ditarik dari database saat pengguna secara eksplisit membuka modal *Bukti Foto* atau melihat lampiran PDF.

---

## 5. ADR-005: Watermarking Otomatis di Sisi Klien (HTML5 Canvas API)

### Status:
**DITERIMA & DIIMPLEMENTASIKAN**

### Konteks:
Setiap bukti foto yang diambil oleh Security atau QC Inbound wajib diverifikasi keasliannya melalui stempel teks (*watermark*) resmi berisi nama gudang, jenis kejadian (GATE-MASUK / GATE-KELUAR), dan stempel waktu WIB yang presisi.

### Keputusan:
Pemrosesan stempel watermark dilakukan langsung pada sisi peramban klien menggunakan **HTML5 Canvas API** sebelum berkas diubah ke format Base64 dan dikirim ke server.

### Keuntungan:
* Menghemat siklus CPU server secara signifikan karena kompresi dan manipulasi grafis dikerjakan oleh perangkat klien masing-masing.
* Menjamin foto yang keluar dari browser sudah dalam kondisi terstempel paten dan tidak dapat dimanipulasi di tengah jalan.
* Kompatibel penuh dengan mode offline lokal.

---

## 6. ADR-006: Batasan Baku SLA Operasional (Service Level Agreement)

### Status:
**DITERIMA & TIDAK BOLEH DIUBAH**

### Keputusan:
Formula SLA operasional Oxygen Commerce Warehouse Bekasi dibakukan sebagai berikut:
1. **SLA Waktu Tunggu Antrian:** Maksimal **2 Jam** (Dihitung dari `waktuMasuk` pos gerbang sampai `waktuStartUnloading` di dock). Jika $> 2$ jam $\rightarrow$ Kategori **Late**, wajib mengisi form alasan keterlambatan antrian.
2. **SLA Durasi Proses Bongkar:** Maksimal **4 Jam** (Dihitung dari `waktuStartUnloading` sampai `waktuFinishUnloading`). Jika $> 4$ jam $\rightarrow$ Kategori **Late/Delay**, wajib mengisi form alasan keterlambatan bongkar.
3. **SLA Turnaround Total Armada:** Maksimal **16 Jam** (Dihitung dari `waktuMasuk` sampai `waktuKeluar` gerbang). Jika $> 16$ jam $\rightarrow$ Kategori **Late**.

---

## 7. ADR-007: Aturan Ketat Cutoff 20.00 WIB & Reservasi Schedule Inbound

### Status:
**DITERIMA & DIIMPLEMENTASIKAN**

### Keputusan:
Untuk menjaga keteraturan kapasitas loading dock gudang:
1. **Larangan Same-Day & Tanggal Lampau:** Jadwal tidak dapat dibuat atau dipindahkan ke hari berjalan maupun tanggal yang telah lewat.
2. **Batas Cutoff 20.00 WIB:** Pendaftaran sebelum pukul 20.00 WIB paling cepat dapat dijadwalkan untuk **H+1** (besok). Pendaftaran mulai pukul 20.00 WIB kuota H+1 ditutup dan otomatis bergeser paling cepat ke **H+2** (lusa).
3. **Pengecualian Hari Libur:** Sistem secara otomatis melompati hari Minggu dan Hari Libur Nasional resmi Indonesia (auto-skip ke hari kerja operasional berikutnya: Senin–Sabtu).
4. Aturan ini ditegakkan secara identik baik pada form pembuatan jadwal, aksi *reschedule*, maupun interaksi *drag & drop* pada kalender.

---

## 8. ADR-008: Kebijakan Isolasi Pengujian & Bebas Residu (Zero Test Residue Policy)

### Status:
**DITERIMA & DIIMPLEMENTASIKAN**

### Konteks:
Pengujian otomatis end-to-end (`npm test` dan `npm run test:mysql`) memasukkan ribuan skenario data simulasi ke sistem. Jika data pengujian ini tertinggal di database produksi/lokal, data tersebut akan mengotori urutan nomor antrian harian operasional (`daily_queue_sequence`) dan merusak laporan riil gudang.

### Keputusan:
1. Seluruh pengujian wajib menggunakan penanda tanggal isolasi (misalnya `1999-01-01`) dan prefix ID dummy yang mudah diidentifikasi (`TEST-*`, `BA-TEST-*`, `SCH-TEST-*`, `SKU-TEST-*`).
2. Setiap skrip pengujian wajib menjalankan blok pembersihan (*teardown auto-cleanup*) secara tuntas di awal dan akhir pengujian.
3. Tersedia skrip mandiri `npm run db:clean` (`scan-and-clean-test-data.mjs`) untuk melakukan pemindaian menyeluruh dan menghapus seluruh residu data uji coba secara instan.

---

## 9. ADR-009: Sentralisasi Dokumentasi Sistem ke Direktori `AI-Brain`

### Status:
**DITERIMA & DIIMPLEMENTASIKAN**

### Konteks:
Sebelumnya file dokumentasi markdown tersebar di root direktori proyek, yang membuat struktur direktori repositori menjadi kurang rapi dan bercampur antara berkas konfigurasi build, kode sumber, dan dokumentasi.

### Keputusan:
Membuat folder terpusat **`AI-Brain`** yang menjadi wadah utama seluruh dokumentasi sistem, panduan AI agent, release notes, catatan keputusan arsitektur, dan status pengerjaan aplikasi:
- `PROJECT_IMS_SQL.md`: Spesifikasi menyeluruh, domain tabel, kredensial, dan fitur.
- `CURRENT_TASK_SQL.md`: Versi aktif, tugas yang diselesaikan, dan roadmap pengembangan.
- `DECISIONS_SQL.md`: Rekaman keputusan arsitektur (ADR).
- `GEMINI_SQL.md`: Panduan pengembangan AI Google Antigravity / Gemini.
- `RELEASE_NOTES_SQL.md`: Catatan rilis resmi fitur dan pengujian v1.5.5.

---

## 10. ADR-010: Topologi Jaringan Multi-Device via Tailscale Mesh (Laptop DB Server & Desktop Client)

### Status:
**DITERIMA & DIIMPLEMENTASIKAN (13 November 2026)**

### Konteks:
Pengembangan dan operasional sistem Oxygen Commerce IMS dilakukan menggunakan dua perangkat:
1. **Laptop (`100.123.113.72`):** Berfungsi sebagai server penyimpan basis data MySQL `database_imsoxycom`.
2. **Komputer Desktop (`100.91.144.45`):** Berfungsi sebagai tempat menjalankan antarmuka dan backend aplikasi IMS di `localhost:3002`.

Tantangannya adalah menghubungkan aplikasi IMS di Desktop ke database MySQL di Laptop secara langsung melalui IP Tailscale.

### Keputusan:
1. **Verifikasi Jalur Tailscale:** Koneksi point-to-point antara Desktop dan Laptop terverifikasi aktif dengan port 3306 terbuka (`TcpTestSucceeded : True`).
2. **Konfigurasi Environment Desktop:** File `.env` pada project `IMS SQL` di Desktop diarahkan ke `DB_HOST=100.123.113.72`.
3. **Pemberian Izin Remote di Laptop:** Menambahkan izin host wildcard (`root@'%'`) pada MariaDB/MySQL Laptop agar menerima koneksi dari Desktop.

### Konsekuensi & Keuntungan:
* **Keamanan Maksimal:** Port MySQL tidak pernah terekspos ke internet publik, hanya perangkat yang terdaftar di akun Tailscale yang bisa mengaksesnya.
* **Satu Sumber Kebenaran Data (Single Source of Truth):** Seluruh data operasional tersentral di Desktop, mencegah data tercecer atau beda versi antara laptop dan komputer.
* **Performa Tinggi:** Latensi koneksi Tailscale lokal sangat rendah dan stabil.
