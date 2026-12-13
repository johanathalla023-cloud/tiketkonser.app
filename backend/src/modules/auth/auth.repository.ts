import { pool } from "../../db.js";
import type { AuthUser } from "../../auth.js";

export async function findUserByEmail(email: string) {
  const [rows] = await pool.execute(
    "SELECT id, name, email, password_hash, role, organization_id, is_active FROM users WHERE email = ? LIMIT 1",
    [email],
  );
  return (rows as Array<AuthUser & { password_hash: string; is_active: number }>)[0] ?? null;
}

export async function insertCustomer(input: { name: string; email: string; passwordHash: string }) {
  const [result] = await pool.execute(
    "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'customer')",
    [input.name, input.email, input.passwordHash],
  );
  return Number((result as { insertId: number }).insertId);
}

export async function insertRefreshSession(userId: number, tokenHash: string) {
  await pool.execute(
    "INSERT INTO refresh_sessions (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 DAY))",
    [userId, tokenHash],
  );
}

export async function updateProfile(userId: number, input: { name: string; email: string }) {
  await pool.execute("UPDATE users SET name = ?, email = ? WHERE id = ?", [input.name, input.email, userId]);
}

export async function getPasswordHash(userId: number) {
  const [rows] = await pool.execute("SELECT password_hash FROM users WHERE id = ?", [userId]);
  return (rows as Array<{ password_hash: string }>)[0]?.password_hash ?? null;
}

export async function updatePassword(userId: number, passwordHash: string, currentRefreshHash: string) {
  await pool.execute("UPDATE users SET password_hash = ? WHERE id = ?", [passwordHash, userId]);
  await pool.execute(
    `UPDATE refresh_sessions
     SET revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP())
     WHERE user_id = ? AND token_hash <> ?`,
    [userId, currentRefreshHash],
  );
}

export type RotatedSession =
  { state: "missing" | "revoked" | "expired" } | { state: "active"; user: AuthUser };

export async function rotateRefreshSession(
  tokenHash: string,
  replacementHash: string,
): Promise<RotatedSession> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      `SELECT s.user_id, s.revoked_at, s.expires_at > UTC_TIMESTAMP() AS active,
              u.id, u.email, u.name, u.role, u.organization_id, u.is_active,
              (SELECT GROUP_CONCAT(rp.permission_code SEPARATOR ',')
               FROM role_permissions rp WHERE rp.role_code = u.role) AS permission_codes
       FROM refresh_sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? FOR UPDATE`,
      [tokenHash],
    );
    const session = (
      rows as Array<{
        user_id: number;
        revoked_at: Date | null;
        active: number;
        id: number;
        email: string;
        name: string;
        role: AuthUser["role"];
        organization_id: number | null;
        is_active: number;
        permission_codes: string | null;
      }>
    )[0];
    if (!session) {
      await connection.rollback();
      return { state: "missing" };
    }

    if (session.revoked_at || !session.is_active) {
      if (!session.is_active) {
        await connection.execute(
          "UPDATE refresh_sessions SET revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP()) WHERE user_id = ?",
          [session.user_id],
        );
      }
      await connection.commit();
      return { state: "revoked" };
    }
    if (!session.active) {
      await connection.execute(
        "UPDATE refresh_sessions SET revoked_at = UTC_TIMESTAMP() WHERE token_hash = ?",
        [tokenHash],
      );
      await connection.commit();
      return { state: "expired" };
    }

    await connection.execute(
      "UPDATE refresh_sessions SET revoked_at = UTC_TIMESTAMP() WHERE token_hash = ?",
      [tokenHash],
    );
    await connection.execute(
      "INSERT INTO refresh_sessions (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 DAY))",
      [session.id, replacementHash],
    );
    await connection.commit();
    return {
      state: "active",
      user: {
        id: session.id,
        email: session.email,
        name: session.name,
        role: session.role,
        organization_id: session.organization_id,
        permissions: session.permission_codes
          ? (session.permission_codes.split(",") as AuthUser["permissions"])
          : [],
      },
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function revokeRefreshSession(tokenHash: string) {
  await pool.execute(
    "UPDATE refresh_sessions SET revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP()) WHERE token_hash = ?",
    [tokenHash],
  );
}
