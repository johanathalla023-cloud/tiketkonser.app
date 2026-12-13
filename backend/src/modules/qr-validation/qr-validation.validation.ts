import { z } from "zod";

export const checkInSchema = z.object({
  code: z.string().trim().min(10).max(80),
  event_id: z.number().int().positive().optional(),
});
