import { Router } from "express";
import { requirePermissions } from "../../auth.js";
import * as ticketingController from "./ticketing.controller.js";

export const ticketingRouter = Router();

ticketingRouter.get("/tickets", requirePermissions("tickets:read"), ticketingController.list);
ticketingRouter.post(
  "/tickets/:id/replace",
  requirePermissions("tickets:replace"),
  ticketingController.replace,
);
