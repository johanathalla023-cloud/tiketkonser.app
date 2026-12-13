import { z } from "zod";

export const supportListSchema = z.object({
  status: z.enum(["open", "in_progress", "resolved", "closed"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const supportAdminIdSchema = z.coerce.number().int().positive();

export const updateSupportTicketSchema = z
  .object({
    status: z.enum(["open", "in_progress", "resolved", "closed"]).optional(),
    message: z.string().trim().min(2).max(5000).optional(),
    is_internal: z.boolean().default(false),
  })
  .refine((value) => value.status !== undefined || value.message !== undefined);
