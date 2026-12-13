import type { RequestHandler } from "express";
import { AppError } from "../../core/http/errors.js";
import * as qrValidationService from "./qr-validation.service.js";
import { checkInSchema } from "./qr-validation.validation.js";

export const checkIn: RequestHandler = async (req, res) => {
  const parsed = checkInSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError("Kode tiket tidak valid.", 400, "VALIDATION_ERROR");
  res.json(await qrValidationService.checkIn(req.user!, parsed.data));
};
