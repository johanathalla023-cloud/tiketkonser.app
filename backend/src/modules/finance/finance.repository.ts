import type { PoolConnection } from "mysql2/promise";
import { pool } from "../../db.js";
import type { z } from "zod";
import type { refundActionSchema, refundStatusSchema } from "./finance.validation.js";

type RefundAction = z.infer<typeof refundActionSchema>;
type RefundStatus = z.infer<typeof refundStatusSchema>;

export async function insertReconciliation(
  orderId: number,
  userId: number,
  result: "matched" | "mismatch" | "investigating",
  note: string,
) {
  const [orders] = await pool.execute("SELECT id FROM orders WHERE id = ?", [orderId]);
  if (!(orders as unknown[]).length) return false;
  await pool.execute(
    "INSERT INTO finance_reconciliations (order_id, user_id, result, note) VALUES (?, ?, ?, ?)",
    [orderId, userId, result, note],
  );
  return true;
}

export async function listRefundRequests(status: RefundStatus | undefined, page: number, limit: number) {
  const where = status ? "WHERE r.status = ?" : "";
  const values = status ? [status] : [];
  const [refunds] = await pool.execute(
    `SELECT r.id, r.order_id, r.amount, r.reason, r.status, r.gateway_refund_id, r.review_note,
            r.created_at, u.name AS customer, u.email AS customer_email, e.title AS event
     FROM refund_requests r JOIN users u ON u.id = r.requested_by
     JOIN orders o ON o.id = r.order_id JOIN events e ON e.id = o.event_id
     ${where} ORDER BY r.created_at DESC LIMIT ? OFFSET ?`,
    [...values, limit, (page - 1) * limit],
  );
  const [countRows] = await pool.execute(`SELECT COUNT(*) AS total FROM refund_requests r ${where}`, values);
  return { refunds, total: Number((countRows as Array<{ total: number }>)[0].total) };
}

export async function requestRefund(input: { orderId: number; userId: number; reason: string }) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      "SELECT id, total_amount, status FROM orders WHERE id = ? FOR UPDATE",
      [input.orderId],
    );
    const order = (rows as Array<{ id: number; total_amount: number; status: string }>)[0];
    if (!order) {
      await connection.rollback();
      return { notFound: true as const };
    }
    if (order.status !== "paid") {
      await connection.rollback();
      return { orderNotPaid: true as const };
    }
    const [existing] = await connection.execute(
      `SELECT id FROM refund_requests
       WHERE order_id = ? AND status IN ('requested', 'under_review', 'approved', 'submitting', 'processing', 'processed')
       FOR UPDATE`,
      [order.id],
    );
    if ((existing as unknown[]).length) {
      await connection.rollback();
      return { alreadyRequested: true as const };
    }
    const [result] = await connection.execute(
      "INSERT INTO refund_requests (order_id, requested_by, amount, reason) VALUES (?, ?, ?, ?)",
      [order.id, input.userId, order.total_amount, input.reason],
    );
    await connection.commit();
    return { id: Number((result as { insertId: number }).insertId), amount: Number(order.total_amount) };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function transitionRefund(
  connection: PoolConnection,
  refundId: number,
  reviewerId: number,
  action: RefundAction["action"],
  note: string | null,
) {
  const [rows] = await connection.execute(
    `SELECT r.id, r.order_id, r.amount, r.reason, r.status, o.status AS order_status
     FROM refund_requests r JOIN orders o ON o.id = r.order_id
     WHERE r.id = ? FOR UPDATE`,
    [refundId],
  );
  const refund = (
    rows as Array<{
      id: number;
      order_id: number;
      amount: number;
      reason: string;
      status: RefundStatus;
      order_status: string;
    }>
  )[0];
  if (!refund) return { notFound: true as const };

  let status: RefundStatus;
  let shouldSubmit = false;
  if (action === "review" && refund.status === "requested") status = "under_review";
  else if (action === "reject" && ["requested", "under_review"].includes(refund.status)) status = "rejected";
  else if (action === "approve" && ["under_review", "approved"].includes(refund.status)) {
    if (refund.order_status !== "paid") return { orderNotPaid: true as const };
    status = "submitting";
    shouldSubmit = true;
  } else if (action === "confirm_processed" && refund.status === "processing") status = "processed";
  else return { invalidTransition: true as const };

  await connection.execute(
    "UPDATE refund_requests SET status = ?, reviewed_by = ?, review_note = ? WHERE id = ?",
    [status, reviewerId, note, refund.id],
  );
  return { refund, status, shouldSubmit };
}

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

export async function markRefundProcessing(refundId: number, gatewayRefundId: string) {
  await pool.execute(
    "UPDATE refund_requests SET status = 'processing', gateway_refund_id = ? WHERE id = ? AND status = 'submitting'",
    [gatewayRefundId, refundId],
  );
}

export async function restoreApprovedRefund(refundId: number) {
  await pool.execute(
    "UPDATE refund_requests SET status = 'approved' WHERE id = ? AND status = 'submitting'",
    [refundId],
  );
}
