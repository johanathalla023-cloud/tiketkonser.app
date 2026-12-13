import bcrypt from "bcryptjs";
import { AppError } from "../../core/http/errors.js";
import { recordAudit } from "../audit-logs/audit.service.js";
import * as userRepository from "./users.repository.js";
import type { z } from "zod";
import type { createUserSchema, updateUserSchema } from "./users.validation.js";

type CreateUser = z.infer<typeof createUserSchema>;
type UpdateUser = z.infer<typeof updateUserSchema>;

export async function listUsers() {
  return { users: await userRepository.listUsers() };
}

export async function listCustomers() {
  return { customers: await userRepository.listCustomers() };
}

export async function listOrganizations() {
  return { organizations: await userRepository.listOrganizations() };
}

export async function addOrganization(actorId: number, name: string, ipAddress: string | null) {
  const organization = await userRepository.createOrganization(name);
  await recordAudit({
    actorId,
    action: "organization.created",
    entityType: "organization",
    entityId: organization.id,
    details: {},
    ipAddress,
  });
  return organization;
}

export async function addUser(actorId: number, ipAddress: string | null, input: CreateUser) {
  const passwordHash = await bcrypt.hash(input.password, 12);
  const id = await userRepository.insertUser(input, passwordHash);
  await recordAudit({
    actorId,
    action: "user.created",
    entityType: "user",
    entityId: id,
    details: { role: input.role, organization_id: input.organization_id ?? null },
    ipAddress,
  });
  return { id };
}

export async function editUser(
  actor: { id: number; ipAddress: string | null },
  targetId: number,
  patch: UpdateUser,
) {
  if (targetId === actor.id && (patch.is_active === false || patch.role !== undefined)) {
    throw new AppError(
      "Anda tidak dapat menonaktifkan atau mengganti role akun sendiri.",
      400,
      "SELF_UPDATE_FORBIDDEN",
    );
  }
  const result = await userRepository.updateUser(targetId, patch);
  if ("notFound" in result) throw new AppError("Akun tidak ditemukan.", 404, "USER_NOT_FOUND");
  if ("lastActiveSuperAdmin" in result) {
    throw new AppError(
      "Setidaknya satu akun Super Admin aktif harus dipertahankan.",
      409,
      "LAST_SUPER_ADMIN",
    );
  }
  await recordAudit({
    actorId: actor.id,
    action: "user.updated",
    entityType: "user",
    entityId: targetId,
    details: result.changes as Record<string, unknown>,
    ipAddress: actor.ipAddress,
  });
  return { success: true };
}
