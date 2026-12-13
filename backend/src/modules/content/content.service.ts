import { AppError } from "../../core/http/errors.js";
import { recordAudit } from "../audit-logs/audit.service.js";
import * as contentRepository from "./content.repository.js";
import type { z } from "zod";
import type { createBannerSchema, updateBannerSchema } from "./content.validation.js";

type NewBanner = z.infer<typeof createBannerSchema>;
type BannerPatch = z.infer<typeof updateBannerSchema>;

export async function list() {
  return { banners: await contentRepository.listBanners() };
}

export async function create(userId: number, ipAddress: string | null, input: NewBanner) {
  const id = await contentRepository.insertBanner(input, userId);
  await recordAudit({
    actorId: userId,
    action: "homepage_banner.created",
    entityType: "homepage_banner",
    entityId: id,
    details: { title: input.title, is_active: input.is_active },
    ipAddress,
  });
  return { id };
}

export async function update(userId: number, ipAddress: string | null, id: number, patch: BannerPatch) {
  if (!(await contentRepository.updateBanner(id, patch))) {
    throw new AppError("Banner tidak ditemukan.", 404, "BANNER_NOT_FOUND");
  }
  await recordAudit({
    actorId: userId,
    action: "homepage_banner.updated",
    entityType: "homepage_banner",
    entityId: id,
    details: patch,
    ipAddress,
  });
  return { success: true };
}
