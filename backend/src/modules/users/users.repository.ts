import { pool } from "../../db.js";
import type { z } from "zod";
import type { createUserSchema, updateUserSchema } from "./users.validation.js";

type CreateUser = z.infer<typeof createUserSchema>;
type UpdateUser = z.infer<typeof updateUserSchema>;

export async function listUsers() {
  const [users] = await pool.execute(
    `SELECT id, name, email, role, organization_id, is_active, created_at
     FROM users ORDER BY created_at DESC LIMIT 200`,
  );
  return users;
}

export async function listCustomers() {
  const [customers] = await pool.execute(
    `SELECT id, name, email, is_active, created_at FROM users
     WHERE role = 'customer' ORDER BY created_at DESC LIMIT 200`,
  );
  return customers;
}

export async function listOrganizations() {
  const [organizations] = await pool.execute("SELECT id, name, created_at FROM organizations ORDER BY name");
  return organizations;
}

export async function createOrganization(name: string) {
  const [result] = await pool.execute("INSERT INTO organizations (name) VALUES (?)", [name]);
  return { id: (result as { insertId: number }).insertId, name };
}

export async function insertUser(input: CreateUser, passwordHash: string) {
  const [result] = await pool.execute(
    "INSERT INTO users (name, email, password_hash, role, organization_id) VALUES (?, ?, ?, ?, ?)",
    [input.name, input.email, passwordHash, input.role, input.organization_id ?? null],
  );
  return Number((result as { insertId: number }).insertId);
}

export async function updateUser(id: number, patch: UpdateUser) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute("SELECT role, is_active FROM users WHERE id = ? FOR UPDATE", [
      id,
    ]);
    const target = (rows as Array<{ role: string; is_active: number }>)[0];
    if (!target) {
      await connection.rollback();
      return { notFound: true as const };
    }

    const losesActiveSuperAdmin =
      target.role === "super_admin" &&
      target.is_active === 1 &&
      ((patch.role !== undefined && patch.role !== "super_admin") || patch.is_active === false);
    if (losesActiveSuperAdmin) {
      const [adminRows] = await connection.execute(
        "SELECT id FROM users WHERE role = 'super_admin' AND is_active = 1 FOR UPDATE",
      );
      if ((adminRows as unknown[]).length <= 1) {
        await connection.rollback();
        return { lastActiveSuperAdmin: true as const };
      }
    }

    const changes = {
      ...patch,
      ...(patch.role === "customer" ? { organization_id: null } : {}),
    };
    const fields = Object.entries(changes).filter(([, value]) => value !== undefined);
    await connection.execute(
      `UPDATE users SET ${fields.map(([key]) => `${key} = ?`).join(", ")} WHERE id = ?`,
      [...fields.map(([, value]) => value), id],
    );
    if (patch.is_active === false) {
      await connection.execute(
        "UPDATE refresh_sessions SET revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP()) WHERE user_id = ?",
        [id],
      );
    }
    await connection.commit();
    return { changes };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
