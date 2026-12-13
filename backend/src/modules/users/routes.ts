import { Router } from "express";
import { requirePermissions, requireRoles } from "../../auth.js";
import * as userController from "./users.controller.js";

export const userRouter = Router();

userRouter.get(
  "/organizations",
  requireRoles("super_admin"),
  requirePermissions("organizations:manage"),
  userController.listOrganizations,
);
userRouter.post(
  "/organizations",
  requireRoles("super_admin"),
  requirePermissions("organizations:manage"),
  userController.createOrganization,
);
userRouter.get("/customers", requirePermissions("users:read"), userController.listCustomers);
userRouter.get(
  "/users",
  requireRoles("super_admin"),
  requirePermissions("users:manage"),
  userController.list,
);
userRouter.post(
  "/users",
  requireRoles("super_admin"),
  requirePermissions("users:manage"),
  userController.create,
);
userRouter.patch(
  "/users/:id",
  requireRoles("super_admin"),
  requirePermissions("users:manage"),
  userController.update,
);
