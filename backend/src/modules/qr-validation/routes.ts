import { Router } from "express";
import { requireAuth, requirePermissions } from "../../auth.js";
import * as qrValidationController from "./qr-validation.controller.js";

export const qrValidationRouter = Router();

qrValidationRouter.post(
  "/check-in",
  requireAuth,
  requirePermissions("tickets:check-in"),
  qrValidationController.checkIn,
);
