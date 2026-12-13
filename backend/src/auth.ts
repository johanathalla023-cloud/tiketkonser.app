import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { pool } from "./db.js";

export type Role =
  | "customer"
  | "super_admin"
  | "event_admin"
  | "finance"
  | "ticketing_staff"
  | "marketing_manager"
  | "customer_service"
  | "gate_staff";
export type Permission =
  | "dashboard:read"
  | "events:read"
  | "events:manage"
  | "events:assign"
  | "events:publish"
  | "sales:read"
  | "finance:read"
  | "finance:reconcile"
  | "refunds:manage"
  | "refunds:request"
  | "orders:read"
  | "tickets:read"
  | "tickets:check-in"
  | "tickets:replace"
  | "promos:stats"
  | "content:manage"
  | "support:manage"
  | "users:read"
  | "organizations:manage"
  | "users:manage"
  | "roles:manage"
  | "audit:read"
  | "payment:manage"
  | "promos:manage";
export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: Role;
  organization_id: number | null;
  permissions?: Permission[];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const secret = () => {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) throw new Error("JWT_SECRET must be at least 32 characters.");
  return value;
};

export function signToken(user: AuthUser): string {
  return jwt.sign({ sub: user.id }, secret(), { expiresIn: "15m" });
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.session ?? req.headers.authorization?.replace(/^Bearer /, "");
  if (!token) return res.status(401).json({ error: "Silakan masuk untuk melanjutkan." });

  let userId: number;
  try {
    const payload = jwt.verify(token, secret()) as { sub?: number };
    if (!Number.isSafeInteger(payload.sub) || !payload.sub) {
      return res.status(401).json({ error: "Sesi tidak valid atau telah kedaluwarsa." });
    }
    userId = payload.sub;
  } catch {
    return res.status(401).json({ error: "Sesi tidak valid atau telah kedaluwarsa." });
  }

  try {
    const [rows] = await pool.execute(
      `SELECT u.id, u.email, u.name, u.role, u.organization_id, u.is_active,
              (SELECT GROUP_CONCAT(rp.permission_code SEPARATOR ',')
               FROM role_permissions rp WHERE rp.role_code = u.role) AS permission_codes
       FROM users u WHERE u.id = ? LIMIT 1`,
      [userId],
    );
    const row = (rows as Array<AuthUser & { is_active: number; permission_codes: string | null }>)[0];
    if (!row) return res.status(401).json({ error: "Akun sudah tidak tersedia." });
    if (!row.is_active) return res.status(401).json({ error: "Akun tidak aktif atau tidak tersedia." });
    const user: AuthUser = {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      organization_id: row.organization_id,
      permissions: row.permission_codes ? (row.permission_codes.split(",") as Permission[]) : [],
    };
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

export function requirePermissions(...permissions: Permission[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !permissions.every((permission) => req.user!.permissions?.includes(permission))) {
      return res.status(403).json({ error: "Anda tidak memiliki izin untuk tindakan ini." });
    }
    next();
  };
}

export function requireAnyPermissions(...permissions: Permission[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !permissions.some((permission) => req.user!.permissions?.includes(permission))) {
      return res.status(403).json({ error: "Anda tidak memiliki izin untuk tindakan ini." });
    }
    next();
  };
}

export function requireRoles(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Role akun tidak diizinkan untuk tindakan ini." });
    }
    next();
  };
}
