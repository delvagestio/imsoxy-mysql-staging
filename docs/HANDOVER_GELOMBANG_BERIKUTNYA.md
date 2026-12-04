# Catatan Serah Terima — Gelombang Berikutnya (IMS SQL - Staging)

Dokumen ini merangkum apa yang sudah selesai pada gelombang pekerjaan kantor (Plan Revisi Fitur Schedule Inbound) dan apa saja yang secara sengaja dijadwalkan untuk gelombang pengembangan berikutnya.

## 1. Cakupan yang Sudah Selesai di Versi Ini

### Fase 1 — ASN pada Jadwal Inbound
- **Skema & Migrasi**: `migration_sql/10_schema_inbound_asn.sql` dan skrip `scripts/migrate-v158-asn.js` (`npm run db:migrate:asn`) menambahkan kolom `status_jadwal` dan `asn_status` pada `inbound_schedules`, tabel `inbound_asn`, serta flag izin `permission_input_asn` dan `permission_preview_sj` pada `roles`.
- **Frontend (`src/features/schedules/`)**: `ScheduleInboundPage`, `ScheduleAsnRow`, `ScheduleRowActions`, `InlineAsnForm`, `AsnDetailPanel`, `AsnAuditTrail`, `AsnFileUploadField`, `AsnAttachmentPreviewModal`, `AsnInputGuidanceBanner`, dan `ScheduleAsnWorkspace`.
- **Backend**: `server/controllers/scheduleController.js`, `server/controllers/asnController.js`, `server/validators/asnValidator.js`, `server/services/asnStorageService.js` (termasuk validasi magic bytes PDF/JPG/PNG/WEBP dan rollback berkas saat transaksi gagal).

### Fase 2 — Pratinjau Surat Jalan & Antrian Ringkas
- **Pratinjau Surat Jalan (`src/features/documents/`)**: `SuratJalanPreviewPage`, `SuratJalanPdfViewer` (gulir multi-halaman, zoom 50%–200%, navigasi halaman, tombol Unduh di dalam penampil, indikator memuat, penanganan jaringan lambat, pesan gagal muat dengan tombol Coba Lagi dan Unduh Berkas, serta pembatasan akses berbasis peran), `ExportPdfSjButton`, `SuratJalanGuidanceBanner`, dan `SuratJalanWorkspace`.
- **Backend Dokumen**: `server/services/documentPreviewService.js` dan `server/controllers/documentPreviewController.js` menyediakan tautan sementara ber-TTL 30–900 detik (`GET /api/documents/surat-jalan`, `GET /api/documents/surat-jalan/:id/preview`, `GET /api/documents/surat-jalan/:id/download`) dengan header `Content-Disposition` dan nama berkas jelas, serta perlindungan RBAC di `server/middleware/rbacMiddleware.js`.
- **Antrian Ringkas (`src/features/queue/`)**: `AntrianPage`, `QueueColumnCell` (baris bertiket `Follow Up` hanya menampilkan nomor tiket dan tombol `Buka Ruang Diskusi` tanpa pratinjau percakapan, sedangkan baris reguler dan status lain dipertahankan utuh), `OpenDiscussionRoomButton`, `StickyTicketTitleBar`, `QueueDiscussionRoomPanel`, dan `AntrianWorkspace`.
- **Backend Antrian**: `server/controllers/queueController.js` menyediakan `GET /api/queue/tickets`, `GET /api/queue/tickets/:ticketId/discussion`, dan `GET /api/tickets/:ticketId/discussion` dengan pemisahan izin akses daftar antrian dan ruang diskusi.

