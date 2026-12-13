import { AppError } from "../../core/http/errors.js";
import { recordAudit } from "../audit-logs/audit.service.js";
import * as ticketingRepository from "./ticketing.repository.js";

export async function list(
  user: { id: number; role: string },
  query: { search: string; page: number; limit: number },
) {
  if (user.role === "customer_service" && query.search.length < 3) {
    throw new AppError(
      "Customer Service harus mencari dengan ID tiket, ID pesanan, atau email.",
      400,
      "SEARCH_REQUIRED",
    );
  }
  const result = await ticketingRepository.listTickets({ ...query, userId: user.id, role: user.role });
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

export async function replace(
  actor: { id: number; role: string; ipAddress: string | null },
  ticketId: number,
  reason: string,
) {
  const replacement = await ticketingRepository.withTransaction(async (connection) => {
    const ticket = await ticketingRepository.lockTicketForReplacement(connection, ticketId);
    if (!ticket) throw new AppError("Tiket tidak ditemukan.", 404, "TICKET_NOT_FOUND");
    if (
      actor.role !== "super_admin" &&
      !(await ticketingRepository.isTicketingStaffAssigned(connection, ticket.event_id, actor.id))
    ) {
      throw new AppError("Anda tidak ditugaskan menangani tiket event ini.", 403, "EVENT_NOT_ASSIGNED");
    }
    if (
      ticket.status !== "valid" ||
      ticket.order_status !== "paid" ||
      new Date(ticket.starts_at).getTime() <= Date.now()
    ) {
      throw new AppError("Tiket tidak memenuhi kebijakan penggantian.", 409, "TICKET_NOT_REPLACEABLE");
    }
    const replacementId = await ticketingRepository.createReplacementTicket(connection, ticket);
    if (!replacementId)
      throw new AppError("Tiket sedang diproses oleh petugas lain.", 409, "TICKET_CONFLICT");
    return { ticketId: ticket.id, replacementId };
  });

  await recordAudit({
    actorId: actor.id,
    action: "ticket.replaced",
    entityType: "ticket",
    entityId: replacement.ticketId,
    details: { replacement_id: replacement.replacementId, reason },
    ipAddress: actor.ipAddress,
  });
  return { success: true, replacement_id: replacement.replacementId };
}
