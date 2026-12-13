import { Router } from "express";
import { requirePermissions } from "../../auth.js";
import * as roleController from "./roles.controller.js";

export const roleRouter = Router();

roleRouter.get("/roles", requirePermissions("roles:manage"), roleController.list);
roleRouter.put(
  "/roles/:code/permissions",
  requirePermissions("roles:manage"),
  roleController.updatePermissions,
);
