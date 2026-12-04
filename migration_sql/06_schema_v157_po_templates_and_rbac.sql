-- SCRIPT MIGRASI 06: SCHEMA v1.5.7 — SURAT JALAN (PO TEMPLATES - DB 12), RBAC (57 KOLOM), & FEEDBACK INBOUND CHAT (DB 11)
-- Target Engine: MariaDB 12.3.3 (InnoDB, utf8mb4_unicode_ci)
-- Idempotent DDL Migration

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ============================================================================
-- 1. TABEL HEADER SURAT JALAN / TEMPLATE PO (DB 12): inbound_po_templates
-- ============================================================================
CREATE TABLE IF NOT EXISTS `inbound_po_templates` (
  `id` VARCHAR(64) NOT NULL,
  `schedule_id` VARCHAR(64) DEFAULT NULL,
  `nomor_po_asn` VARCHAR(120) NOT NULL,
  `nomor_po` VARCHAR(120) DEFAULT NULL,
  `nomor_in` VARCHAR(120) DEFAULT NULL,
  `tanggal_po` DATE DEFAULT NULL,
  `tanggal_kedatangan` DATE DEFAULT NULL,
  `nama_pt_supplier` VARCHAR(150) NOT NULL,
  `nama_brand` VARCHAR(100) NOT NULL,
  `warehouse` VARCHAR(50) NOT NULL DEFAULT 'WH BEKASI',
  `catatan` TEXT DEFAULT NULL,
  `input_mode` VARCHAR(20) NOT NULL DEFAULT 'MANUAL',
  `file_name` VARCHAR(255) DEFAULT NULL,
  `total_sku_lines` INT(11) NOT NULL DEFAULT 0,
  `total_qty` INT(11) NOT NULL DEFAULT 0,
  `created_by` VARCHAR(100) DEFAULT NULL,
  `created_by_name` VARCHAR(100) DEFAULT NULL,
  `created_by_role` VARCHAR(50) DEFAULT NULL,
  `updated_by` VARCHAR(100) DEFAULT NULL,
  `created_at_ms` BIGINT(20) DEFAULT NULL,
  `updated_at_ms` BIGINT(20) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_po_tpl_schedule_id` (`schedule_id`),
  KEY `idx_po_tpl_nomor_po_asn` (`nomor_po_asn`),
  KEY `idx_po_tpl_tanggal_po` (`tanggal_po`),
  KEY `idx_po_tpl_updated_at_ms` (`updated_at_ms`),
  CONSTRAINT `fk_po_tpl_schedule` FOREIGN KEY (`schedule_id`) REFERENCES `inbound_schedules` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 2. TABEL DETAIL ITEM SKU SURAT JALAN (DB 12): inbound_po_template_items
-- ============================================================================
CREATE TABLE IF NOT EXISTS `inbound_po_template_items` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `po_template_id` VARCHAR(64) NOT NULL,
  `row_number` INT(11) NOT NULL DEFAULT 1,
  `sku_produk` VARCHAR(100) NOT NULL,
  `sku_deskripsi` VARCHAR(255) NOT NULL,
  `sku_varian` VARCHAR(100) DEFAULT NULL,
  `qty` INT(11) NOT NULL DEFAULT 0,
  `base_price` VARCHAR(64) DEFAULT NULL,
  `tanggal_kadaluarsa` VARCHAR(32) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_po_item_template_id` (`po_template_id`),
  KEY `idx_po_item_sku_produk` (`sku_produk`),
  CONSTRAINT `fk_po_item_header` FOREIGN KEY (`po_template_id`) REFERENCES `inbound_po_templates` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 3. EKSTENSI KOLOM RBAC v1.5.7 PADA TABEL roles (22 KOLOM BARU -> TOTAL 57)
-- ============================================================================
ALTER TABLE `roles`
  ADD COLUMN IF NOT EXISTS `can_view_create_po` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_create_po_manual` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_bulk_upload_po` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_edit_delete_po` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_download_pdf_po` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_view_feedback_inbound` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_create_fu_ticket` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_reply_feedback_chat` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_close_fu_ticket` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_delete_fu_ticket` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_view_monitor_sla_antrian` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_view_monitor_sla_bongkar` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_view_monitor_sla_armada` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_view_monitor_sla_fu_seller` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_view_monitor_pie_chart` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_view_monitor_bar_chart` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_view_monitor_ticker` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_view_monitor_table` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_view_schedule_calendar` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_view_schedule_table` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_extended_edit_schedule_inbound` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `can_superuser_edit_delete_schedule` TINYINT(1) NOT NULL DEFAULT 0;

-- Seed default permissions untuk 9 role bawaan sesuai INITIAL_ROLES v1.5.7
UPDATE `roles` SET
  `can_view_create_po` = 1, `can_create_po_manual` = 1, `can_bulk_upload_po` = 1, `can_edit_delete_po` = 1, `can_download_pdf_po` = 1,
  `can_view_feedback_inbound` = 1, `can_create_fu_ticket` = 1, `can_reply_feedback_chat` = 1, `can_close_fu_ticket` = 1, `can_delete_fu_ticket` = 1,
  `can_view_monitor_sla_antrian` = 1, `can_view_monitor_sla_bongkar` = 1, `can_view_monitor_sla_armada` = 1, `can_view_monitor_sla_fu_seller` = 1,
  `can_view_monitor_pie_chart` = 1, `can_view_monitor_bar_chart` = 1, `can_view_monitor_ticker` = 1, `can_view_monitor_table` = 1,
  `can_view_schedule_calendar` = 1, `can_view_schedule_table` = 1, `can_extended_edit_schedule_inbound` = 1, `can_superuser_edit_delete_schedule` = 1
WHERE `role_name` = 'Superuser';

UPDATE `roles` SET
  `can_view_create_po` = 1, `can_create_po_manual` = 1, `can_bulk_upload_po` = 1, `can_edit_delete_po` = 1, `can_download_pdf_po` = 1,
  `can_view_feedback_inbound` = 1, `can_create_fu_ticket` = 1, `can_reply_feedback_chat` = 1, `can_close_fu_ticket` = 1, `can_delete_fu_ticket` = 1,
  `can_view_monitor_sla_antrian` = 1, `can_view_monitor_sla_bongkar` = 1, `can_view_monitor_sla_armada` = 1, `can_view_monitor_sla_fu_seller` = 1,
  `can_view_monitor_pie_chart` = 1, `can_view_monitor_bar_chart` = 1, `can_view_monitor_ticker` = 1, `can_view_monitor_table` = 1,
  `can_view_schedule_calendar` = 1, `can_view_schedule_table` = 1, `can_extended_edit_schedule_inbound` = 0, `can_superuser_edit_delete_schedule` = 0
WHERE `role_name` = 'Koordinator';

UPDATE `roles` SET
  `can_view_create_po` = 1, `can_create_po_manual` = 1, `can_bulk_upload_po` = 1, `can_edit_delete_po` = 1, `can_download_pdf_po` = 1,
  `can_view_feedback_inbound` = 1, `can_create_fu_ticket` = 1, `can_reply_feedback_chat` = 1, `can_close_fu_ticket` = 1, `can_delete_fu_ticket` = 0,
  `can_view_monitor_sla_antrian` = 1, `can_view_monitor_sla_bongkar` = 1, `can_view_monitor_sla_armada` = 1, `can_view_monitor_sla_fu_seller` = 1,
  `can_view_monitor_pie_chart` = 1, `can_view_monitor_bar_chart` = 1, `can_view_monitor_ticker` = 1, `can_view_monitor_table` = 1,
  `can_view_schedule_calendar` = 1, `can_view_schedule_table` = 1, `can_extended_edit_schedule_inbound` = 0, `can_superuser_edit_delete_schedule` = 0
WHERE `role_name` = 'Leader Inbound';

UPDATE `roles` SET
  `can_view_create_po` = 1, `can_create_po_manual` = 1, `can_bulk_upload_po` = 1, `can_edit_delete_po` = 1, `can_download_pdf_po` = 1,
  `can_view_feedback_inbound` = 1, `can_create_fu_ticket` = 1, `can_reply_feedback_chat` = 1, `can_close_fu_ticket` = 1, `can_delete_fu_ticket` = 0,
  `can_view_monitor_sla_antrian` = 1, `can_view_monitor_sla_bongkar` = 1, `can_view_monitor_sla_armada` = 1, `can_view_monitor_sla_fu_seller` = 1,
  `can_view_monitor_pie_chart` = 1, `can_view_monitor_bar_chart` = 1, `can_view_monitor_ticker` = 1, `can_view_monitor_table` = 1,
  `can_view_schedule_calendar` = 1, `can_view_schedule_table` = 1, `can_extended_edit_schedule_inbound` = 0, `can_superuser_edit_delete_schedule` = 0
WHERE `role_name` = 'BD Partnership';

UPDATE `roles` SET
  `can_view_create_po` = 0, `can_create_po_manual` = 0, `can_bulk_upload_po` = 0, `can_edit_delete_po` = 0, `can_download_pdf_po` = 0,
  `can_view_feedback_inbound` = 0, `can_create_fu_ticket` = 0, `can_reply_feedback_chat` = 0, `can_close_fu_ticket` = 0, `can_delete_fu_ticket` = 0,
  `can_view_monitor_sla_antrian` = 1, `can_view_monitor_sla_bongkar` = 0, `can_view_monitor_sla_armada` = 1, `can_view_monitor_sla_fu_seller` = 0,
  `can_view_monitor_pie_chart` = 1, `can_view_monitor_bar_chart` = 1, `can_view_monitor_ticker` = 1, `can_view_monitor_table` = 1,
  `can_view_schedule_calendar` = 0, `can_view_schedule_table` = 0, `can_extended_edit_schedule_inbound` = 0, `can_superuser_edit_delete_schedule` = 0
WHERE `role_name` = 'Komandan Security';

UPDATE `roles` SET
  `can_view_create_po` = 0, `can_create_po_manual` = 0, `can_bulk_upload_po` = 0, `can_edit_delete_po` = 0, `can_download_pdf_po` = 0,
  `can_view_feedback_inbound` = 0, `can_create_fu_ticket` = 0, `can_reply_feedback_chat` = 0, `can_close_fu_ticket` = 0, `can_delete_fu_ticket` = 0,
  `can_view_monitor_sla_antrian` = 1, `can_view_monitor_sla_bongkar` = 0, `can_view_monitor_sla_armada` = 1, `can_view_monitor_sla_fu_seller` = 0,
  `can_view_monitor_pie_chart` = 1, `can_view_monitor_bar_chart` = 1, `can_view_monitor_ticker` = 1, `can_view_monitor_table` = 1,
  `can_view_schedule_calendar` = 0, `can_view_schedule_table` = 0, `can_extended_edit_schedule_inbound` = 0, `can_superuser_edit_delete_schedule` = 0
WHERE `role_name` = 'Security';

UPDATE `roles` SET
  `can_view_create_po` = 1, `can_create_po_manual` = 0, `can_bulk_upload_po` = 0, `can_edit_delete_po` = 0, `can_download_pdf_po` = 1,
  `can_view_feedback_inbound` = 1, `can_create_fu_ticket` = 1, `can_reply_feedback_chat` = 1, `can_close_fu_ticket` = 0, `can_delete_fu_ticket` = 0,
  `can_view_monitor_sla_antrian` = 1, `can_view_monitor_sla_bongkar` = 1, `can_view_monitor_sla_armada` = 1, `can_view_monitor_sla_fu_seller` = 1,
  `can_view_monitor_pie_chart` = 1, `can_view_monitor_bar_chart` = 1, `can_view_monitor_ticker` = 1, `can_view_monitor_table` = 1,
  `can_view_schedule_calendar` = 1, `can_view_schedule_table` = 1, `can_extended_edit_schedule_inbound` = 0, `can_superuser_edit_delete_schedule` = 0
WHERE `role_name` = 'QC Inbound';

UPDATE `roles` SET
  `can_view_create_po` = 1, `can_create_po_manual` = 1, `can_bulk_upload_po` = 1, `can_edit_delete_po` = 1, `can_download_pdf_po` = 1,
  `can_view_feedback_inbound` = 1, `can_create_fu_ticket` = 1, `can_reply_feedback_chat` = 1, `can_close_fu_ticket` = 1, `can_delete_fu_ticket` = 1,
  `can_view_monitor_sla_antrian` = 1, `can_view_monitor_sla_bongkar` = 1, `can_view_monitor_sla_armada` = 1, `can_view_monitor_sla_fu_seller` = 1,
  `can_view_monitor_pie_chart` = 1, `can_view_monitor_bar_chart` = 1, `can_view_monitor_ticker` = 1, `can_view_monitor_table` = 1,
  `can_view_schedule_calendar` = 1, `can_view_schedule_table` = 1, `can_extended_edit_schedule_inbound` = 0, `can_superuser_edit_delete_schedule` = 0
WHERE `role_name` = 'Admin Inbound';

UPDATE `roles` SET
  `can_view_create_po` = 1, `can_create_po_manual` = 1, `can_bulk_upload_po` = 1, `can_edit_delete_po` = 1, `can_download_pdf_po` = 1,
  `can_view_feedback_inbound` = 1, `can_create_fu_ticket` = 1, `can_reply_feedback_chat` = 1, `can_close_fu_ticket` = 1, `can_delete_fu_ticket` = 0,
  `can_view_monitor_sla_antrian` = 1, `can_view_monitor_sla_bongkar` = 1, `can_view_monitor_sla_armada` = 1, `can_view_monitor_sla_fu_seller` = 1,
  `can_view_monitor_pie_chart` = 1, `can_view_monitor_bar_chart` = 1, `can_view_monitor_ticker` = 1, `can_view_monitor_table` = 1,
  `can_view_schedule_calendar` = 1, `can_view_schedule_table` = 1, `can_extended_edit_schedule_inbound` = 0, `can_superuser_edit_delete_schedule` = 0
WHERE `role_name` = 'Seller';

-- ============================================================================
-- 4. EKSTENSI KOLOM FEEDBACK INBOUND CHAT (DB 11) PADA inbound_followup_submissions
-- ============================================================================
ALTER TABLE `inbound_followup_submissions`
  ADD COLUMN IF NOT EXISTS `ticket_code` VARCHAR(32) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `sku_kode` VARCHAR(100) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `sku_deskripsi` VARCHAR(255) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `created_by_role` VARCHAR(64) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `closed_by_role` VARCHAR(64) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `messages_json` LONGTEXT DEFAULT NULL;

-- ============================================================================
-- 5. OPTIMASI INDEKS (SQL-04): DROP INDEKS REDUNDAN & TAMBAH INDEKS COMPOSITE/ORDER
-- ============================================================================
ALTER TABLE `users`
  DROP INDEX IF EXISTS `idx_username`;

ALTER TABLE `inbound_gate`
  ADD INDEX IF NOT EXISTS `idx_gate_waktu_masuk` (`waktu_masuk`);

ALTER TABLE `ba_documents`
  ADD INDEX IF NOT EXISTS `idx_ba_tanggal_created` (`tanggal`, `created_at_ms`);

SET FOREIGN_KEY_CHECKS = 1;
