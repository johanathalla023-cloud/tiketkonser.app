import { Router } from "express";
import { requirePermissions, requireRoles } from "../../auth.js";
import * as paymentSettingsController from "./payment-settings.controller.js";

export const paymentAdminRouter = Router();

paymentAdminRouter.get(
  "/payment-config",
  requireRoles("super_admin"),
  requirePermissions("payment:manage"),
  paymentSettingsController.getConfig,
);
paymentAdminRouter.patch(
  "/payment-config",
  requireRoles("super_admin"),
  requirePermissions("payment:manage"),
  paymentSettingsController.updateConfig,
);
