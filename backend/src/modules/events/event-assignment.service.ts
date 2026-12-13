import { AppError } from "../../core/http/errors.js";
import { recordAudit } from "../audit-logs/audit.service.js";
import * as assignmentRepository from "./event-assignment.repository.js";
import type { z } from "zod";
import type { eventAssignmentsSchema } from "./event-assignment.validation.js";

type EventAssignments = z.infer<typeof eventAssignmentsSchema>["assignments"];

export async function list(eventId: number) {
  const assignments = await assignmentRepository.listAssignments(eventId);
  if (!assignments) throw new AppError("Konser tidak ditemukan.", 404, "EVENT_NOT_FOUND");
  return { assignments };
}

export async function replace(
  actorId: number,
  ipAddress: string | null,
  eventId: number,
  assignments: EventAssignments,
) {
  const unique = new Set(assignments.map((item) => `${item.user_id}:${item.role_code}`));
  if (unique.size !== assignments.length) {
    throw new AppError("Penugasan tidak boleh duplikat.", 400, "DUPLICATE_ASSIGNMENT");
  }
  const result = await assignmentRepository.replaceAssignments(eventId, assignments, actorId);
  if ("eventMissing" in result) throw new AppError("Konser tidak ditemukan.", 404, "EVENT_NOT_FOUND");
  if ("invalidUser" in result) {
    throw new AppError(
      "Akun harus aktif dan memiliki role yang sesuai penugasan.",
      400,
      "INVALID_ASSIGNMENT_USER",
    );
  }
  await recordAudit({
    actorId,
    action: "event.assignments.updated",
    entityType: "event",
    entityId: eventId,
    details: { assignments },
    ipAddress,
  });
  return { success: true };
}
