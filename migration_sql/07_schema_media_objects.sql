-- ============================================================================
-- Migrasi Skema Object Storage Media: media_objects
-- Menggantikan penyimpanan base64 pada inbound_photos_gate & inbound_photos_unloading
-- Idempoten: aman dijalankan berulang kali.
-- ============================================================================

CREATE TABLE IF NOT EXISTS `media_objects` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `ref_type` VARCHAR(64) NOT NULL COMMENT 'gate_photo | unloading_photo | pdf_document',
  `ref_id` VARCHAR(100) NOT NULL COMMENT 'ID inbound atau entitas terkait',
  `slot` VARCHAR(64) NOT NULL COMMENT 'fotoMasuk, fotoKeluar, fotoStartUnloading, dll.',
  `storage_key` VARCHAR(512) NOT NULL COMMENT 'Kunci objek pada S3/MinIO atau local object store',
  `mime` VARCHAR(120) NOT NULL DEFAULT 'image/jpeg',
  `bytes` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `checksum_sha256` CHAR(64) NULL,
  `storage_driver` VARCHAR(32) NOT NULL DEFAULT 'local' COMMENT 's3 | local',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by` VARCHAR(100) NULL,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_media_ref_slot` (`ref_type`, `ref_id`, `slot`),
  KEY `idx_media_ref` (`ref_type`, `ref_id`),
  KEY `idx_media_storage_key` (`storage_key`(255)),
  KEY `idx_media_deleted` (`deleted_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
