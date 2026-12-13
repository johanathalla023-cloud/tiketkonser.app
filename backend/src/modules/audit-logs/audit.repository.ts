import { pool } from "../../db.js";

export async function insertAuditLog(input: {
  actorId: number | null;
  action: string;
  entityType: string;
  entityId: number | string | null;
  details: Record<string, unknown>;
  ipAddress: string | null;
}) {
  await pool.execute(
    `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details, ip_address)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      input.actorId,
      input.action,
      input.entityType,
      input.entityId,
      JSON.stringify(input.details),
      input.ipAddress,
    ],
  );
}

export async function listRecentAuditLogs(page: number, limit: number) {
  const offset = (page - 1) * limit;
  const [logs] = await pool.execute(
    `SELECT a.id, a.action, a.entity_type, a.entity_id, a.details, a.ip_address, a.created_at,
            u.name AS actor_name, u.email AS actor_email
     FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id
     ORDER BY a.created_at DESC LIMIT ? OFFSET ?`,
    [limit, offset],
  );
  const [countRows] = await pool.execute("SELECT COUNT(*) AS total FROM audit_logs");
  return { logs, total: Number((countRows as Array<{ total: number }>)[0].total) };
}
