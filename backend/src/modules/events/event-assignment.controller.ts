import type { RequestHandler } from "express";
import { AppError } from "../../core/http/errors.js";
import * as assignmentService from "./event-assignment.service.js";
import { eventAssignmentsSchema, eventIdSchema } from "./event-assignment.validation.js";

export const list: RequestHandler = async (req, res) => {
  const id = eventIdSchema.safeParse(req.params.id);
  if (!id.success) throw new AppError("ID konser tidak valid.", 400, "VALIDATION_ERROR");
  res.json(await assignmentService.list(id.data));
};

export const replace: RequestHandler = async (req, res) => {
  const id = eventIdSchema.safeParse(req.params.id);
  const parsed = eventAssignmentsSchema.safeParse(req.body);
  if (!id.success) throw new AppError("ID konser tidak valid.", 400, "VALIDATION_ERROR");
  if (!parsed.success) throw new AppError("Data penugasan tidak valid.", 400, "VALIDATION_ERROR");
  res.json(await assignmentService.replace(req.user!.id, req.ip ?? null, id.data, parsed.data.assignments));
};
