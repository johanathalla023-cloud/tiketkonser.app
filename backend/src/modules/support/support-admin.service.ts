import { AppError } from "../../core/http/errors.js";
import { recordAudit } from "../audit-logs/audit.service.js";
import * as supportRepository from "./support-admin.repository.js";
import type { z } from "zod";
import type { supportListSchema, updateSupportTicketSchema } from "./support-admin.validation.js";

type SupportList = z.infer<typeof supportListSchema>;
type SupportTicketPatch = z.infer<typeof updateSupportTicketSchema>;

export async function list(query: SupportList) {
  const result = await supportRepository.listAdminTickets(query.status, query.page, query.limit);
  return {
    tickets: result.tickets,
    pagination: {
      page: query.page,
      limit: query.limit,
      total: result.total,
      pages: Math.ceil(result.total / query.limit),
    },
  };
}

export async function get(id: number) {
  const ticket = await supportRepository.getAdminTicket(id);
  if (!ticket) throw new AppError("Support ticket tidak ditemukan.", 404, "SUPPORT_TICKET_NOT_FOUND");
  return ticket;
}

export async function update(
  id: number,
  actorId: number,
  ipAddress: string | null,
  patch: SupportTicketPatch,
) {
  if (!(await supportRepository.updateAdminTicket(id, actorId, patch))) {
    throw new AppError("Support ticket tidak ditemukan.", 404, "SUPPORT_TICKET_NOT_FOUND");
  }
  await recordAudit({
    actorId,
    action: "support.ticket.updated",
    entityType: "support_ticket",
    entityId: id,
    details: patch,
    ipAddress,
  });
  return { success: true };
}
