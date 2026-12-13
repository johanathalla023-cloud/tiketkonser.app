import { AppError } from "../../core/http/errors.js";
import * as supportRepository from "./support.repository.js";

export async function listUserTickets(userId: number) {
  return { tickets: await supportRepository.listTicketsByUser(userId) };
}

export async function createUserTicket(
  user: { id: number; role: string },
  input: { order_id?: number | null; subject: string; message: string },
) {
  if (user.role !== "customer") {
    throw new AppError("Support ticket hanya dapat dibuat dari akun pengunjung.", 403, "FORBIDDEN");
  }
  const result = await supportRepository.createTicketForUser({
    userId: user.id,
    orderId: input.order_id ?? null,
    subject: input.subject,
    message: input.message,
  });
  if ("orderMissing" in result) {
    throw new AppError("Pesanan tidak ditemukan pada akun Anda.", 404, "ORDER_NOT_FOUND");
  }
  return { id: result.id };
}

export async function getUserConversation(ticketId: number, userId: number) {
  const conversation = await supportRepository.findTicketConversation(ticketId, userId);
  if (!conversation) {
    throw new AppError("Support ticket tidak ditemukan.", 404, "SUPPORT_TICKET_NOT_FOUND");
  }
  return conversation;
}

export async function sendUserMessage(ticketId: number, userId: number, message: string) {
  const result = await supportRepository.appendCustomerMessage(ticketId, userId, message);
  if ("missing" in result) {
    throw new AppError("Support ticket tidak ditemukan.", 404, "SUPPORT_TICKET_NOT_FOUND");
  }
  if ("closed" in result) {
    throw new AppError(
      "Percakapan sudah ditutup. Buat ticket baru bila perlu.",
      409,
      "SUPPORT_TICKET_CLOSED",
    );
  }
  return result;
}
