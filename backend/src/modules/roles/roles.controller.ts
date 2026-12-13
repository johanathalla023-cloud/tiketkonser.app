import type { RequestHandler } from "express";
import { AppError } from "../../core/http/errors.js";
import * as roleService from "./roles.service.js";
import { permissionUpdateSchema, roleCodeSchema } from "./roles.validation.js";

export const list: RequestHandler = async (_req, res) => {
  res.json(await roleService.listRoles());
};

export const updatePermissions: RequestHandler = async (req, res) => {
  const roleCode = roleCodeSchema.safeParse(req.params.code);
  const parsed = permissionUpdateSchema.safeParse(req.body);
  if (!roleCode.success) throw new AppError("Role tidak ditemukan.", 404, "ROLE_NOT_FOUND");
  if (!parsed.success) throw new AppError("Daftar permission tidak valid.", 400, "VALIDATION_ERROR");
  res.json(
    await roleService.setRolePermissions(
      { id: req.user!.id, ipAddress: req.ip ?? null },
      roleCode.data,
      parsed.data.permissions,
    ),
  );
};
