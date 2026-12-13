import { z } from "zod";
import { roleCodes } from "../roles/roles.validation.js";

export const accountRoles = ["customer", ...roleCodes] as const;

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(12).max(72),
  role: z.enum(accountRoles),
  organization_id: z.number().int().positive().nullable().optional(),
});

export const updateUserSchema = z
  .object({
    role: z.enum(accountRoles).optional(),
    organization_id: z.number().int().positive().nullable().optional(),
    is_active: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0);

export const userIdSchema = z.coerce.number().int().positive();
export const organizationSchema = z.object({ name: z.string().trim().min(2).max(150) });
