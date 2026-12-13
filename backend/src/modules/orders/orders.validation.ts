import { z } from "zod";

export const checkoutSchema = z.object({
  event_id: z.number().int().positive(),
  ticket_type_id: z.number().int().positive(),
  quantity: z.number().int().min(1).max(6),
  promo_code: z
    .string()
    .trim()
    .max(40)
    .optional()
    .transform((value) => value?.toUpperCase() || null),
});

export const orderIdSchema = z.coerce.number().int().positive();

export const orderPaginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
