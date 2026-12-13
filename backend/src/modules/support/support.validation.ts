import { z } from "zod";

export const createSupportTicketSchema = z.object({
  order_id: z.number().int().positive().nullable().optional(),
  subject: z.string().trim().min(5).max(180),
  message: z.string().trim().min(10).max(5000),
});

export const supportMessageSchema = z.object({
  message: z.string().trim().min(2).max(5000),
});

export const supportTicketIdSchema = z.coerce.number().int().positive();
