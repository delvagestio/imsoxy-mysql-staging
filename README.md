# Oxygen Commerce IMS (Inbound Management System)

Sistem manajemen operasional inbound berbasis web dan MariaDB/MySQL untuk mengelola seluruh siklus kedatangan armada gudang di **Oxygen Commerce Warehouse Bekasi**: mulai dari reservasi jadwal inbound, pembuatan ASN & Template PO/Surat Jalan, pencatatan Gate-In/Gate-Out oleh Security, proses bongkar QC, diskusi kendala multi-ticket (Feedback Inbound), penerbitan Berita Acara (BA), hingga monitoring SLA secara real-time.

![Flow Proses Oxygen Commerce IMS](docs/Flow_IMS_Oxygen_Commerce.png)

> File Visio yang dapat diedit tersedia di [`docs/Flow_IMS_Oxygen_Commerce.vsdx`](docs/Flow_IMS_Oxygen_Commerce.vsdx).

---

## Ringkasan Fitur Utama

1. **Schedule Inbound & Kalender Operasional (Daily / Weekly / Monthly)**
   - Reservasi jadwal kedatangan supplier dengan multi-tag **No. ASN (No. IN)** dan **No. PO**.
   - Aturan operasional otomatis: batas waktu input/reschedule pukul **20.00 WIB** (sebelum 20.00 -> paling cepat H+1; mulai 20.00 -> H+2), larangan same-day & tanggal lampau, serta lompatan otomatis Hari Minggu dan Hari Libur Nasional Indonesia.
   - Integrasi **Inbound ASN** (upload/replace dokumen ASN & pratinjau tautan sementara) serta fitur drag-and-drop reschedule di kalender.
2. **Surat Jalan / Template PO (`Create PO`)**
   - Input manual maupun bulk upload Excel untuk daftar SKU PO/Surat Jalan.
   - Validasi ketat terhadap tabel `master_sku` agar setiap SKU terdaftar memiliki deskripsi valid, dilengkapi render & verifikasi PDF.
3. **Pos Gerbang Security (Gate-In, Antrian Aktif, Gate-Out & Tolak)**
   - Nomor urut antrian harian otomatis (`001`, `002`, ...) dengan proteksi sequence lock (`daily_queue_sequence`).
   - Pemilihan supplier langsung dari daftar jadwal hari ini atau penandaan **Supplier Diluar Jadwal** (perhitungan SLA otomatis ditunda ke hari kerja berikutnya pukul `06.00 WIB`).
   - Foto armada masuk dan keluar dilengkapi **watermark otomatis Canvas API** (lokasi & timestamp WIB) serta pemicu **Notifikasi Suara (TTS Speaker Alert)**.
4. **Proses Bongkar QC & Administrasi Dokumen SJ/PO/DO**
   - Dokumentasi bertahap: Foto 1 (Start Unloading + Brand & Palet), Foto 2 (Finish Unloading), Foto 3 (Foto Barang), Foto 4 (Foto Dokumen SJ/PO/DO + Total Pcs & Koli), serta unggah file **PDF SJ/PO/DO**.
   - Sinkronisasi status jadwal otomatis (`Belum Datang` -> `Sudah di Gudang` -> `Sedang Bongkar` -> `Selesai Bongkar` -> `Done`).
5. **Feedback Inbound (Multi-Ticket Group Chat & Follow-Up Kendala)**
   - Pembuatan tiket kendala (`#TKT-001`, dst.) paralel sejak Start Unloading untuk kasus seperti *Barang Damage*, *Barang NED (Expired <= 18 bulan)*, *Kemasan Berbeda*, atau kategori lain.
   - Diskusi Group Chat lintas role (Inbound, BD Partnership, Seller) dengan lampiran foto, ticket lock, riwayat status, dan penutupan tiket (`Done Feedback`).
6. **Berita Acara (BA) Inbound & BA Tolakan**
   - Pencatatan komparasi Qty Surat Jalan vs Qty Fisik, selisih, kondisi barang, kategori tolakan, bukti foto per baris SKU, verifikasi Leader Inbound, serta cetak/unduh PDF formal (`jsPDF` + `AutoTable`).
