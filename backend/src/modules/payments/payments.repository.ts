import { randomUUID } from "node:crypto";
import { pool } from "../../db.js";

export async function applyGatewayNotification(input: {
  orderId: number;
  grossAmount: number;
  nextStatus: "paid" | "expired" | "cancelled";
  paymentType: string;
  transactionId: string;
}) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      `SELECT id, user_id, status, quantity, event_id, ticket_type_id, total_amount
       FROM orders WHERE id = ? FOR UPDATE`,
      [input.orderId],
    );
    const order = (
      rows as Array<{
        id: number;
        user_id: number;
        status: string;
        quantity: number;
        event_id: number;
        ticket_type_id: number;
        total_amount: number;
      }>
    )[0];
    if (!order) {
      await connection.rollback();
      return { notFound: true as const };
    }
    if (Number(input.grossAmount) !== Number(order.total_amount)) {
      await connection.rollback();
      return { amountMismatch: true as const };
    }
    if (order.status !== "paid") {
      await connection.execute(
        `UPDATE orders SET status = ?, payment_type = ?, transaction_id = ?,
           paid_at = CASE WHEN ? = 'paid' THEN UTC_TIMESTAMP() ELSE paid_at END
         WHERE id = ?`,
        [input.nextStatus, input.paymentType, input.transactionId, input.nextStatus, input.orderId],
      );
      if (input.nextStatus === "paid") {
        for (let i = 0; i < order.quantity; i += 1) {
          await connection.execute(
            "INSERT INTO tickets (order_id, event_id, ticket_type_id, user_id, code) VALUES (?, ?, ?, ?, ?)",
            [input.orderId, order.event_id, order.ticket_type_id, order.user_id, randomUUID()],
          );
        }
      }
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
