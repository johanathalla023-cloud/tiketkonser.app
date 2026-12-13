import { Router } from "express";
import { requirePermissions } from "../../auth.js";
import * as supportAdminController from "./support-admin.controller.js";

export const supportAdminRouter = Router();

supportAdminRouter.get("/support", requirePermissions("support:manage"), supportAdminController.list);
supportAdminRouter.get("/support/:id", requirePermissions("support:manage"), supportAdminController.get);
supportAdminRouter.patch("/support/:id", requirePermissions("support:manage"), supportAdminController.update);
