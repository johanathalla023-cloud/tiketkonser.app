import { AppError } from "../../core/http/errors.js";
import { requestMidtransRefund } from "../../midtrans.js";
import { recordAudit } from "../audit-logs/audit.service.js";
import * as financeRepository from "./finance.repository.js";
import type { z } from "zod";
import type { refundActionSchema, refundListSchema } from "./finance.validation.js";

type RefundAction = z.infer<typeof refundActionSchema>;
type RefundList = z.infer<typeof refundListSchema>;

export async function reconcile(
  actorId: number,
  ipAddress: string | null,
  orderId: number,
  input: { result: "matched" | "mismatch" | "investigating"; note: string },
) {
  if (!(await financeRepository.insertReconciliation(orderId, actorId, input.result, input.note))) {
    throw new AppError("Pesanan tidak ditemukan.", 404, "ORDER_NOT_FOUND");
  }
  await recordAudit({
    actorId,
    action: "finance.reconciled",
    entityType: "order",
    entityId: orderId,
    details: input,
    ipAddress,
  });
  return { success: true };
}

export async function listRefunds(query: RefundList) {
  const result = await financeRepository.listRefundRequests(query.status, query.page, query.limit);
  return {
    refunds: result.refunds,
    pagination: {
      page: query.page,
      limit: query.limit,
      total: result.total,
      pages: Math.ceil(result.total / query.limit),
    },
  };
}

export async function requestRefund(
  actorId: number,
  ipAddress: string | null,
  input: { order_id: number; reason: string },
) {
  const result = await financeRepository.requestRefund({
    orderId: input.order_id,
    userId: actorId,
    reason: input.reason,
  });
  if ("notFound" in result) throw new AppError("Pesanan tidak ditemukan.", 404, "ORDER_NOT_FOUND");
  if ("orderNotPaid" in result) {
    throw new AppError("Refund hanya dapat diajukan untuk pesanan berhasil.", 409, "ORDER_NOT_REFUNDABLE");
  }
  if ("alreadyRequested" in result) {
    throw new AppError("Pesanan sudah memiliki pengajuan refund aktif.", 409, "REFUND_ALREADY_EXISTS");
  }
  await recordAudit({
    actorId,
    action: "refund.requested",
    entityType: "refund",
    entityId: result.id,
    details: { order_id: input.order_id },
    ipAddress,
  });
  return { id: result.id, amount: result.amount };
}

export async function updateRefund(
  actorId: number,
  ipAddress: string | null,
  refundId: number,
  input: RefundAction,
) {
  const transition = await financeRepository.withTransaction((connection) =>
    financeRepository.transitionRefund(connection, refundId, actorId, input.action, input.note ?? null),
  );
  if ("notFound" in transition) {
    throw new AppError("Pengajuan refund tidak ditemukan.", 404, "REFUND_NOT_FOUND");
  }
  if ("orderNotPaid" in transition) {
    throw new AppError("Pesanan tidak lagi memenuhi syarat refund.", 409, "ORDER_NOT_REFUNDABLE");
  }
  if ("invalidTransition" in transition) {
    throw new AppError("Perubahan status refund tidak diizinkan.", 409, "INVALID_REFUND_TRANSITION");
  }

  let status: string = transition.status;
  if (transition.shouldSubmit) {
    try {
      const gatewayRefundId = await requestMidtransRefund(
        transition.refund.order_id,
        transition.refund.id,
        transition.refund.amount,
        transition.refund.reason,
      );
      await financeRepository.markRefundProcessing(transition.refund.id, gatewayRefundId);
      status = "processing";
    } catch (error) {
      await financeRepository.restoreApprovedRefund(transition.refund.id);
      throw error;
    }
  }
  await recordAudit({
    actorId,
    action: `refund.${input.action}`,
    entityType: "refund",
    entityId: transition.refund.id,
    details: { status, note: input.note ?? null },
    ipAddress,
  });
  return { success: true, status };
}
