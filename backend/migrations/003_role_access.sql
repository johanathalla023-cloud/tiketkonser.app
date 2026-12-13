CREATE TABLE roles (
  code VARCHAR(32) NOT NULL PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  description VARCHAR(255) NOT NULL
);

INSERT INTO roles (code, name, description) VALUES
  ('customer', 'Pengunjung', 'Mencari dan memesan tiket konser.'),
  ('super_admin', 'Super Admin', 'Mengelola seluruh platform dan hak akses.'),
  ('event_admin', 'Admin Event', 'Mengelola event yang ditugaskan.'),
  ('finance', 'Finance', 'Melihat transaksi, rekonsiliasi, dan pengajuan refund.'),
  ('ticketing_staff', 'Ticketing Staff', 'Memeriksa tiket terjual dan masalah tiket.'),
  ('marketing_manager', 'Marketing / Content Manager', 'Mengelola konten homepage dan promosi.'),
  ('customer_service', 'Customer Service', 'Menangani pesanan dan tiket bantuan pengguna.'),
  ('gate_staff', 'Gate Staff', 'Memindai tiket pada event yang ditugaskan.');

CREATE TABLE permissions (
  code VARCHAR(64) NOT NULL PRIMARY KEY,
  description VARCHAR(180) NOT NULL
);

INSERT INTO permissions (code, description) VALUES
  ('dashboard:read', 'Membuka dashboard sesuai role.'),
  ('events:read', 'Melihat data event yang boleh diakses.'),
  ('events:manage', 'Membuat dan mengubah event yang ditugaskan.'),
  ('events:assign', 'Menugaskan staf ke event.'),
  ('events:publish', 'Menyetujui dan menerbitkan event.'),
  ('sales:read', 'Melihat ringkasan penjualan event yang ditugaskan.'),
  ('finance:read', 'Melihat transaksi dan laporan keuangan.'),
  ('finance:reconcile', 'Mencatat pemeriksaan rekonsiliasi.'),
  ('refunds:manage', 'Memeriksa dan mengelola pengajuan refund.'),
  ('refunds:request', 'Membuat pengajuan refund untuk pelanggan.'),
  ('orders:read', 'Memeriksa pesanan pelanggan untuk dukungan.'),
  ('tickets:read', 'Melihat tiket terjual dan riwayat tiket.'),
  ('tickets:check-in', 'Memvalidasi dan check-in tiket.'),
  ('tickets:replace', 'Menerbitkan pengganti tiket sesuai kebijakan.'),
  ('promos:manage', 'Mengelola kode promo.'),
  ('promos:stats', 'Melihat statistik penggunaan promosi.'),
  ('content:manage', 'Mengelola banner dan konten homepage.'),
  ('support:manage', 'Menangani support ticket dan komplain.'),
  ('users:read', 'Melihat data pengguna yang diperlukan untuk dukungan.'),
  ('users:manage', 'Mengelola akun dan status pengguna.'),
  ('roles:manage', 'Mengelola permission untuk role.'),
  ('organizations:manage', 'Mengelola organisasi.'),
  ('audit:read', 'Melihat audit log.'),
  ('payment:manage', 'Melihat status konfigurasi payment gateway.');

CREATE TABLE role_permissions (
  role_code VARCHAR(32) NOT NULL,
  permission_code VARCHAR(64) NOT NULL,
  PRIMARY KEY (role_code, permission_code),
  CONSTRAINT fk_role_permissions_role FOREIGN KEY (role_code) REFERENCES roles(code) ON DELETE CASCADE,
  CONSTRAINT fk_role_permissions_permission FOREIGN KEY (permission_code) REFERENCES permissions(code) ON DELETE CASCADE
);

INSERT INTO role_permissions (role_code, permission_code) VALUES
  ('event_admin', 'dashboard:read'),
  ('event_admin', 'events:read'),
  ('event_admin', 'events:manage'),
  ('event_admin', 'sales:read'),
  ('finance', 'dashboard:read'),
  ('finance', 'finance:read'),
  ('finance', 'finance:reconcile'),
  ('finance', 'refunds:manage'),
  ('ticketing_staff', 'dashboard:read'),
  ('ticketing_staff', 'events:read'),
  ('ticketing_staff', 'tickets:read'),
  ('ticketing_staff', 'tickets:replace'),
  ('marketing_manager', 'dashboard:read'),
  ('marketing_manager', 'events:read'),
  ('marketing_manager', 'promos:manage'),
  ('marketing_manager', 'promos:stats'),
  ('marketing_manager', 'content:manage'),
  ('customer_service', 'dashboard:read'),
  ('customer_service', 'orders:read'),
  ('customer_service', 'tickets:read'),
  ('customer_service', 'support:manage'),
  ('customer_service', 'users:read'),
  ('customer_service', 'refunds:request'),
  ('gate_staff', 'dashboard:read'),
  ('gate_staff', 'events:read'),
  ('gate_staff', 'tickets:check-in'),
  ('gate_staff', 'tickets:read');

