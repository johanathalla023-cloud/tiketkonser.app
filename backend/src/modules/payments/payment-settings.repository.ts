import { pool } from "../../db.js";

export async function getGatewaySettings() {
  const [rows] = await pool.execute(
    "SELECT is_enabled, updated_at FROM payment_gateway_settings WHERE id = 1",
  );
  return (rows as Array<{ is_enabled: number; updated_at: Date }>)[0] ?? null;
}

export async function setGatewayEnabled(isEnabled: boolean, userId: number) {
  const [result] = await pool.execute(
    "UPDATE payment_gateway_settings SET is_enabled = ?, updated_by = ? WHERE id = 1",
    [isEnabled, userId],
  );
  return (result as { affectedRows: number }).affectedRows === 1;
}
