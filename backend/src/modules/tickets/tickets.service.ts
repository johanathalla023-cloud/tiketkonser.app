import type { AuthUser } from "../../auth.js";
import * as ticketsRepository from "./tickets.repository.js";

export async function listMine(userId: number) {
  return { tickets: await ticketsRepository.listMine(userId) };
}

export async function listScanHistory(user: AuthUser, eventId?: number) {
  return { scans: await ticketsRepository.listScanHistory(user, eventId) };
}
