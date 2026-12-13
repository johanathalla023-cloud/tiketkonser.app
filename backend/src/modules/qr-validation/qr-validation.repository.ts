import type { PoolConnection } from "mysql2/promise";
import { pool } from "../../db.js";

export async function inTransaction<T>(work: (connection: PoolConnection) => Promise<T>) {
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

export async function findTicketForUpdate(connection: PoolConnection, code: string) {
  const [rows] = await connection.execute(
    `SELECT t.id, t.status, e.id AS event_id, e.title, e.status AS event_status, e.starts_at, e.ends_at
     FROM tickets t JOIN events e ON e.id = t.event_id
     WHERE t.code = ? FOR UPDATE`,
    [code],
  );
  return (
    (
      rows as Array<{
        id: number;
        status: string;
        event_id: number;
        title: string;
        event_status: string;
        starts_at: Date;
        ends_at: Date;
      }>
    )[0] ?? null
  );
}

export async function hasEventAssignment(
  connection: PoolConnection,
  eventId: number,
  userId: number,
  role: string,
) {
  const [rows] = await connection.execute(
    "SELECT 1 FROM event_assignments WHERE event_id = ? AND user_id = ? AND role_code = ? LIMIT 1",
    [eventId, userId, role],
  );
  return (rows as unknown[]).length > 0;
}

export async function markTicketCheckedIn(connection: PoolConnection, ticketId: number, userId: number) {
  const [result] = await connection.execute(
    "UPDATE tickets SET status = 'used', checked_in_at = UTC_TIMESTAMP(), checked_in_by = ? WHERE id = ? AND status = 'valid'",
    [userId, ticketId],
  );
  return (result as { affectedRows: number }).affectedRows === 1;
}
