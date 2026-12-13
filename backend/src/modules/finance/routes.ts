import { Router } from "express";
import { requirePermissions } from "../../auth.js";
import * as financeController from "./finance.controller.js";

export const financeRouter = Router();

financeRouter.post(
  "/transactions/:id/reconcile",
  requirePermissions("finance:reconcile"),
  financeController.reconcile,
);
financeRouter.get("/refunds", requirePermissions("refunds:manage"), financeController.listRefunds);
financeRouter.post("/refunds", requirePermissions("refunds:request"), financeController.requestRefund);
financeRouter.patch("/refunds/:id", requirePermissions("refunds:manage"), financeController.updateRefund);