7. **Master SKU Gudang**
   - Katalog SKU dengan berat kotor/bersih, dimensi (P x L x T), kalkulasi volume CBM ($m^3$) otomatis, aturan perputaran (`FEFO`, `FIFO`, `LIFO`), serta import/export Excel (`SheetJS`).
8. **Monitoring Live SLA, Audit Log & Export Laporan**
   - Pemantauan 4 metrik SLA real-time:
     - **SLA Antrian** (Gate-In s/d Start Unloading): maks. **2 jam**
     - **SLA Bongkar** (Start s/d Finish Unloading): maks. **4 jam**
     - **SLA Turnaround Armada** (Gate-In s/d Gate-Out): maks. **16 jam**
     - **SLA Waiting Feedback** (Start FU pertama s/d Done Feedback terakhir)
   - Pembaruan live ke seluruh perangkat melalui **Server-Sent Events (SSE)**, form wajib alasan jika SLA terlewati, serta ekspor laporan **PDF** dan **Excel/CSV** dengan preset kolom.
9. **Keamanan, Autentikasi & RBAC**
   - Hashing password **Argon2** (dengan migrasi aman dari legacy/scrypt), sesi cookie `httpOnly` dengan **Refresh Token** yang dapat dicabut (`auth_refresh_tokens`), rate limiter login, security headers, dan **Audit Log** (`audit_logs`) untuk aksi sensitif.
   - Matriks **9 Role Operasional** dengan izin granular (57+ kolom permission di tabel `roles`) serta penegakan RBAC pada level route API.

---

## Matriks 9 Role Pengguna

| Role | Fokus Operasional Utama |
| :--- | :--- |
| **Superuser** | Akses penuh seluruh modul, manajemen role/user, database/sync, dan kelola hapus data. |
| **Koordinator** | Supervisi operasional gudang, approval alasan SLA, verifikasi BA, dan pengelolaan akun tim. |
| **Leader Inbound** | Supervisi bongkar QC, verifikasi Berita Acara (BA) Inbound, dan kontrol SLA bongkar. |
| **Komandan Security** | Supervisi pos gerbang, Gate-In, Gate-Out, dan antrian armada aktif. |
| **Security** | Registrasi armada masuk/keluar/tolak, foto watermark, dan penerbitan nomor antrian harian. |
| **QC Inbound** | Eksekusi bongkar fisik, Foto 1-3, input Brand & Palet, serta buka tiket FU kendala. |
| **Admin Inbound** | Input Pcs & Koli, Foto 4 SJ/PO/DO, upload file PDF SJ/PO/DO, BA Inbound, dan ekspor laporan. |
| **BD Partnership** | Koordinasi jadwal kedatangan, eskalasi tiket FU ke Seller, dan penutupan Feedback Inbound. |
| **Seller** | Reservasi & reschedule jadwal inbound, pembuatan Template PO/ASN, dan respons tiket kendala. |

---

## Tech Stack

### Frontend
- **HTML5 & Modular JavaScript (`public/*.js`):** Arsitektur modular dengan `index.html` sebagai shell utama, dipadukan dengan modul fitur **React 19 + TypeScript** di `src/features/` (`discussion`, `documents`, `followups`, `office-workspace`, `queue`, `schedules`).
- **Styling & Komponen:** Tailwind CSS v4 (`@tailwindcss/vite`), `public/styles.css`, Font Awesome 6.5, Material Symbols, Lucide React, dan Motion.
- **Visualisasi & Dokumen Client-Side:** Chart.js, jsPDF + jsPDF-AutoTable, dan SheetJS (XLSX).
- **Browser APIs:** IndexedDB (cache lokal), Canvas API (kompresi & watermark foto), serta Web Speech API (`SpeechSynthesis` + `AudioContext` untuk TTS Speaker Alert).
- **Build & Tooling:** Vite 8, TypeScript, esbuild.

