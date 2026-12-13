import { pool } from "../../db.js";
import type { z } from "zod";
import type { updateSupportTicketSchema } from "./support-admin.validation.js";

type SupportTicketPatch = z.infer<typeof updateSupportTicketSchema>;

export async function listAdminTickets(
  status: "open" | "in_progress" | "resolved" | "closed" | undefined,
  page: number,
  limit: number,
) {
  const offset = (page - 1) * limit;
  const where = status ? "WHERE s.status = ?" : "";
  const values = status ? [status] : [];
  const [tickets] = await pool.execute(
    `SELECT s.id, s.order_id, s.subject, s.message AS initial_message, s.status, s.created_at, s.updated_at,
            u.name AS customer, u.email AS customer_email, COUNT(m.id) AS messages
     FROM support_tickets s JOIN users u ON u.id = s.user_id
     LEFT JOIN support_ticket_messages m ON m.ticket_id = s.id
     ${where}
     GROUP BY s.id ORDER BY s.updated_at DESC LIMIT ? OFFSET ?`,
    [...values, limit, offset],
  );
  const [countRows] = await pool.execute(`SELECT COUNT(*) AS total FROM support_tickets s ${where}`, values);
  return { tickets, total: Number((countRows as Array<{ total: number }>)[0].total) };
}

export async function getAdminTicket(id: number) {
  const [rows] = await pool.execute(
    `SELECT s.*, u.name AS customer, u.email AS customer_email
     FROM support_tickets s JOIN users u ON u.id = s.user_id WHERE s.id = ? LIMIT 1`,
    [id],
  );
  const ticket = (rows as unknown[])[0];
  if (!ticket) return null;
  const [messages] = await pool.execute(
    `SELECT m.id, m.message, m.is_internal, m.created_at, u.name AS sender
     FROM support_ticket_messages m JOIN users u ON u.id = m.user_id
     WHERE m.ticket_id = ? ORDER BY m.created_at`,
    [id],
  );
  return { ticket, messages };
}

export async function updateAdminTicket(id: number, userId: number, patch: SupportTicketPatch) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute("SELECT id FROM support_tickets WHERE id = ? FOR UPDATE", [id]);
    if (!(rows as unknown[]).length) {
      await connection.rollback();
      return false;
    }
    if (patch.status !== undefined) {
      await connection.execute(
        "UPDATE support_tickets SET status = ?, assigned_to = ?, resolution = ? WHERE id = ?",
        [patch.status, userId, patch.status === "resolved" ? (patch.message ?? null) : null, id],
      );
    }
    if (patch.message) {
      await connection.execute(
        "INSERT INTO support_ticket_messages (ticket_id, user_id, message, is_internal) VALUES (?, ?, ?, ?)",
        [id, userId, patch.message, patch.is_internal],
      );
    }
    await connection.commit();
    return true;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
