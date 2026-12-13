import type { RequestHandler } from "express";
import { AppError } from "../../core/http/errors.js";
import * as supportAdminService from "./support-admin.service.js";
import {
  supportAdminIdSchema,
  supportListSchema,
  updateSupportTicketSchema,
} from "./support-admin.validation.js";

export const list: RequestHandler = async (req, res) => {
  const parsed = supportListSchema.safeParse(req.query);
  if (!parsed.success) throw new AppError("Filter support tidak valid.", 400, "VALIDATION_ERROR");
  res.json(await supportAdminService.list(parsed.data));
};

export const get: RequestHandler = async (req, res) => {
  const id = supportAdminIdSchema.safeParse(req.params.id);
  if (!id.success) throw new AppError("ID support ticket tidak valid.", 400, "VALIDATION_ERROR");
  res.json(await supportAdminService.get(id.data));
};

export const update: RequestHandler = async (req, res) => {
  const id = supportAdminIdSchema.safeParse(req.params.id);
  const parsed = updateSupportTicketSchema.safeParse(req.body);
  if (!id.success) throw new AppError("ID support ticket tidak valid.", 400, "VALIDATION_ERROR");
  if (!parsed.success) {
    throw new AppError("Pembaruan support ticket tidak valid.", 400, "VALIDATION_ERROR");
  }
  res.json(await supportAdminService.update(id.data, req.user!.id, req.ip ?? null, parsed.data));
};
