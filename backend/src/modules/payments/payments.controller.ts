import type { RequestHandler } from "express";
import { AppError } from "../../core/http/errors.js";
import * as paymentService from "./payments.service.js";
import { paymentNotificationSchema } from "./payments.validation.js";

export const webhook: RequestHandler = async (req, res) => {
  const parsed = paymentNotificationSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError("Notifikasi pembayaran tidak valid.", 400, "VALIDATION_ERROR");
  res.json(await paymentService.processNotification(parsed.data));
};
