import { z } from "zod";

export const roleCodes = [
  "super_admin",
  "event_admin",
  "finance",
  "ticketing_staff",
  "marketing_manager",
  "customer_service",
  "gate_staff",
] as const;

export const permissionUpdateSchema = z.object({
  permissions: z.array(z.string().min(1)).max(100),
});

export const roleCodeSchema = z.enum(roleCodes);
