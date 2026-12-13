import { z } from "zod";

export const assignmentRoles = ["event_admin", "ticketing_staff", "gate_staff"] as const;
export type AssignmentRole = (typeof assignmentRoles)[number];

export const eventIdSchema = z.coerce.number().int().positive();
export const eventAssignmentsSchema = z.object({
  assignments: z
    .array(
      z.object({
        user_id: z.number().int().positive(),
        role_code: z.enum(assignmentRoles),
      }),
    )
    .max(100),
});
