import type { RequestHandler } from "express";
import { AppError } from "../../core/http/errors.js";
import * as financeService from "./finance.service.js";
import {
  financeIdSchema,
  reconcileSchema,
  refundActionSchema,
  refundListSchema,
  refundRequestSchema,
} from "./finance.validation.js";

export const reconcile: RequestHandler = async (req, res) => {
  const id = financeIdSchema.safeParse(req.params.id);
  const parsed = reconcileSchema.safeParse(req.body);
  if (!id.success) throw new AppError("ID pesanan tidak valid.", 400, "VALIDATION_ERROR");
  if (!parsed.success) throw new AppError("Data rekonsiliasi tidak valid.", 400, "VALIDATION_ERROR");
  res.status(201).json(await financeService.reconcile(req.user!.id, req.ip ?? null, id.data, parsed.data));
};

export const listRefunds: RequestHandler = async (req, res) => {
  const parsed = refundListSchema.safeParse(req.query);
  if (!parsed.success) throw new AppError("Filter refund tidak valid.", 400, "VALIDATION_ERROR");
  res.json(await financeService.listRefunds(parsed.data));
};

export const requestRefund: RequestHandler = async (req, res) => {
  const parsed = refundRequestSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError("Alasan refund minimal 10 karakter.", 400, "VALIDATION_ERROR");
  res.status(201).json(await financeService.requestRefund(req.user!.id, req.ip ?? null, parsed.data));
};

export const updateRefund: RequestHandler = async (req, res) => {
  const id = financeIdSchema.safeParse(req.params.id);
  const parsed = refundActionSchema.safeParse(req.body);
  if (!id.success) throw new AppError("ID refund tidak valid.", 400, "VALIDATION_ERROR");
  if (!parsed.success) throw new AppError("Tindakan refund tidak valid.", 400, "VALIDATION_ERROR");
  res.json(await financeService.updateRefund(req.user!.id, req.ip ?? null, id.data, parsed.data));
};
