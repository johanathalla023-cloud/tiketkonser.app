import type { RequestHandler } from "express";
import { AppError } from "../../core/http/errors.js";
import * as ticketsService from "./tickets.service.js";
import { scanHistoryQuerySchema } from "./tickets.validation.js";

export const listMine: RequestHandler = async (req, res) => {
  res.json(await ticketsService.listMine(req.user!.id));
};

export const listScanHistory: RequestHandler = async (req, res) => {
  const parsed = scanHistoryQuerySchema.safeParse(req.query);
  if (!parsed.success) throw new AppError("ID event tidak valid.", 400, "VALIDATION_ERROR");
  res.json(await ticketsService.listScanHistory(req.user!, parsed.data.event_id));
};
