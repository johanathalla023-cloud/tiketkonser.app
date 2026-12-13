import { AppError } from "../../core/http/errors.js";
import { createSnapTransaction, verifyNotification } from "../../midtrans.js";
import * as paymentRepository from "./payments.repository.js";
import type { z } from "zod";
import type { paymentNotificationSchema } from "./payments.validation.js";

type PaymentNotification = z.infer<typeof paymentNotificationSchema>;

export async function createSnapSession(input: {
  id: number;
  total_amount: number;
  customer: { name: string; email: string };
}) {
  return createSnapTransaction(input);
}

export async function processNotification(notification: PaymentNotification) {
  if (!verifyNotification(notification)) {
    throw new AppError("Tanda tangan notifikasi tidak valid.", 403, "INVALID_PAYMENT_SIGNATURE");
  }
  const match = /^KON-(\d+)$/.exec(notification.order_id);
  if (!match) throw new AppError("ID pesanan tidak valid.", 400, "INVALID_ORDER_ID");

  const status = notification.transaction_status;
  const fraud = notification.fraud_status ?? "";
  let nextStatus: "paid" | "expired" | "cancelled" | null = null;
  if ((status === "capture" && fraud === "accept") || status === "settlement") nextStatus = "paid";
  else if (["expire", "cancel", "deny"].includes(status)) {
    nextStatus = status === "expire" ? "expired" : "cancelled";
  }
  if (!nextStatus) return { success: true };

  const result = await paymentRepository.applyGatewayNotification({
    orderId: Number(match[1]),
    grossAmount: Number(notification.gross_amount),
    nextStatus,
    paymentType: notification.payment_type ?? "",
    transactionId: notification.transaction_id ?? "",
  });
  if ("notFound" in result) throw new AppError("Pesanan tidak ditemukan.", 404, "ORDER_NOT_FOUND");
  if ("amountMismatch" in result) {
    throw new AppError("Nominal pembayaran tidak sesuai dengan pesanan.", 400, "PAYMENT_AMOUNT_MISMATCH");
  }
  return result;
}
