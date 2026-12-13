import type { RequestHandler } from "express";
import { AppError } from "../../core/http/errors.js";
import * as ticketingService from "./ticketing.service.js";
import { replaceTicketSchema, ticketIdSchema, ticketListQuerySchema } from "./ticketing.validation.js";

export const list: RequestHandler = async (req, res) => {
  const parsed = ticketListQuerySchema.safeParse(req.query);
  if (!parsed.success) throw new AppError("Filter tiket tidak valid.", 400, "VALIDATION_ERROR");
  res.json(await ticketingService.list(req.user!, parsed.data));
};

export const replace: RequestHandler = async (req, res) => {
  const id = ticketIdSchema.safeParse(req.params.id);
  const parsed = replaceTicketSchema.safeParse(req.body);
  if (!id.success) throw new AppError("ID tiket tidak valid.", 400, "VALIDATION_ERROR");
  if (!parsed.success)
    throw new AppError("Alasan penggantian tiket minimal 5 karakter.", 400, "VALIDATION_ERROR");
  res
    .status(201)
    .json(
      await ticketingService.replace(
        { id: req.user!.id, role: req.user!.role, ipAddress: req.ip ?? null },
        id.data,
        parsed.data.reason,
      ),
    );
};
