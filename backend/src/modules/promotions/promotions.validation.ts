import { z } from "zod";

export const promotionListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const createPromotionSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((value) => value.toUpperCase()),
  discount_type: z.enum(["percent", "fixed"]),
  discount_value: z.number().int().positive(),
  max_uses: z.number().int().positive().nullable().optional(),
  starts_at: z.string().datetime().nullable().optional(),
  ends_at: z.string().datetime().nullable().optional(),
});

export const updatePromotionSchema = z.object({ is_active: z.boolean() });
export const promotionIdSchema = z.coerce.number().int().positive();
