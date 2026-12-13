import { z } from "zod";

export const paymentConfigUpdateSchema = z.object({ is_enabled: z.boolean() });
