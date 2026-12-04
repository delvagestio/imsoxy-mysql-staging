-- ============================================================================
-- Skema Audit Log untuk perubahan sensitif (RBAC, akun, sesi, penghapusan, sinkronisasi)
-- Idempoten: aman dijalankan berulang kali.
-- ============================================================================

CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `actor_username` VARCHAR(100) NOT NULL,
  `actor_role` VARCHAR(100) NULL DEFAULT NULL,
  `action` VARCHAR(64) NOT NULL,
  `target_type` VARCHAR(64) NOT NULL,
  `target_id` VARCHAR(100) NULL DEFAULT NULL,
  `details_json` LONGTEXT NULL DEFAULT NULL,
  `ip_address` VARCHAR(64) NULL DEFAULT NULL,
  `user_agent` VARCHAR(255) NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_audit_action_created` (`action`, `created_at`),
  KEY `idx_audit_actor` (`actor_username`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
