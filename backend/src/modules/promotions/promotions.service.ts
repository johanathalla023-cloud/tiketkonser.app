import { AppError } from "../../core/http/errors.js";
import { recordAudit } from "../audit-logs/audit.service.js";
import * as promotionRepository from "./promotions.repository.js";
import type { z } from "zod";
import type { createPromotionSchema } from "./promotions.validation.js";

type CreatePromotion = z.infer<typeof createPromotionSchema>;

const toMysqlDatetime = (value: string) => new Date(value).toISOString().slice(0, 19).replace("T", " ");

export async function list(page: number, limit: number) {
  const result = await promotionRepository.listPromotions(page, limit);
  return {
    promos: result.promos,
    pagination: { page, limit, total: result.total, pages: Math.ceil(result.total / limit) },
  };
}

export async function create(actorId: number, input: CreatePromotion, ipAddress: string | null) {
  if (input.discount_type === "percent" && input.discount_value > 100) {
    throw new AppError("Diskon persen maksimal 100%.", 400, "INVALID_DISCOUNT");
  }
  if (input.starts_at && input.ends_at && input.ends_at <= input.starts_at) {
    throw new AppError("Tanggal akhir harus setelah tanggal mulai.", 400, "INVALID_PROMOTION_DATES");
  }
  const id = await promotionRepository.insertPromotion({
    code: input.code,
    discountType: input.discount_type,
    discountValue: input.discount_value,
    maxUses: input.max_uses ?? null,
    startsAt: input.starts_at ? toMysqlDatetime(input.starts_at) : null,
    endsAt: input.ends_at ? toMysqlDatetime(input.ends_at) : null,
    createdBy: actorId,
  });
  await recordAudit({
    actorId,
    action: "promotion.created",
    entityType: "promotion",
    entityId: id,
    details: { code: input.code },
    ipAddress,
  });
  return { id, code: input.code };
}

export async function setActive(actorId: number, id: number, isActive: boolean, ipAddress: string | null) {
  if (!(await promotionRepository.setPromotionActive(id, isActive))) {
    throw new AppError("Kode promo tidak ditemukan.", 404, "PROMOTION_NOT_FOUND");
  }
  await recordAudit({
    actorId,
    action: "promotion.status.updated",
    entityType: "promotion",
    entityId: id,
    details: { is_active: isActive },
    ipAddress,
  });
  return { success: true };
}