### Backend & Infrastruktur
- **Runtime & Framework:** Node.js 22 (ES Modules) + Express 4.21.
- **Validasi, Logging & Keamanan:** Zod 4, Pino 10 (structured logging + `X-Request-Id`), Argon2, httpOnly Cookie Refresh Token, dan RBAC Middleware.
- **Realtime:** Server-Sent Events (SSE) via `server/sse/sseHub.js` (`/api/meta/stream`).
- **Database:** MariaDB 11.4+ / 12.x atau MySQL (`mysql2`) dengan dukungan Dual-Engine (REST API `/api/*` dan layer kompatibilitas `/oxygen_bekasi/*`).
- **Penyimpanan Media:** Object Storage lokal (`storage/objects`) maupun S3-compatible (**MinIO**) menggunakan presigned URL (`media_objects`).
- **Container & CI/CD:** Docker (multi-stage build), Docker Compose (MariaDB + MinIO + App), GitHub Actions CI (`.github/workflows/ci.yml`), dan Firebase Hosting (`firebase.json`).

---

## Struktur Direktori

```text
.
├── index.html                  # Halaman utama SPA aplikasi IMS
├── public/                     # Modul JS frontend, CSS, aset gambar, dan seed Master SKU
├── src/                        # Modul fitur React + TypeScript (discussion, documents, queue, dll.)
├── server/                     # Backend Express API, SSE Hub, middleware keamanan/RBAC & controllers
│   ├── config/                 # Validasi env (Zod) & koneksi pool MariaDB/MySQL
│   ├── controllers/            # Logika endpoint (auth, gate, unloading, schedule, asn, po, ba, fu, media)
│   ├── middleware/             # Security headers, rate limiter, auth context, RBAC, request logger
│   ├── routes/                 # /api/*, /oxygen_bekasi/*, dan health probes (/health, /ready)
│   ├── services/               # Audit logger & layanan domain
│   ├── sse/                    # SSE Hub untuk broadcast realtime antar perangkat
│   └── utils/                  # Argon2/scrypt auth security, Pino logger, utilitas tanggal SQL
├── migration_sql/              # Skrip migrasi DDL idempoten (06_schema s/d 10_schema)
├── scripts/                    # Skrip migrasi DB, lint, backfill media, sinkronisasi & cleanup QA
├── tests/                      # Unit test Node.js, QA audit, UAT 1000 skenario, & integrasi MySQL
├── docs/                       # Flowchart proses IMS (.png dan .vsdx editable)
├── AI-Brain/                   # Spesifikasi arsitektur sistem & catatan rilis
├── Dockerfile                  # Multi-stage Docker build produksi
├── docker-compose.yml          # Orkestrasi MariaDB + MinIO + IMS App
├── .env.example                # Template variabel environment
└── .github/workflows/ci.yml    # Pipeline CI (Lint -> Typecheck -> Test -> Build)
```

---

## Panduan Menjalankan Aplikasi

### Opsi 1: Menjalankan dengan Docker Compose (Direkomendasikan)

Pastikan Docker Desktop / Docker Engine sudah berjalan, lalu jalankan:

```bash
cp .env.example .env
docker compose up -d --build
```

Layanan yang aktif secara otomatis:
- **IMS App (Backend + Frontend):** `http://localhost:5001`
- **Health / Readiness Probes:** `http://localhost:5001/health` dan `http://localhost:5001/ready`
- **MariaDB 11.4:** `127.0.0.1:3306` (database default: `database_imsoxycom`)
- **MinIO Object Storage:** API `http://localhost:9000`, Console `http://localhost:9001`

### Opsi 2: Menjalankan Secara Lokal (Development)

**Prasyarat:** Node.js `>= 22` dan MariaDB / MySQL aktif.

1. **Instalasi dependensi:**
   ```bash
   npm ci --legacy-peer-deps
   ```
