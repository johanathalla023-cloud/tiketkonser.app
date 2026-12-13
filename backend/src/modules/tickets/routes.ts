import { Router } from "express";
import { requireAuth, requirePermissions } from "../../auth.js";
import * as ticketsController from "./tickets.controller.js";

export const ticketRouter = Router();

ticketRouter.get("/mine", requireAuth, ticketsController.listMine);
ticketRouter.get(
  "/scan-history",
  requireAuth,
  requirePermissions("tickets:read"),
  ticketsController.listScanHistory,
);
