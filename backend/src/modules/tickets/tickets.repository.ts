import { pool } from "../../db.js";
import type { AuthUser } from "../../auth.js";

export async function listMine(userId: number) {
  const [tickets] = await pool.execute(
    `SELECT t.id, t.code, t.status, t.checked_in_at, e.title, e.starts_at, e.venue, e.city,
            tt.name AS ticket_type, o.id AS order_id
     FROM tickets t JOIN events e ON e.id = t.event_id
     JOIN orders o ON o.id = t.order_id JOIN ticket_types tt ON tt.id = t.ticket_type_id
     WHERE t.user_id = ? ORDER BY e.starts_at ASC`,
    [userId],
  );
  return tickets;
}

export async function listScanHistory(user: AuthUser, eventId?: number) {
  const scope =
    user.role === "super_admin"
      ? "1 = 1"
      : "EXISTS (SELECT 1 FROM event_assignments ea WHERE ea.event_id = e.id AND ea.user_id = ? AND ea.role_code = ?)";
  const values: Array<number | string> = user.role === "super_admin" ? [] : [user.id, user.role];
  if (eventId !== undefined) values.push(eventId);
  const [scans] = await pool.execute(
    `SELECT t.id, t.status, t.checked_in_at, e.id AS event_id, e.title AS event,
            u.name AS scanned_by, tt.name AS ticket_type
     FROM tickets t JOIN events e ON e.id = t.event_id
     LEFT JOIN users u ON u.id = t.checked_in_by
     JOIN ticket_types tt ON tt.id = t.ticket_type_id
     WHERE ${scope}${eventId !== undefined ? " AND e.id = ?" : ""}
       AND t.checked_in_at IS NOT NULL
     ORDER BY t.checked_in_at DESC LIMIT 200`,
    values,
  );
  return scans;
}
