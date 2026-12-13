import { z } from "zod";

export const credentialsSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().max(190),
  password: z.string().min(8).max(72),
});

export const loginSchema = credentialsSchema.pick({ email: true, password: true });

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(190),
});

export const passwordChangeSchema = z.object({
  current_password: z.string().min(1).max(72),
  new_password: z.string().min(8).max(72),
});
