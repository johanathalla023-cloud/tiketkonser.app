import { Router } from "express";
import { requirePermissions, requireRoles } from "../../auth.js";
import * as auditController from "./audit.controller.js";

export const auditRouter = Router();

auditRouter.get(
  "/audit-logs",
  requireRoles("super_admin"),
  requirePermissions("audit:read"),
  auditController.list,
);
