import type { RequestHandler } from "express";
import { AppError } from "../../core/http/errors.js";
import * as promotionService from "./promotions.service.js";
import {
  createPromotionSchema,
  promotionIdSchema,
  promotionListQuerySchema,
  updatePromotionSchema,
} from "./promotions.validation.js";

export const list: RequestHandler = async (req, res) => {
  const parsed = promotionListQuerySchema.safeParse(req.query);
  if (!parsed.success) throw new AppError("Parameter pagination tidak valid.", 400, "VALIDATION_ERROR");
  res.json(await promotionService.list(parsed.data.page, parsed.data.limit));
};

export const create: RequestHandler = async (req, res) => {
  const parsed = createPromotionSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError("Data promo tidak valid.", 400, "VALIDATION_ERROR");
  res.status(201).json(await promotionService.create(req.user!.id, parsed.data, req.ip ?? null));
};

export const update: RequestHandler = async (req, res) => {
  const id = promotionIdSchema.safeParse(req.params.id);
  const parsed = updatePromotionSchema.safeParse(req.body);
  if (!id.success) throw new AppError("ID promo tidak valid.", 400, "VALIDATION_ERROR");
  if (!parsed.success) throw new AppError("Status promo tidak valid.", 400, "VALIDATION_ERROR");
  res.json(await promotionService.setActive(req.user!.id, id.data, parsed.data.is_active, req.ip ?? null));
};
