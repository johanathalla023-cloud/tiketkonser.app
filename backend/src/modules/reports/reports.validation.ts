import { z } from "zod";

export const transactionListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  status: z.enum(["pending", "paid", "expired", "cancelled"]).optional(),
});

export const reportOrderSearchSchema = z.object({
  search: z.string().trim().min(3),
});

export const reportTransactionIdSchema = z.coerce.number().int().positive();
