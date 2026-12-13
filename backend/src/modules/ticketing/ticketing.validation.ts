import { z } from "zod";

export const ticketListQuerySchema = z.object({
  search: z.string().trim().default(""),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const ticketIdSchema = z.coerce.number().int().positive();
export const replaceTicketSchema = z.object({ reason: z.string().trim().min(5).max(500) });
