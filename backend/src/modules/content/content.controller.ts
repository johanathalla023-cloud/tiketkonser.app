import type { RequestHandler } from "express";
import { AppError } from "../../core/http/errors.js";
import * as contentService from "./content.service.js";
import { bannerIdSchema, createBannerSchema, updateBannerSchema } from "./content.validation.js";

export const list: RequestHandler = async (_req, res) => {
  res.json(await contentService.list());
};

export const create: RequestHandler = async (req, res) => {
  const parsed = createBannerSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError("Data banner tidak valid.", 400, "VALIDATION_ERROR");
  res.status(201).json(await contentService.create(req.user!.id, req.ip ?? null, parsed.data));
};

export const update: RequestHandler = async (req, res) => {
  const id = bannerIdSchema.safeParse(req.params.id);
  const parsed = updateBannerSchema.safeParse(req.body);
  if (!id.success) throw new AppError("ID banner tidak valid.", 400, "VALIDATION_ERROR");
  if (!parsed.success) throw new AppError("Perubahan banner tidak valid.", 400, "VALIDATION_ERROR");
  res.json(await contentService.update(req.user!.id, req.ip ?? null, id.data, parsed.data));
};