### Fase 3 — Ruang Diskusi Terkunci
- **Frontend (`src/features/discussion/`)**: `DiscussionRoomPage`, `DiscussionReplyComposer`, `ClosedTicketNoticeBanner`, `DiscussionAttachmentModal`, `DiscussionGuidanceBanner`, `discussionService.ts`, dan `DiscussionWorkspace` untuk mengunci kolom balasan saat tiket berstatus `Done Feedback / Ticket Closed`, menampilkan waktu dan pelaku penutupan, menjaga riwayat dan lampiran lama tetap terbaca, serta menangani penolakan pengiriman pada tiket terkunci.
- **Backend Penguncian Tiket**: `server/services/ticketLockService.js` dan pembaruan `server/controllers/fuController.js` menyediakan endpoint status + audit trail (`GET /api/tickets/:ticketId/status`), riwayat & lampiran tiket tertutup (`GET /api/tickets/:ticketId/history`, `GET /api/tickets/:ticketId/attachments`), penolakan balasan HTTP 423 secara atomik dalam transaksi (termasuk menutup celah bypass `isSystemEvent`), serta pembatasan izin penutupan tiket (`POST /api/tickets/:ticketId/close`, `PATCH /api/tickets/:ticketId/status`) khusus peran berizin `can_close_fu_ticket` dengan pencatatan aktor dan waktu ke `audit_logs`.

### Fase 4 — Penyesuaian Akhir
- **Penyatuan Shell & Label (`src/features/office-workspace/`)**: `InboundOfficeShell`, `uiLabels.ts` (penyeragaman label tombol dan status lintas layar), perataan kolom `Antrian` dan `Aksi`, pesan bantuan kontekstual di layar jadwal, penampil SJ, dan ruang diskusi, serta komponen ringkasan serah terima `NextWaveHandoverCard`.

---

## 2. Daftar Pekerjaan Gelombang Berikutnya (Di Luar Batas Versi Ini)

Sesuai batasan PRD, item berikut **sengaja tidak diubah pada versi ini** dan menjadi fokus gelombang berikutnya:

1. **Modul Lapangan di Ponsel (Mobile Field Ops)**
   - Alur Gate-In / Gate-Out kendaraan oleh petugas gerbang di layar ponsel.
   - Alur Proses Bongkar (unloading checklist, foto kondisi barang, unggahan foto hemat kuota, serta antrean unggah ulang otomatis saat jaringan kembali).
   - Berita Acara (BA) inbound langsung dari lapangan.
2. **Pembersihan & Pemensiunan Tampilan Lama (Tanpa Jalur Ganda)**
   - Memigrasikan entry point utama dari `index.html` monolitik dan skrip legacy di `public/` (`schedule-inbound.js`, `ops.js`, `export.js`, `monitor.js`, `auth.js`, `db.js`) ke aplikasi React modular di `src/features/` secara penuh setelah seluruh modul lapangan mencapai kesetaraan fitur.
   - Menghapus jalur ganda dan berkas antarmuka lama setelah verifikasi UAT produksi selesai.
3. **Pemantauan SLA & Notifikasi Lanjutan**
   - Pengingat otomatis tenggat SLA bongkar, antrian, dan tiket follow-up yang melewati batas waktu.
   - Integrasi penuh seluruh layar kantor dengan sesi autentikasi cookie `httpOnly` aktif dan live API tanpa mode data tiruan.

---

## 3. Panduan Verifikasi & Kesiapan Rilis

Sebelum rilis ke lingkungan staging atau produksi, jalankan urutan pemeriksaan berikut:

1. Migrasi basis data idempoten:
   - `npm run db:migrate`
   - `npm run db:migrate:asn`
2. Pemeriksaan kualitas dan pengujian otomatis:
   - `npm run lint`
   - `npm run typecheck`
   - `npm run test:unit`
   - `npm run build`
3. Verifikasi manual peran (RBAC):
   - Pastikan peran admin/leader memiliki `permission_input_asn = 1`, `permission_preview_sj = 1`, dan `can_close_fu_ticket = 1`.
   - Pastikan peran QC dapat melihat ASN, membuka pratinjau SJ, dan membalas tiket aktif, tetapi ditolak (HTTP 403) saat mencoba menutup tiket.
   - Pastikan peran tanpa izin (seperti Security/Viewer) tidak melihat tombol yang dibatasi dan ditolak server saat mengakses endpoint terkait secara langsung.
