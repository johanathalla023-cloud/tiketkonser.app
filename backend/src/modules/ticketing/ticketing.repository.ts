import { randomUUID } from "node:crypto";
import type { PoolConnection } from "mysql2/promise";
import { pool } from "../../db.js";

export async function listTickets(input: {
  search: string;
  page: number;
  limit: number;
  userId: number;
  role: string;
}) {
  const conditions = [
    input.role === "super_admin" || input.role === "customer_service"
      ? "1 = 1"
      : "EXISTS (SELECT 1 FROM event_assignments ea WHERE ea.event_id = e.id AND ea.user_id = ? AND ea.role_code = ?)",
  ];
  const values: Array<number | string> =
    input.role === "super_admin" || input.role === "customer_service" ? [] : [input.userId, input.role];
  if (input.search) {
    conditions.push("(CAST(t.id AS CHAR) = ? OR CAST(o.id AS CHAR) = ? OR u.email = ?)");
    values.push(input.search, input.search, input.search.toLowerCase());
  }
  const where = conditions.join(" AND ");
  const [tickets] = await pool.execute(
    `SELECT t.id, t.status, t.checked_in_at, o.id AS order_id, o.status AS order_status,
            e.id AS event_id, e.title AS event, e.starts_at, tt.name AS ticket_type,
            u.name AS customer, u.email AS customer_email
     FROM tickets t JOIN orders o ON o.id = t.order_id JOIN events e ON e.id = t.event_id
     JOIN ticket_types tt ON tt.id = t.ticket_type_id JOIN users u ON u.id = t.user_id
     WHERE ${where} ORDER BY t.created_at DESC LIMIT ? OFFSET ?`,
    [...values, input.limit, (input.page - 1) * input.limit],
  );
  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM tickets t
     JOIN orders o ON o.id = t.order_id JOIN events e ON e.id = t.event_id
     JOIN users u ON u.id = t.user_id WHERE ${where}`,
    values,
  );
  return { tickets, total: Number((countRows as Array<{ total: number }>)[0].total) };
}

export type ReplaceableTicket = {
  id: number;
  order_id: number;
  event_id: number;
  ticket_type_id: number;
  user_id: number;
  status: string;
  starts_at: Date;
  order_status: string;
};

export async function withTransaction<T>(work: (connection: PoolConnection) => Promise<T>) {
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

export async function lockTicketForReplacement(connection: PoolConnection, ticketId: number) {
  const [rows] = await connection.execute(
    `SELECT t.id, t.order_id, t.event_id, t.ticket_type_id, t.user_id, t.status,
            e.starts_at, o.status AS order_status
     FROM tickets t JOIN events e ON e.id = t.event_id JOIN orders o ON o.id = t.order_id
     WHERE t.id = ? FOR UPDATE`,
    [ticketId],
  );
  return (rows as ReplaceableTicket[])[0] ?? null;
}

export async function isTicketingStaffAssigned(connection: PoolConnection, eventId: number, userId: number) {
  const [rows] = await connection.execute(
    `SELECT 1 FROM event_assignments
     WHERE event_id = ? AND user_id = ? AND role_code = 'ticketing_staff' LIMIT 1`,
    [eventId, userId],
  );
  return (rows as unknown[]).length > 0;
}

export async function createReplacementTicket(connection: PoolConnection, ticket: ReplaceableTicket) {
  const [result] = await connection.execute(
    "UPDATE tickets SET status = 'cancelled' WHERE id = ? AND status = 'valid'",
    [ticket.id],
  );
  if ((result as { affectedRows: number }).affectedRows !== 1) return null;
  const [replacement] = await connection.execute(
    "INSERT INTO tickets (order_id, event_id, ticket_type_id, user_id, code) VALUES (?, ?, ?, ?, ?)",
    [ticket.order_id, ticket.event_id, ticket.ticket_type_id, ticket.user_id, randomUUID()],
  );
  return Number((replacement as { insertId: number }).insertId);
}
