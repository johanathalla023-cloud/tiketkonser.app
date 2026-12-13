import { AppError } from "../../core/http/errors.js";
import { recordAudit } from "../audit-logs/audit.service.js";
import * as roleRepository from "./roles.repository.js";
import { roleCodes } from "./roles.validation.js";

const superOnlyPermissions = new Set([
  "events:assign",
  "events:publish",
  "users:manage",
  "roles:manage",
  "organizations:manage",
  "audit:read",
  "payment:manage",
]);

export async function listRoles() {
  const { rows, permissions } = await roleRepository.listRolePermissions();
  const roles = (
    rows as Array<{ code: string; permission_codes: string | null; [key: string]: unknown }>
  ).map((role) => ({
    ...role,
    permissions: role.permission_codes ? role.permission_codes.split(",") : [],
  }));
  return { roles, permissions };
}

export async function setRolePermissions(
  actor: { id: number; ipAddress: string | null },
  roleCode: string,
  permissions: string[],
) {
  if (!roleCodes.includes(roleCode as (typeof roleCodes)[number])) {
    throw new AppError("Role tidak ditemukan.", 404, "ROLE_NOT_FOUND");
  }
  if (roleCode === "super_admin") {
    throw new AppError("Permission Super Admin tidak dapat dibatasi.", 400, "IMMUTABLE_ROLE");
  }
  if (new Set(permissions).size !== permissions.length) {
    throw new AppError("Permission tidak boleh duplikat.", 400, "DUPLICATE_PERMISSION");
  }
  if (permissions.some((permission) => superOnlyPermissions.has(permission))) {
    throw new AppError(
      "Permission khusus Super Admin tidak dapat diberikan ke role lain.",
      400,
      "SUPER_ADMIN_PERMISSION",
    );
  }
  const known = await roleRepository.listPermissionCodes(permissions);
  if (known.length !== permissions.length) {
    throw new AppError("Terdapat permission yang tidak dikenal.", 400, "UNKNOWN_PERMISSION");
  }
  await roleRepository.replaceRolePermissions(roleCode, permissions);
  await recordAudit({
    actorId: actor.id,
    action: "role.permissions.updated",
    entityType: "role",
    entityId: roleCode,
    details: { permissions },
    ipAddress: actor.ipAddress,
  });
  return { success: true };
}