2. **Konfigurasi environment:**
   Salin `.env.example` menjadi `.env` lalu sesuaikan kredensial database (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`) dan `AUTH_TOKEN_SECRET` (minimal 16 karakter untuk produksi).
3. **Jalankan migrasi skema SQL:**
   Jalankan file DDL di folder `migration_sql/` (`06_schema` hingga `10_schema`) pada database target, atau gunakan skrip migrasi:
   ```bash
   npm run db:migrate
   npm run db:migrate:asn
   ```
4. **Jalankan Backend & Frontend (2 terminal):**
   ```bash
   # Terminal 1: Backend Express API & SSE (port 5001)
   npm run server

   # Terminal 2: Frontend Vite Dev Server (port 3002, auto-proxy /api ke 5001)
   npm run dev
   ```
   Akses aplikasi melalui browser di `http://localhost:3002`.

---

## Ringkasan Endpoint API Utama

| Kelompok | Endpoint Utama | Keterangan |
| :--- | :--- | :--- |
| **Health & SSE** | `GET /health`, `GET /ready`, `GET /api/meta/stream` | Probe kesehatan server/DB dan stream update realtime. |
| **Auth & RBAC** | `POST /api/auth/login`, `/refresh`, `/logout`, `/revoke`, `GET/POST /api/users`, `/api/roles` | Autentikasi cookie `httpOnly`, manajemen akun & 9 role RBAC. |
| **Gate Security** | `GET/POST/DELETE /api/gate`, `GET /api/gate/sequence/today` | Pencatatan armada Gate-In/Out/Tolak dan antrian harian. |
| **Unloading QC** | `GET/POST/DELETE /api/unloading` | Progres bongkar, kuantitas, dan catatan alasan SLA. |
| **Media & PDF** | `POST /api/media/presign-put`, `/commit`, `GET /api/documents/surat-jalan/:id/preview` | Upload/unduh foto & PDF SJ/PO/DO via object storage. |
| **Schedule & ASN** | `GET/POST /api/schedules`, `GET/POST/PUT /api/schedules/:scheduleId/asn` | Manajemen jadwal inbound dan dokumen ASN terkait. |
| **Template PO** | `GET/POST/PUT/DELETE /api/po-templates`, `GET /api/po-templates/:id/pdf` | Surat Jalan / Template PO tervalidasi Master SKU + PDF. |
| **Master SKU** | `GET/POST/DELETE /api/master-sku`, `POST /api/master-sku/batch` | Katalog SKU gudang dan unggah massal. |
| **Follow-Up & Tiket** | `GET/POST /api/followups`, `/api/queue/tickets`, `/api/tickets/:ticketId/messages`, `/close` | Antrian tiket kendala dan Group Chat Feedback Inbound. |
| **Berita Acara** | `GET/POST/DELETE /api/ba-documents` | Rekap BA Inbound / BA Tolakan beserta rincian SKU & armada. |
| **Audit & Sistem** | `GET /api/audit-logs`, `/api/notifications`, `/api/database/schema`, `/api/holidays` | Audit trail aksi sensitif, ERD explorer, dan hari libur nasional. |

---

## Pengujian & Verifikasi (CI)

Jalankan seluruh rangkaian pemeriksaan kualitas (identik dengan GitHub Actions di `.github/workflows/ci.yml`):

```bash
# Jalankan pipeline lengkap: Lint -> Typecheck -> Unit & QA Test -> Build
npm run ci

# Atau jalankan per tahap:
npm run lint          # Pemeriksaan sintaks & kebersihan kode JS/MJS/CJS
npm run typecheck     # Pemeriksaan tipe TypeScript (src/**/*.ts, .tsx)
npm run test:unit     # Unit test env, logger, health, ASN RBAC, dokumen, ticket lock
npm test              # Suite QA audit, DB 11, UAT 1000 skenario, SQL, dan mobile UI
npm run test:mysql    # Pengujian integrasi langsung ke MySQL (membutuhkan DB aktif)
npm run build         # Build aset produksi ke folder dist/
```

---

## Lisensi & Pengembang

Dikembangkan oleh **Delva Gestio** untuk operasional **Oxygen Commerce Warehouse Bekasi**.
