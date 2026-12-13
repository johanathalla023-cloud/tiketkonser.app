import { z } from "zod";

export const reconcileSchema = z.object({
  result: z.enum(["matched", "mismatch", "investigating"]),
  note: z.string().trim().min(3).max(500),
});

export const refundStatusSchema = z.enum([
  "requested",
  "under_review",
  "approved",
  "submitting",
  "processing",
  "rejected",
  "processed",
]);

export const refundListSchema = z.object({
  status: refundStatusSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const refundRequestSchema = z.object({
  order_id: z.number().int().positive(),
  reason: z.string().trim().min(10).max(500),
});

export const refundActionSchema = z.object({
  action: z.enum(["review", "approve", "reject", "confirm_processed"]),
  note: z.string().trim().min(3).max(500).optional(),
});

export const financeIdSchema = z.coerce.number().int().positive();
