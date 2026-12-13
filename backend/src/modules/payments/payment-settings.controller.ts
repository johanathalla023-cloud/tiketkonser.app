import type { RequestHandler } from "express";
import { AppError } from "../../core/http/errors.js";
import * as paymentSettingsService from "./payment-settings.service.js";
import { paymentConfigUpdateSchema } from "./payment-settings.validation.js";

export const getConfig: RequestHandler = async (_req, res) => {
  res.json(await paymentSettingsService.getConfig());
};

export const updateConfig: RequestHandler = async (req, res) => {
  const parsed = paymentConfigUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError("Status payment gateway tidak valid.", 400, "VALIDATION_ERROR");
  }
  res.json(await paymentSettingsService.setEnabled(req.user!.id, req.ip ?? null, parsed.data.is_enabled));
};