INSERT INTO role_permissions (role_code, permission_code)
SELECT 'super_admin', code FROM permissions;

CREATE TABLE event_assignments (
  event_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  role_code VARCHAR(32) NOT NULL,
  assigned_by BIGINT UNSIGNED NULL,
  assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (event_id, user_id, role_code),
  INDEX idx_event_assignments_user_role (user_id, role_code, event_id),
  CONSTRAINT fk_event_assignments_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  CONSTRAINT fk_event_assignments_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_event_assignments_role FOREIGN KEY (role_code) REFERENCES roles(code),
  CONSTRAINT fk_event_assignments_assigned_by FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE SET NULL
);

ALTER TABLE users MODIFY role VARCHAR(32) NOT NULL DEFAULT 'customer';
UPDATE users SET role = 'event_admin' WHERE role = 'organizer';
UPDATE users SET role = 'ticketing_staff' WHERE role = 'staff';
ALTER TABLE users
  ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1 AFTER role,
  ADD CONSTRAINT fk_users_role FOREIGN KEY (role) REFERENCES roles(code);

ALTER TABLE events
  MODIFY status ENUM('draft', 'pending_review', 'published', 'cancelled') NOT NULL DEFAULT 'draft';

ALTER TABLE ticket_types
  ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1 AFTER capacity;

INSERT INTO event_assignments (event_id, user_id, role_code)
SELECT e.id, e.organizer_id, 'event_admin'
FROM events e JOIN users u ON u.id = e.organizer_id
WHERE u.role = 'event_admin';

CREATE TABLE support_tickets (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  order_id BIGINT UNSIGNED NULL,
  subject VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  status ENUM('open', 'in_progress', 'resolved', 'closed') NOT NULL DEFAULT 'open',
  assigned_to BIGINT UNSIGNED NULL,
  resolution TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_support_tickets_status_created (status, created_at),
  CONSTRAINT fk_support_tickets_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_support_tickets_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL,
  CONSTRAINT fk_support_tickets_assignee FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE support_ticket_messages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  ticket_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  message TEXT NOT NULL,
  is_internal TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_support_messages_ticket (ticket_id, created_at),
  CONSTRAINT fk_support_messages_ticket FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE,
  CONSTRAINT fk_support_messages_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE refund_requests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_id BIGINT UNSIGNED NOT NULL,
  requested_by BIGINT UNSIGNED NOT NULL,
  amount BIGINT UNSIGNED NOT NULL,
  reason VARCHAR(500) NOT NULL,
  status ENUM('requested', 'under_review', 'approved', 'submitting', 'processing', 'rejected', 'processed') NOT NULL DEFAULT 'requested',
  reviewed_by BIGINT UNSIGNED NULL,
  gateway_refund_id VARCHAR(120) NULL,
  review_note VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_refund_requests_status_created (status, created_at),
  CONSTRAINT fk_refund_requests_order FOREIGN KEY (order_id) REFERENCES orders(id),
  CONSTRAINT fk_refund_requests_requester FOREIGN KEY (requested_by) REFERENCES users(id),
  CONSTRAINT fk_refund_requests_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE finance_reconciliations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  result ENUM('matched', 'mismatch', 'investigating') NOT NULL,
  note VARCHAR(500) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_finance_reconciliations_order (order_id, created_at),
  CONSTRAINT fk_finance_reconciliations_order FOREIGN KEY (order_id) REFERENCES orders(id),
  CONSTRAINT fk_finance_reconciliations_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE homepage_banners (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  subtitle VARCHAR(255) NULL,
  image_url VARCHAR(1000) NOT NULL,
  link_url VARCHAR(1000) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_by BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_homepage_banners_creator FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  actor_id BIGINT UNSIGNED NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id VARCHAR(80) NULL,
  details JSON NULL,
  ip_address VARCHAR(45) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_logs_created (created_at),
  INDEX idx_audit_logs_actor (actor_id, created_at),
  CONSTRAINT fk_audit_logs_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE payment_gateway_settings (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  is_enabled TINYINT(1) NOT NULL DEFAULT 1,
  updated_by BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_payment_gateway_settings_user FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
);

INSERT INTO payment_gateway_settings (id, is_enabled) VALUES (1, 1);

ALTER TABLE tickets
  ADD COLUMN checked_in_by BIGINT UNSIGNED NULL AFTER checked_in_at,
  ADD CONSTRAINT fk_tickets_checked_in_by FOREIGN KEY (checked_in_by) REFERENCES users(id) ON DELETE SET NULL;
