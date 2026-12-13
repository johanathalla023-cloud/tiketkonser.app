import { pool } from "../../db.js";

export async function listRolePermissions() {
  const [rows] = await pool.execute(
    `SELECT r.code, r.name, r.description, GROUP_CONCAT(rp.permission_code ORDER BY rp.permission_code) AS permission_codes
     FROM roles r LEFT JOIN role_permissions rp ON rp.role_code = r.code
     GROUP BY r.code ORDER BY r.code`,
  );
  const [permissions] = await pool.execute("SELECT code, description FROM permissions ORDER BY code");
  return { rows, permissions };
}

export async function listPermissionCodes(codes: string[]) {
  const [rows] = await pool.execute(
    `SELECT code FROM permissions WHERE code IN (${codes.map(() => "?").join(",") || "NULL"})`,
    codes,
  );
  return rows as Array<{ code: string }>;
}

export async function replaceRolePermissions(roleCode: string, permissions: string[]) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute("DELETE FROM role_permissions WHERE role_code = ?", [roleCode]);
    for (const permission of permissions) {
      await connection.execute("INSERT INTO role_permissions (role_code, permission_code) VALUES (?, ?)", [
        roleCode,
        permission,
      ]);
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
