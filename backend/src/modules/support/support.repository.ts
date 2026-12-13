import type { PoolConnection } from "mysql2/promise";
import { pool } from "../../db.js";

export async function listTicketsByUser(userId: number) {
  const [tickets] = await pool.execute(
    `SELECT id, order_id, subject, status, created_at, updated_at
     FROM support_tickets WHERE user_id = ? ORDER BY updated_at DESC LIMIT 100`,
    [userId],
  );
  return tickets;
}

export async function createTicketForUser(input: {
  userId: number;
  orderId: number | null;
  subject: string;
  message: string;
}) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    if (input.orderId) {
      const [orders] = await connection.execute("SELECT id FROM orders WHERE id = ? AND user_id = ?", [
        input.orderId,
        input.userId,
      ]);
      if (!(orders as unknown[]).length) {
        await connection.rollback();
        return { orderMissing: true as const };
      }
    }

    const [result] = await connection.execute(
      "INSERT INTO support_tickets (user_id, order_id, subject, message) VALUES (?, ?, ?, ?)",
      [input.userId, input.orderId, input.subject, input.message],
    );
    const ticketId = Number((result as { insertId: number }).insertId);
    await connection.execute(
      "INSERT INTO support_ticket_messages (ticket_id, user_id, message) VALUES (?, ?, ?)",
      [ticketId, input.userId, input.message],
    );
    await connection.commit();
    return { id: ticketId };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function findTicketConversation(ticketId: number, userId: number) {
  const [tickets] = await pool.execute(
    `SELECT id, order_id, subject, message, status, resolution, created_at, updated_at
     FROM support_tickets WHERE id = ? AND user_id = ? LIMIT 1`,
    [ticketId, userId],
  );
  const ticket = (tickets as unknown[])[0];
  if (!ticket) return null;

  const [messages] = await pool.execute(
    `SELECT m.id, m.message, m.created_at, u.name AS sender
     FROM support_ticket_messages m JOIN users u ON u.id = m.user_id
     WHERE m.ticket_id = ? AND m.is_internal = 0 ORDER BY m.created_at`,
    [ticketId],
  );
  return { ticket, messages };
}

export async function appendCustomerMessage(ticketId: number, userId: number, message: string) {
  const connection: PoolConnection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [tickets] = await connection.execute(
      "SELECT id, status FROM support_tickets WHERE id = ? AND user_id = ? FOR UPDATE",
      [ticketId, userId],
    );
    const ticket = (tickets as Array<{ id: number; status: string }>)[0];
    if (!ticket) {
      await connection.rollback();
      return { missing: true as const };
    }
    if (ticket.status === "resolved" || ticket.status === "closed") {
      await connection.rollback();
      return { closed: true as const };
    }
    await connection.execute(
      "INSERT INTO support_ticket_messages (ticket_id, user_id, message) VALUES (?, ?, ?)",
      [ticket.id, userId, message],
    );
    await connection.execute("UPDATE support_tickets SET updated_at = UTC_TIMESTAMP() WHERE id = ?", [
      ticket.id,
    ]);
    await connection.commit();
    return { success: true as const };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
