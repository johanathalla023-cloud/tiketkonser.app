ALTER TABLE events
  ADD COLUMN artist_name VARCHAR(180) NULL AFTER title,
  ADD COLUMN category VARCHAR(80) NOT NULL DEFAULT 'Lainnya' AFTER artist_name,
  ADD COLUMN is_featured TINYINT(1) NOT NULL DEFAULT 0 AFTER image_url,
  ADD INDEX idx_events_category (category, status, starts_at);

ALTER TABLE orders
  MODIFY total_amount BIGINT UNSIGNED NOT NULL,
  ADD COLUMN ticket_type_id BIGINT UNSIGNED NULL AFTER event_id,
  ADD COLUMN unit_price BIGINT UNSIGNED NOT NULL DEFAULT 0 AFTER quantity,
  ADD COLUMN service_fee_amount BIGINT UNSIGNED NOT NULL DEFAULT 0 AFTER unit_price,
  ADD COLUMN discount_amount BIGINT UNSIGNED NOT NULL DEFAULT 0 AFTER service_fee_amount,
  ADD COLUMN promo_code VARCHAR(40) NULL AFTER discount_amount,
  ADD COLUMN payment_type VARCHAR(80) NULL AFTER midtrans_token,
  ADD COLUMN transaction_id VARCHAR(120) NULL AFTER payment_type,
  ADD COLUMN paid_at DATETIME NULL AFTER transaction_id,
  ADD INDEX idx_orders_promo (promo_code, status, expires_at);

CREATE TABLE IF NOT EXISTS ticket_types (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  event_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(255) NULL,
  price BIGINT UNSIGNED NOT NULL,
  capacity INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_ticket_types_event (event_id),
  CONSTRAINT fk_ticket_types_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
);

INSERT INTO ticket_types (event_id, name, price, capacity)
SELECT e.id, 'Regular', e.price, e.capacity
FROM events e
WHERE NOT EXISTS (SELECT 1 FROM ticket_types tt WHERE tt.event_id = e.id);

UPDATE orders o
JOIN ticket_types tt ON tt.event_id = o.event_id
SET o.ticket_type_id = tt.id, o.unit_price = tt.price
WHERE o.ticket_type_id IS NULL;

ALTER TABLE orders
  MODIFY ticket_type_id BIGINT UNSIGNED NOT NULL,
  ADD CONSTRAINT fk_orders_ticket_type FOREIGN KEY (ticket_type_id) REFERENCES ticket_types(id);

ALTER TABLE tickets
  ADD COLUMN ticket_type_id BIGINT UNSIGNED NULL AFTER event_id,
  ADD CONSTRAINT fk_tickets_ticket_type FOREIGN KEY (ticket_type_id) REFERENCES ticket_types(id);

UPDATE tickets t
JOIN orders o ON o.id = t.order_id
SET t.ticket_type_id = o.ticket_type_id
WHERE t.ticket_type_id IS NULL;

ALTER TABLE tickets
  MODIFY ticket_type_id BIGINT UNSIGNED NOT NULL;

CREATE TABLE IF NOT EXISTS promo_codes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  discount_type ENUM('percent', 'fixed') NOT NULL,
  discount_value BIGINT UNSIGNED NOT NULL,
  max_uses INT UNSIGNED NULL,
  starts_at DATETIME NULL,
  ends_at DATETIME NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_by BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_promo_codes_creator FOREIGN KEY (created_by) REFERENCES users(id)
);
