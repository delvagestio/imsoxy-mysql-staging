-- ============================================================================
-- SCRIPT MIGRASI 10: SKEMA JADWAL INBOUND (STATUS JADWAL & ASN) & TABEL INBOUND_ASN
-- Target Engine: MariaDB 11.4+ / 12.x (InnoDB, utf8mb4_unicode_ci)
-- Idempotent DDL Migration: aman dijalankan berulang kali.
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ============================================================================
-- 1. PERLUASAN TABEL inbound_schedules (penanda status jadwal & status ASN)
-- ============================================================================
ALTER TABLE `inbound_schedules`
  ADD COLUMN IF NOT EXISTS `status_jadwal` ENUM('ada_di_schedule', 'tidak_ada_di_schedule')
    NOT NULL DEFAULT 'ada_di_schedule'
    COMMENT 'Menandai apakah kedatangan terdaftar di jadwal atau non-schedule',
  ADD COLUMN IF NOT EXISTS `asn_status` ENUM('belum_ada', 'sudah_dilampirkan')
    NOT NULL DEFAULT 'belum_ada'
    COMMENT 'Penanda cepat kelengkapan dokumen ASN pada baris jadwal';

CREATE INDEX IF NOT EXISTS `idx_schedules_status_jadwal`
  ON `inbound_schedules` (`status_jadwal`);

CREATE INDEX IF NOT EXISTS `idx_schedules_asn_status`
  ON `inbound_schedules` (`asn_status`);

-- ============================================================================
-- 2. TABEL DOKUMEN ASN PER JADWAL: inbound_asn
--    Satu jadwal memiliki maksimal satu ASN aktif (UNIQUE schedule_id).
-- ============================================================================
CREATE TABLE IF NOT EXISTS `inbound_asn` (
  `id` VARCHAR(64) NOT NULL,
  `schedule_id` VARCHAR(64) NOT NULL,
  `nomor_asn` VARCHAR(64) NOT NULL,
  `tanggal_asn` DATE NOT NULL,
  `media_object_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `file_name` VARCHAR(255) NOT NULL,
  `mime_type` VARCHAR(120) NOT NULL DEFAULT 'application/pdf',
  `size_bytes` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `catatan` TEXT NULL DEFAULT NULL,
  `filled_by` VARCHAR(100) NOT NULL COMMENT 'Username atau ID pengisi ASN',
  `filled_by_name` VARCHAR(150) NOT NULL COMMENT 'Nama tampilan pengisi ASN',
  `filled_by_role` VARCHAR(100) NULL DEFAULT NULL,
  `filled_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Waktu pengisian ASN pertama kali',
  `updated_by` VARCHAR(100) NULL DEFAULT NULL COMMENT 'Username atau ID pengubah ASN terakhir',
  `updated_by_name` VARCHAR(150) NULL DEFAULT NULL COMMENT 'Nama tampilan pengubah ASN terakhir',
  `revision_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Jumlah perbaikan/penggantian ASN',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_inbound_asn_schedule_id` (`schedule_id`),
  KEY `idx_inbound_asn_nomor` (`nomor_asn`),
  KEY `idx_inbound_asn_tanggal` (`tanggal_asn`),
  KEY `idx_inbound_asn_media` (`media_object_id`),
  KEY `idx_inbound_asn_filled_by` (`filled_by`),
  CONSTRAINT `fk_inbound_asn_schedule`
    FOREIGN KEY (`schedule_id`) REFERENCES `inbound_schedules` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_inbound_asn_media`
    FOREIGN KEY (`media_object_id`) REFERENCES `media_objects` (`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Pastikan kolom jejak perubahan tersedia jika tabel inbound_asn sudah ada sebelumnya
ALTER TABLE `inbound_asn`
  ADD COLUMN IF NOT EXISTS `updated_by` VARCHAR(100) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `updated_by_name` VARCHAR(150) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `revision_count` INT UNSIGNED NOT NULL DEFAULT 0;

-- ============================================================================
-- 3. PENAMBAHAN KOLOM IZIN ASN & PRATINJAU SJ PADA TABEL roles
-- ============================================================================
ALTER TABLE `roles`
  ADD COLUMN IF NOT EXISTS `permission_input_asn` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `permission_preview_sj` TINYINT(1) NOT NULL DEFAULT 0;

SET FOREIGN_KEY_CHECKS = 1;
