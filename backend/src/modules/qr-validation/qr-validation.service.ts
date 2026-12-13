import { AppError } from "../../core/http/errors.js";
import * as qrRepository from "./qr-validation.repository.js";

export async function checkIn(
  user: { id: number; role: string },
  input: { code: string; event_id?: number },
) {
  return qrRepository.inTransaction(async (connection) => {
    const ticket = await qrRepository.findTicketForUpdate(connection, input.code);
    if (!ticket) throw new AppError("Tiket tidak ditemukan.", 404, "TICKET_NOT_FOUND");
    if (ticket.event_status !== "published") {
      throw new AppError("Acara ini tidak sedang menerima check-in.", 409, "EVENT_NOT_CHECK_IN_READY");
    }
    if (
      user.role !== "super_admin" &&
      !(await qrRepository.hasEventAssignment(connection, ticket.event_id, user.id, user.role))
    ) {
      throw new AppError("Anda tidak ditugaskan ke event ini.", 403, "EVENT_NOT_ASSIGNED");
    }
    if (ticket.status !== "valid") {
      throw new AppError("Tiket sudah digunakan atau tidak berlaku.", 409, "TICKET_NOT_VALID");
    }
    if (
      Date.now() < new Date(ticket.starts_at).getTime() - 6 * 60 * 60 * 1000 ||
      Date.now() > new Date(ticket.ends_at).getTime()
    ) {
      throw new AppError("Tiket hanya dapat divalidasi pada hari acara.", 409, "CHECK_IN_WINDOW_CLOSED");
    }
    if (user.role === "gate_staff" && input.event_id !== ticket.event_id) {
      throw new AppError("Tiket tidak termasuk event yang sedang dipilih.", 403, "WRONG_SELECTED_EVENT");
    }
    if (!(await qrRepository.markTicketCheckedIn(connection, ticket.id, user.id))) {
      throw new AppError("Tiket sudah digunakan.", 409, "TICKET_ALREADY_USED");
    }
    return { success: true, event: ticket.title, checked_in_at: new Date().toISOString() };
  });
}
