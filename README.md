# Oxygen Commerce IMS — Inbound Management System (MySQL Staging Edition)

![Environment](https://img.shields.io/badge/environment-Staging-f59e0b?style=flat-square)
![Version](https://img.shields.io/badge/version-1.5.7-0077d8?style=flat-square)
![Node.js](https://img.shields.io/badge/Node.js-22%20ESM-339933?style=flat-square&logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.21-000000?style=flat-square&logo=express&logoColor=white)
![MySQL / MariaDB](https://img.shields.io/badge/MySQL%20%2F%20MariaDB-database__imsoxycom-4479A1?style=flat-square&logo=mysql&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4.3-06B6D4?style=flat-square&logo=tailwind-css&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)

**Oxygen Commerce IMS (Inbound Management System — Staging Edition)** adalah repositori lingkungan *staging* dan pengembangan lanjutan dari aplikasi manajemen operasional *inbound* gudang untuk **Oxygen Commerce Warehouse Bekasi**. Sistem ini mengelola seluruh alur kedatangan armada secara *end-to-end*, mulai dari penjadwalan *inbound* seller & pengelolaan dokumen ASN, pencatatan *gate-in* & *gate-out*, nomor antrian harian, proses bongkar & *Quality Control* (QC), pembuatan Berita Acara (BA), pengelolaan Template PO / Surat Jalan, Master SKU, antrian tiket *Follow-Up* kendala seller beserta *chat* umpan balik, hingga pemantauan performa SLA secara *realtime* melalui **Server-Sent Events (SSE)** yang terhubung ke database **MySQL / MariaDB** serta penyimpanan objek media (lokal / **MinIO S3**).

![Flow Proses Oxygen Commerce IMS](docs/Flow_IMS_Oxygen_Commerce.png)

> Diagram alur proses versi Microsoft Visio yang dapat diedit tersedia di [`docs/Flow_IMS_Oxygen_Commerce.vsdx`](docs/Flow_IMS_Oxygen_Commerce.vsdx).

---

## Daftar Isi

- [Fitur Utama](#fitur-utama)
- [Tech Stack & Arsitektur](#tech-stack--arsitektur)
- [Struktur Direktori](#struktur-direktori)
- [Skema Database MySQL (23 Tabel)](#skema-database-mysql-23-tabel)
- [Prasyarat & Instalasi](#prasyarat--instalasi)
- [Menjalankan Aplikasi](#menjalankan-aplikasi)
- [Ringkasan Endpoint API](#ringkasan-endpoint-api)
- [Skrip NPM & Pengujian](#skrip-npm--pengujian)
- [Keamanan & File Terkecuali (`.gitignore`)](#keamanan--file-terkecuali-gitignore)

---

## Fitur Utama

1. **Monitoring Inbound & Dashboard SLA Realtime**
   - Pemantauan metrik SLA secara langsung: **SLA Antrian** (maks. 2 jam), **SLA Bongkar** (maks. 4 jam), **SLA Armada / Turnaround** (maks. 16 jam), dan **SLA FU Seller**.
   - Visualisasi data menggunakan **Chart.js** (*Pie Chart* & *Bar Chart*), *Live Ticker*, serta tabel monitoring yang diperbarui otomatis melalui SSE (`/api/meta/stream`).

2. **Schedule Inbound Seller & Dokumen ASN**
   - Tampilan kalender (*Daily / Weekly / Monthly*) dan tabel jadwal kedatangan *inbound* seller dengan aturan *cutoff* pukul `20.00 WIB` dan lompatan otomatis hari Minggu & libur nasional (`/api/holidays`).
   - Pengelolaan **Inbound ASN** (`inbound_asn`) terintegrasi per jadwal: unggah/ganti dokumen ASN, pratinjau tautan bertanda tangan, serta pemantauan status ASN (`/api/schedules/asn-status`).

3. **Input Antrian & Gate-In / Gate-Out**
   - Pencatatan kedatangan armada di *gate* (Masuk, Keluar, dan Tolak) beserta nomor urut antrian harian otomatis (`/api/gate/sequence/today`).
   - Foto dokumentasi *gate* dilengkapi *watermark* Canvas otomatis (timestamp WIB) dan pemicu notifikasi suara *Text-to-Speech* (*TTS Speaker Alert*).

4. **Proses Bongkar (Unloading & QC) & Object Storage Media**
   - Pemantauan progres pembongkaran armada dan hasil QC (`inbound_unloading`) mulai dari Foto Start, Finish, Barang, hingga Foto & PDF Surat Jalan / PO / DO (batas payload hingga **60 MB**).
   - Dukungan **Object Storage Media** (`media_objects`) menggunakan penyimpanan lokal (`storage/objects`) maupun **MinIO / S3-compatible** dengan *presigned URL* (`/api/media/presign-put`, `/commit`, `/presign-get`) serta pratinjau dokumen Surat Jalan bertautan sementara (`/api/documents/surat-jalan`).

5. **Berita Acara (BA) Inbound**
   - Pencatatan header Berita Acara, daftar armada terkait (`ba_document_armada`), dan detail baris barang (`ba_document_lines`) untuk komparasi Qty Surat Jalan vs Qty Fisik & kategori tolakan.
   - Mendukung pratinjau dan ekspor dokumen PDF formal langsung di sisi klien menggunakan **jsPDF** & **jsPDF-AutoTable**.

6. **Surat Jalan / Template PO (DB 12)**
   - Manajemen template PO dan item Surat Jalan (`inbound_po_templates` & `inbound_po_template_items`) dengan validasi ketat terhadap `master_sku`.
   - Mendukung input manual, *bulk upload* dari file Excel menggunakan **SheetJS (`xlsx`)**, edit/hapus, serta render & verifikasi PDF (`/api/po-templates/:id/pdf`).

7. **Master SKU Gudang**
   - Pengelolaan data induk SKU gudang (`master_sku`) mencakup dimensi, kalkulasi CBM ($m^3$) otomatis, aturan `FEFO`/`FIFO`/`LIFO`, serta simpan satuan maupun *batch import*.

8. **Antrian Tiket, Follow-Up Kendala Seller & Feedback Inbound Chat (DB 11)**
   - Pelacakan kendala seller berbasis multi-tiket (`#TKT`) per SKU (`inbound_followups` & `inbound_followup_submissions`) dengan antrian tiket (`/api/queue/tickets`), ruang diskusi *Group Chat*, *ticket lock*, riwayat status, lampiran foto, dan alur penutupan tiket berdasarkan peran pengguna.

9. **Keamanan, Autentikasi, RBAC Granular & Audit Log**
   - Pengaturan 9 peran operasional (`roles`, 57+ kolom izin) dan pengguna (`users`) dengan penegakan **RBAC Middleware** di tingkat route API (`/api/rbac/routes`).
   - Autentikasi menggunakan hashing kata sandi **Argon2** (dengan dukungan migrasi *scrypt*/legacy), sesi cookie `httpOnly` + **Refresh Token** yang dapat dicabut (`auth_refresh_tokens`), pembatasan percobaan login (*rate limiter*), *security headers*, validasi environment dengan **Zod**, *structured logging* dengan **Pino** (`X-Request-Id`), serta **Audit Log** (`audit_logs`) untuk aksi sensitif.

10. **ERD Explorer, Health Probes, Docker Compose & CI Pipeline**
    - Inspeksi skema database MySQL dan pratinjau tabel (`/api/database/schema`), log notifikasi aktivitas (`activity_notifications`), serta probe kesehatan layanan (`/health`, `/ready`, `/api/health`).
    - Router kompatibilitas `/oxygen_bekasi/*.json` ke MySQL, utilitas sinkronisasi Firebase RTDB ke MySQL, orkestrasi **Docker Compose** (MariaDB + MinIO + App), dan pipeline **GitHub Actions CI** (`.github/workflows/ci.yml`).

---

## Tech Stack & Arsitektur

| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend** | HTML5, Modular Vanilla JavaScript (`public/*.js`), React 19 + TypeScript (`src/features/`), Vite (`v8.3`), Tailwind CSS (`v4.3` & CDN), Chart.js, jsPDF + AutoTable, SheetJS (`xlsx`), Lucide React, Motion, Font Awesome, Material Symbols |
| **Backend** | Node.js 22 (ESM), Express (`v4.21`), CORS, `dotenv`, **Zod** (`v4.6`), **Pino** (`v10.4`), **Argon2** (`v0.45`), Server-Sent Events (`sseHub`) |
| **Database & Storage** | MariaDB 11.4+ / MySQL (`mysql2/promise`, `InnoDB`, `utf8mb4`, `dateStrings: true` untuk format waktu WIB) + Object Storage Media lokal / **MinIO (S3)** |
| **Container & CI/CD** | Docker multi-stage build, Docker Compose (`mariadb` + `minio` + `app`), GitHub Actions CI (`lint` -> `typecheck` -> `test:ci` -> `build`) |
| **Dev Proxy** | Vite Dev Server di port `3002` mem-proxy `/health`, `/ready`, `/api`, dan `/oxygen_bekasi` ke Express API Server di port `5001` |

---

## Struktur Direktori

```text
IMS SQL - Staging/
├── index.html                  # Halaman utama aplikasi Oxygen Commerce IMS (UI & modul operasional)
├── vite.config.ts              # Konfigurasi Vite (port 3002 & proxy API ke port 5001)
├── tsconfig.json               # Konfigurasi TypeScript untuk modul src/
├── package.json                # Daftar dependensi dan skrip NPM (CI, unit test, migrasi, build)
├── Dockerfile                  # Multi-stage Docker build produksi (Node 22 Alpine, port 5001)
├── docker-compose.yml          # Orkestrasi staging: MariaDB 11.4, MinIO S3, dan IMS App
├── .env.example                # Template variabel environment (salin menjadi .env)
├── firebase.json               # Konfigurasi Firebase Hosting (opsional)
├── .github/workflows/ci.yml    # Pipeline GitHub Actions CI (Lint -> Typecheck -> Test -> Build)
├── docs/                       # Flowchart proses IMS (.png & .vsdx) dan dokumen handover
├── public/                     # Modul JS operasional, styles.css, boot-session.js, aset & seed SKU
├── src/features/               # Modul fitur React 19 + TypeScript (discussion, documents, followups, queue, schedules, office-workspace)
├── server/
│   ├── server.js               # Entry point Express API Server (port 5001) & static server produksi
│   ├── config/                 # Validasi env (Zod), bootEnv.js, & connection pool MariaDB/MySQL
│   ├── controllers/            # Logika controller untuk tiap domain modul (termasuk ASN, Queue, Doc Preview)
│   ├── middleware/             # Security headers, auth context, RBAC route guard, & Pino request logger
│   ├── routes/
│   │   ├── api.js              # Endpoint REST API modern (/api/*)
│   │   ├── compat.js           # Router kompatibilitas Firebase RTDB -> MySQL (/oxygen_bekasi/*.json)
│   │   └── health.js           # Health & readiness probes (/health, /ready, /api/health)
│   ├── services/               # Layanan domain (ASN storage, Audit Logger, Document Preview, Media)
│   ├── sse/                    # Hub Server-Sent Events (realtime update antar klien)
│   ├── utils/                  # Utilitas keamanan autentikasi (Argon2/scrypt, token) & logger Pino
│   └── validators/             # Skema validasi payload (ASN, PO)
├── migration_sql/              # Skema DDL idempoten MySQL/MariaDB (06_schema s.d. 10_schema)
├── scripts/                    # Skrip lint, migrasi DDL (DB 12, ASN, media, Argon2), backfill, & cleanup QA
└── tests/                      # Unit test Node.js (.test.mjs), QA audit, UAT (1000 skenario), UI mobile, & integrasi MySQL
```

---

## Skema Database MySQL (23 Tabel)

Database default bernama `database_imsoxycom` dengan 23 tabel utama (19 tabel inti + 4 tabel pengembangan *staging* dari migrasi `07` s.d. `10`):

- **Autentikasi, Keamanan & Sistem:** `users`, `roles`, `auth_refresh_tokens`, `audit_logs`, `system_meta_sync`, `activity_notifications`
- **Antrian, Gate & Bongkar:** `daily_queue_sequence`, `inbound_gate`, `inbound_unloading`
- **Media, Object Storage & Dokumen PDF:** `media_objects`, `inbound_photos_gate`, `inbound_photos_unloading`, `inbound_pdf_documents`
- **Berita Acara (BA):** `ba_documents`, `ba_document_armada`, `ba_document_lines`
- **Jadwal, ASN & Template PO / Surat Jalan:** `inbound_schedules`, `inbound_asn`, `inbound_po_templates`, `inbound_po_template_items`
- **Master Data & Follow-Up:** `master_sku`, `inbound_followups`, `inbound_followup_submissions`

---

## Prasyarat & Instalasi

### Prasyarat
- **Node.js** (disarankan v22+) dan `npm`
- **MySQL** atau **MariaDB 11.4+** (lokal maupun melalui **Docker Compose**)

### Langkah Instalasi

1. **Clone repository staging dan masuk ke direktori proyek:**
   ```bash
   git clone https://github.com/delvagestio/imsoxy-mysql-staging.git
   cd imsoxy-mysql-staging
   ```

2. **Install dependensi:**
   ```bash
   npm ci --legacy-peer-deps
   ```

3. **Buat file `.env` di root proyek:**
   Salin file template `.env.example` menjadi `.env` lalu sesuaikan dengan kredensial database dan penyimpanan media lingkungan *staging* Anda:
   ```bash
   cp .env.example .env
   ```
   Contoh isi `.env`:
   ```env
   NODE_ENV=development
   PORT=5001
   LOG_LEVEL=info

   # Database MariaDB / MySQL (wajib)
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=
   DB_NAME=database_imsoxycom
   DB_CONNECTION_LIMIT=20

   # Keamanan & Autentikasi (wajib >= 16 karakter pada NODE_ENV=production)
   AUTH_TOKEN_SECRET=change-me-in-production-min-16-chars
   COOKIE_SECURE=false
   STRICT_RBAC=false

   # Penyimpanan Media (lokal atau MinIO / S3)
   MEDIA_STORAGE_DIR=storage/objects
   ```

4. **Pastikan service MySQL/MariaDB aktif, lalu jalankan migrasi skema database:**
   ```bash
   npm run db:migrate
   npm run db:migrate:asn
   ```
   *(Jalankan juga file DDL `migration_sql/07_schema_media_objects.sql`, `08_schema_auth_refresh_tokens.sql`, dan `09_schema_audit_logs.sql` bila menyiapkan database baru dari awal.)*

---

## Menjalankan Aplikasi

### Opsi 1: Mode Docker Compose (MariaDB + MinIO + IMS App)
Cara tercepat untuk menjalankan lingkungan *staging* secara utuh:
```bash
docker compose up -d --build
```
Layanan yang berjalan otomatis:
- **IMS App (Staging):** `http://localhost:5001`
- **Health & Readiness:** `http://localhost:5001/health` dan `http://localhost:5001/ready`
- **MariaDB 11.4:** `127.0.0.1:3306`
- **MinIO Object Storage:** API `http://localhost:9000`, Console `http://localhost:9001`

### Opsi 2: Mode Development Lokal
Jalankan backend API server dan frontend Vite dev server pada dua terminal terpisah:

- **Terminal 1 — Backend API Server (Port `5001`):**
  ```bash
  npm run server
  ```
- **Terminal 2 — Frontend Vite Dev Server (Port `3002`):**
  ```bash
  npm run dev
  ```

Akses aplikasi melalui browser di:
- **Frontend Web App:** `http://localhost:3002`
- **Health / Readiness Check:** `http://localhost:5001/health`, `http://localhost:5001/ready`, `http://localhost:5001/api/health`
- **Realtime SSE Stream:** `http://localhost:5001/api/meta/stream`

### Opsi 3: Mode Production Build
Build aset frontend ke folder `dist/` lalu jalankan server Express untuk melayani API sekaligus file statis:
```bash
npm run build
npm start
```
Aplikasi dan API akan berjalan di port `5001` (`http://localhost:5001`).

---

## Ringkasan Endpoint API

| Grup | Prefix / Endpoint Utama | Keterangan |
| :--- | :--- | :--- |
| **Health & Realtime** | `GET /health`, `GET /ready`, `GET /api/health`, `GET /api/meta/stream` | Probe kesehatan server/DB & sinkronisasi SSE realtime |
| **Auth, User & Role** | `POST /api/auth/login`, `/refresh`, `/logout`, `/revoke`, `/api/users`, `/api/roles` | Login, cookie `httpOnly`, pencabutan sesi, akun & RBAC |
| **Audit & RBAC Info** | `GET /api/audit-logs`, `GET /api/rbac/routes` | Log audit perubahan sensitif & pemetaan hak akses route |
| **Gate & Antrian** | `/api/gate`, `GET /api/gate/sequence/today` | Data kedatangan armada & nomor urut harian |
| **Proses Bongkar** | `/api/unloading` | Progres pembongkaran & QC |
| **Object Media & PDF** | `/api/media/presign-put`, `/commit`, `/api/documents/surat-jalan/:id/preview`, `/api/photos/*` | Upload/unduh media presigned URL & pratinjau PDF SJ/PO/DO |
| **Berita Acara** | `/api/ba-documents` | Dokumen Berita Acara, armada, dan baris item |
| **Jadwal & ASN** | `/api/schedules`, `/api/schedules/:scheduleId/asn`, `/api/asn/:asnId`, `GET /api/holidays` | Jadwal inbound seller, dokumen ASN & kalender libur nasional |
| **Template PO / SJ** | `/api/po-templates`, `GET /api/po-templates/:id/pdf` | Pengelolaan template PO, validasi SKU, & render PDF |
| **Master SKU** | `/api/master-sku`, `POST /api/master-sku/batch` | Data induk SKU gudang (satuan & batch) |
| **Antrian Tiket & FU** | `/api/queue/tickets`, `/api/tickets/:ticketId/*`, `/api/followups` | Antrian tiket kendala, chat feedback, ticket lock, & foto |
| **Notifikasi** | `/api/notifications` | Log notifikasi aktivitas sistem |
| **Database & Sync** | `GET /api/database/schema`, `POST /api/sync/firebase-to-mysql` | Eksplorasi skema/ERD MySQL & sinkronisasi data |
| **Kompatibilitas** | `/oxygen_bekasi/*.json` | Layer kompatibilitas endpoint RTDB ke MySQL |

---

## Skrip NPM & Pengujian

| Perintah | Fungsi |
| :--- | :--- |
| `npm run dev` | Menjalankan Vite dev server di port `3002` |
| `npm run server` / `npm start` | Menjalankan Express backend API server di port `5001` |
| `npm run lint` | Memeriksa sintaks & kebersihan kode JS/MJS/CJS (`scripts/lint.mjs`) |
| `npm run typecheck` | Memeriksa tipe TypeScript (`tsc --noEmit`) pada `src/` |
| `npm run build` | Mem-build aplikasi frontend ke folder `dist/` |
| `npm run db:migrate` | Menjalankan migrasi DDL utama & verifikasi tabel/kolom RBAC |
| `npm run db:migrate:asn` | Menjalankan migrasi skema `inbound_asn` & status jadwal |
| `npm run db:backfill-media` | Memigrasikan foto base64 lama ke `media_objects` |
| `npm run db:sync` | Sinkronisasi data dari Firebase ke MySQL |
| `npm run db:clean` | Memindai dan membersihkan data pengujian QA dari database |
| `npm run test:unit` | Menjalankan unit test (env, logger, health, ASN RBAC, dokumen, ticket lock) |
| `npm test` | Menjalankan rangkaian QA audit, DB 11, UAT 1000 skenario, SQL, & UI mobile |
| `npm run test:ci` | Menjalankan `test:unit` + `npm test` |
| `npm run ci` | Menjalankan pipeline CI lengkap: `lint` -> `typecheck` -> `test:ci` -> `build` |
| `npm run test:mysql` | Menjalankan pengujian integrasi MySQL (disertai cleanup pre/post test) |
| `npm run test:all` | Menjalankan seluruh suite QA, UAT, dan integrasi MySQL |

---

## Keamanan & File Terkecuali (`.gitignore`)

- File kredensial dan runtime lokal (`.env*` kecuali `.env.example`, `node_modules/`, `dist/`, `build/`, `storage/`, `.firebase/`, `*.log`), dump SQL historis (`migration_sql/01_*.sql` s.d. `05_*.sql` dan `patch_ba.sql`), serta berkas catatan/alat kerja non-aplikasi (`IMS SQL/`, `AI-Brain/`, `.agents/`, `AGY.md`, `skills-lock.json`, `capture/`, `inbox/`, `investigation.cany/`, `reference/`, `craft*.json`, `feed*.json`, `transcript.json`, `usage.json`) dikecualikan melalui `.gitignore` agar isi repository tetap bersih dan aman.
- Jangan pernah menuliskan password database, token, atau API key secara langsung di dalam kode sumber (*hardcode*). Gunakan selalu file `.env` di lingkungan masing-masing.
