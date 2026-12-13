import type { RequestHandler } from "express";
import { AppError } from "../../core/http/errors.js";
import * as reportService from "./reports.service.js";
import {
  reportOrderSearchSchema,
  reportTransactionIdSchema,
  transactionListQuerySchema,
} from "./reports.validation.js";

export const overview: RequestHandler = async (req, res) => {
  res.json(await reportService.overview(req.user!));
};

export const transactions: RequestHandler = async (req, res) => {
  const parsed = transactionListQuerySchema.safeParse(req.query);
  if (!parsed.success) throw new AppError("Filter transaksi tidak valid.", 400, "VALIDATION_ERROR");
  res.json(await reportService.transactions(parsed.data.page, parsed.data.limit, parsed.data.status));
};

export const exportTransactions: RequestHandler = async (_req, res) => {
  res
    .type("text/csv")
    .attachment("konserku-transactions.csv")
    .send(await reportService.transactionCsv());
};

export const searchOrders: RequestHandler = async (req, res) => {
  const parsed = reportOrderSearchSchema.safeParse(req.query);
  if (!parsed.success)
    throw new AppError("Cari dengan ID pesanan atau email pelanggan.", 400, "VALIDATION_ERROR");
  res.json(await reportService.searchOrders(parsed.data.search));
};

export const transactionDetails: RequestHandler = async (req, res) => {
  const id = reportTransactionIdSchema.safeParse(req.params.id);
  if (!id.success) throw new AppError("ID pesanan tidak valid.", 400, "VALIDATION_ERROR");
  res.json(await reportService.transactionDetails(id.data));
};
