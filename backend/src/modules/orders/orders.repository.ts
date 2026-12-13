import type { PoolConnection } from "mysql2/promise";
import { pool } from "../../db.js";

export type SqlExecutor = { execute: typeof pool.execute };

export async function inTransaction<T>(work: (connection: PoolConnection) => Promise<T>): Promise<T> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function findTicketQuote(
  executor: SqlExecutor,
  eventId: number,
  ticketTypeId: number,
  lock: boolean,
) {
  const [rows] = await executor.execute(
    `SELECT e.id AS event_id, e.title, e.slug, e.venue, e.city, e.starts_at, e.image_url,
            tt.id AS ticket_type_id, tt.name AS ticket_type, tt.description AS ticket_description,
            tt.price AS unit_price, tt.capacity,
            tt.capacity - COALESCE((
              SELECT SUM(o.quantity) FROM orders o
              WHERE o.ticket_type_id = tt.id
                AND (o.status = 'paid' OR (o.status = 'pending' AND o.expires_at > UTC_TIMESTAMP()))
            ), 0) AS available
     FROM events e JOIN ticket_types tt ON tt.event_id = e.id
     WHERE e.id = ? AND tt.id = ? AND tt.is_active = 1 AND e.status = 'published'
       AND e.starts_at > UTC_TIMESTAMP() ${lock ? "FOR UPDATE" : ""}`,
    [eventId, ticketTypeId],
  );
  return (
    (
      rows as Array<{
        event_id: number;
        title: string;
        slug: string;
        venue: string;
        city: string;
        starts_at: Date;
        image_url: string | null;
        ticket_type_id: number;
        ticket_type: string;
        ticket_description: string | null;
        unit_price: number;
        capacity: number;
        available: number;
      }>
    )[0] ?? null
  );
}

export async function findPromo(executor: SqlExecutor, code: string, lock: boolean) {
  const [rows] = await executor.execute(
    `SELECT id, code, discount_type, discount_value, max_uses, starts_at, ends_at, is_active
     FROM promo_codes WHERE code = ? ${lock ? "FOR UPDATE" : ""}`,
    [code],
  );
  return (
    (
      rows as Array<{
        id: number;
        code: string;
        discount_type: "percent" | "fixed";
        discount_value: number;
        max_uses: number | null;
        starts_at: Date | null;
        ends_at: Date | null;
        is_active: number;
      }>
    )[0] ?? null
  );
}

export async function countPromoUses(executor: SqlExecutor, code: string) {
  const [rows] = await executor.execute(
    `SELECT COUNT(*) AS used FROM orders
     WHERE promo_code = ? AND (status = 'paid' OR (status = 'pending' AND expires_at > UTC_TIMESTAMP()))`,
    [code],
  );
  return Number((rows as Array<{ used: number }>)[0].used);
}

export async function insertPendingOrder(
  connection: PoolConnection,
  input: {
    userId: number;
    eventId: number;
    ticketTypeId: number;
    quantity: number;
    unitPrice: number;
    serviceFee: number;
    discount: number;
    promoCode: string | null;
    total: number;
  },
) {
  const [result] = await connection.execute(
    `INSERT INTO orders
     (user_id, event_id, ticket_type_id, quantity, unit_price, service_fee_amount, discount_amount, promo_code, total_amount, status, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', DATE_ADD(UTC_TIMESTAMP(), INTERVAL 15 MINUTE))`,
    [
      input.userId,
      input.eventId,
      input.ticketTypeId,
      input.quantity,
      input.unitPrice,
      input.serviceFee,
      input.discount,
      input.promoCode,
      input.total,
    ],
  );
  return Number((result as { insertId: number }).insertId);
}

export async function savePaymentToken(orderId: number, token: string) {
  await pool.execute("UPDATE orders SET midtrans_token = ? WHERE id = ?", [token, orderId]);
}

export async function cancelPendingOrder(orderId: number) {
  await pool.execute("UPDATE orders SET status = 'cancelled' WHERE id = ? AND status = 'pending'", [orderId]);
}

export async function listUserOrders(userId: number, page: number, limit: number) {
  const offset = (page - 1) * limit;
  const [countRows] = await pool.execute("SELECT COUNT(*) AS total FROM orders WHERE user_id = ?", [userId]);
  const [orders] = await pool.execute(
    `SELECT o.id, o.quantity, o.unit_price, o.service_fee_amount, o.discount_amount, o.promo_code,
            o.total_amount, o.status, o.payment_type, o.transaction_id, o.created_at, o.paid_at,
            e.title, e.slug, e.starts_at, e.venue, e.city, tt.name AS ticket_type
     FROM orders o
     JOIN events e ON e.id = o.event_id
     JOIN ticket_types tt ON tt.id = o.ticket_type_id
     WHERE o.user_id = ? ORDER BY o.created_at DESC LIMIT ? OFFSET ?`,
    [userId, limit, offset],
  );
  const total = Number((countRows as Array<{ total: number }>)[0].total);
  return { orders, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function findUserOrder(orderId: number, userId: number) {
  const [rows] = await pool.execute(
    `SELECT o.id, o.quantity, o.unit_price, o.service_fee_amount, o.discount_amount, o.promo_code,
            o.total_amount, o.status, o.payment_type, o.transaction_id, o.created_at, o.paid_at,
            e.title, e.slug, e.starts_at, e.venue, e.city, tt.name AS ticket_type
     FROM orders o
     JOIN events e ON e.id = o.event_id
     JOIN ticket_types tt ON tt.id = o.ticket_type_id
     WHERE o.id = ? AND o.user_id = ? LIMIT 1`,
    [orderId, userId],
  );
  return (rows as unknown[])[0] ?? null;
}
