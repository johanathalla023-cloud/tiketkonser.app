ALTER TABLE orders
  ADD INDEX idx_orders_status_created (status, created_at, id);

ALTER TABLE tickets
  ADD INDEX idx_tickets_created (created_at, id);

ALTER TABLE support_tickets
  ADD INDEX idx_support_user_updated (user_id, updated_at),
  ADD INDEX idx_support_status_updated (status, updated_at);

ALTER TABLE homepage_banners
  ADD INDEX idx_homepage_banners_active_order (is_active, sort_order, id);
