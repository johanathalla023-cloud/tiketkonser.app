import { Router } from "express";
import { requireAnyPermissions, requirePermissions } from "../../auth.js";
import * as reportController from "./reports.controller.js";

export const reportRouter = Router();

reportRouter.get("/overview", reportController.overview);
reportRouter.get(
  "/transactions/export.csv",
  requirePermissions("finance:read"),
  reportController.exportTransactions,
);
reportRouter.get("/transactions", requirePermissions("finance:read"), reportController.transactions);
reportRouter.get("/orders", requirePermissions("orders:read"), reportController.searchOrders);
reportRouter.get(
  "/transactions/:id",
  requireAnyPermissions("finance:read", "orders:read"),
  reportController.transactionDetails,
);
