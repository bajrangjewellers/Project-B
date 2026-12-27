-- =============================================================================
-- Bajrang Jewellers — Hostinger MySQL Schema (utf8mb4)
-- Import this file once inside phpMyAdmin in Hostinger hPanel.
-- The Node.js server also runs CREATE TABLE IF NOT EXISTS automatically.
-- =============================================================================

CREATE TABLE IF NOT EXISTS bullion_rates (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  rate_date DATE NOT NULL,
  session_label VARCHAR(16) NOT NULL COMMENT 'AM (12:30 IST) or PM (18:30 IST) or MANUAL',
  purity VARCHAR(8) NOT NULL COMMENT '999, 995, 916, 750, 585',
  gold_per_10g DECIMAL(12,2) NOT NULL COMMENT 'Raw IBJA gold rate per 10g in INR',
  gold_per_gram DECIMAL(12,2) NOT NULL COMMENT 'Converted gold rate per 1g in INR',
  silver_per_kg DECIMAL(12,2) NULL COMMENT 'Raw IBJA silver 999 rate per 1kg in INR',
  silver_per_gram DECIMAL(12,2) NULL COMMENT 'Converted silver 999 rate per 1g in INR',
  source VARCHAR(64) NOT NULL DEFAULT 'IBJA',
  raw_payload JSON NULL,
  fetched_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_rate_entry (rate_date, session_label, purity),
  KEY idx_rate_lookup (purity, rate_date, fetched_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rate_settings (
  id TINYINT UNSIGNED NOT NULL,
  premium_24k_per_gram DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  premium_22k_per_gram DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  premium_18k_per_gram DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  premium_silver_per_gram DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  manual_override_enabled TINYINT(1) NOT NULL DEFAULT 0,
  manual_24k_per_gram DECIMAL(12,2) NULL,
  manual_22k_per_gram DECIMAL(12,2) NULL,
  manual_18k_per_gram DECIMAL(12,2) NULL,
  manual_silver_per_gram DECIMAL(12,2) NULL,
  manual_note VARCHAR(255) NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO rate_settings (id) VALUES (1)
ON DUPLICATE KEY UPDATE id = VALUES(id);

CREATE TABLE IF NOT EXISTS rate_fetch_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  trigger_source VARCHAR(32) NOT NULL COMMENT 'cron-cli, cron-http, admin-manual, startup',
  status VARCHAR(16) NOT NULL COMMENT 'success, empty, error, skipped',
  http_status INT NULL,
  message VARCHAR(512) NULL,
  records_saved INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_logs_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enquiries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  contact VARCHAR(120) NOT NULL,
  topic VARCHAR(120) NULL,
  message VARCHAR(1000) NOT NULL,
  lang VARCHAR(8) NOT NULL DEFAULT 'en',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_enquiries_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
  id VARCHAR(64) NOT NULL,
  code VARCHAR(32) NOT NULL,
  category VARCHAR(24) NOT NULL,
  name_en VARCHAR(120) NOT NULL,
  name_hi VARCHAR(160) NOT NULL,
  purity VARCHAR(8) NOT NULL DEFAULT '22K',
  approx_weight_grams DECIMAL(8,2) NOT NULL,
  image_url VARCHAR(512) NOT NULL,
  image_data MEDIUMBLOB NULL,
  image_mime VARCHAR(32) NULL,
  featured TINYINT(1) NOT NULL DEFAULT 0,
  description_en VARCHAR(600) NOT NULL DEFAULT '',
  description_hi VARCHAR(800) NOT NULL DEFAULT '',
  finish_en VARCHAR(120) NOT NULL DEFAULT '',
  finish_hi VARCHAR(160) NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_products_category_order (category, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
