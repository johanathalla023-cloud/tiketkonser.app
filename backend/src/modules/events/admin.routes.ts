import { Router } from "express";
import { requirePermissions, requireRoles } from "../../auth.js";
import * as assignmentController from "./event-assignment.controller.js";

export const eventsAdminRouter = Router();

eventsAdminRouter.get(
  "/events/:id/assignments",
  requireRoles("super_admin"),
  requirePermissions("events:assign"),
  assignmentController.list,
);
eventsAdminRouter.put(
  "/events/:id/assignments",
  requireRoles("super_admin"),
  requirePermissions("events:assign"),
  assignmentController.replace,
);
