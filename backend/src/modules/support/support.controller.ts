import type { RequestHandler } from "express";
import { AppError } from "../../core/http/errors.js";
import * as supportService from "./support.service.js";
import {
  createSupportTicketSchema,
  supportMessageSchema,
  supportTicketIdSchema,
} from "./support.validation.js";

export const listMine: RequestHandler = async (req, res) => {
  res.json(await supportService.listUserTickets(req.user!.id));
};

export const createMine: RequestHandler = async (req, res) => {
  const parsed = createSupportTicketSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError("Judul dan pesan bantuan tidak valid.", 400, "VALIDATION_ERROR");
  }
  const ticket = await supportService.createUserTicket(req.user!, parsed.data);
  res.status(201).json(ticket);
};

export const getMine: RequestHandler = async (req, res) => {
  const id = supportTicketIdSchema.safeParse(req.params.id);
  if (!id.success) throw new AppError("ID support ticket tidak valid.", 400, "VALIDATION_ERROR");
  res.json(await supportService.getUserConversation(id.data, req.user!.id));
};

export const sendMessage: RequestHandler = async (req, res) => {
  const id = supportTicketIdSchema.safeParse(req.params.id);
  const parsed = supportMessageSchema.safeParse(req.body);
  if (!id.success || !parsed.success) {
    throw new AppError("Pesan atau ID support ticket tidak valid.", 400, "VALIDATION_ERROR");
  }
  res.status(201).json(await supportService.sendUserMessage(id.data, req.user!.id, parsed.data.message));
};
