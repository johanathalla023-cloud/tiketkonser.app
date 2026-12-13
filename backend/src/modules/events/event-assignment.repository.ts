import { pool } from "../../db.js";
import type { AssignmentRole } from "./event-assignment.validation.js";

export async function listAssignments(eventId: number) {
  const [events] = await pool.execute("SELECT id FROM events WHERE id = ?", [eventId]);
  if (!(events as unknown[]).length) return null;
  const [assignments] = await pool.execute(
    `SELECT ea.user_id, ea.role_code, u.name, u.email
     FROM event_assignments ea JOIN users u ON u.id = ea.user_id
     WHERE ea.event_id = ? ORDER BY ea.role_code, u.name`,
    [eventId],
  );
  return assignments;
}

export async function replaceAssignments(
  eventId: number,
  assignments: Array<{ user_id: number; role_code: AssignmentRole }>,
  assignedBy: number,
) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [events] = await connection.execute("SELECT id FROM events WHERE id = ? FOR UPDATE", [eventId]);
    if (!(events as unknown[]).length) {
      await connection.rollback();
      return { eventMissing: true as const };
    }
    for (const assignment of assignments) {
      const [users] = await connection.execute(
        "SELECT id FROM users WHERE id = ? AND role = ? AND is_active = 1",
        [assignment.user_id, assignment.role_code],
      );
      if (!(users as unknown[]).length) {
        await connection.rollback();
        return { invalidUser: true as const };
      }
    }
    await connection.execute("DELETE FROM event_assignments WHERE event_id = ?", [eventId]);
    for (const assignment of assignments) {
      await connection.execute(
        "INSERT INTO event_assignments (event_id, user_id, role_code, assigned_by) VALUES (?, ?, ?, ?)",
        [eventId, assignment.user_id, assignment.role_code, assignedBy],
      );
    }
    await connection.commit();
    return { success: true as const };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
