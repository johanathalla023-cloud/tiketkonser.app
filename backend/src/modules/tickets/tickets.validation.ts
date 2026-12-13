import { z } from "zod";

export const scanHistoryQuerySchema = z.object({
  event_id: z.coerce.number().int().positive().optional(),
});
