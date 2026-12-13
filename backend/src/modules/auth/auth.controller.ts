import type { RequestHandler, Response } from "express";
import { AppError } from "../../core/http/errors.js";
import * as authService from "./auth.service.js";
import { credentialsSchema, loginSchema, passwordChangeSchema, profileSchema } from "./auth.validation.js";

const cookieBase = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
};
const refreshMaxAge = 30 * 24 * 60 * 60 * 1000;

function setSessionCookies(res: Response, accessToken: string, refreshToken: string) {
  res.cookie("session", accessToken, { ...cookieBase, maxAge: 15 * 60 * 1000, path: "/" });
  res.cookie("refresh_token", refreshToken, {
    ...cookieBase,
    sameSite: "strict",
    maxAge: refreshMaxAge,
    path: "/api/auth",
  });
}

function clearSessionCookies(res: Response) {
  res.clearCookie("session", { ...cookieBase, path: "/" });
  res.clearCookie("refresh_token", { ...cookieBase, sameSite: "strict", path: "/api/auth" });
}

export const register: RequestHandler = async (req, res) => {
  const parsed = credentialsSchema.safeParse(req.body);
  if (!parsed.success || !parsed.data.name) {
    throw new AppError("Nama, email, dan password minimal 8 karakter wajib diisi.", 400, "VALIDATION_ERROR");
  }
  const result = await authService.register({
    name: parsed.data.name,
    email: parsed.data.email,
    password: parsed.data.password,
  });
  setSessionCookies(res, result.accessToken, result.refreshToken);
  res.status(201).json({ user: result.user });
};

export const login: RequestHandler = async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError("Format email atau password tidak valid.", 400, "VALIDATION_ERROR");
  const result = await authService.login(parsed.data);
  setSessionCookies(res, result.accessToken, result.refreshToken);
  res.json({ user: result.user });
};

export const me: RequestHandler = (req, res) => {
  res.json({ user: req.user });
};

export const updateProfile: RequestHandler = async (req, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError("Nama atau email tidak valid.", 400, "VALIDATION_ERROR");
  const updated = await authService.updateProfile(req.user!.id, parsed.data);
  res.json({ user: { ...req.user!, ...updated } });
};

export const changePassword: RequestHandler = async (req, res) => {
  const parsed = passwordChangeSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError("Password baru minimal 8 karakter.", 400, "VALIDATION_ERROR");
  res.json(
    await authService.changePassword(req.user!.id, String(req.cookies?.refresh_token ?? ""), parsed.data),
  );
};

export const forgotPassword: RequestHandler = (_req, _res) => {
  throw new AppError(
    "Pemulihan password melalui email belum diaktifkan. Silakan hubungi pengelola.",
    503,
    "EMAIL_RECOVERY_DISABLED",
  );
};

export const resetPassword: RequestHandler = (_req, _res) => {
  throw new AppError(
    "Reset password belum tersedia karena layanan email belum diaktifkan.",
    503,
    "EMAIL_RECOVERY_DISABLED",
  );
};

export const refresh: RequestHandler = async (req, res) => {
  const presentedToken = req.cookies?.refresh_token as string | undefined;
  if (!presentedToken) {
    throw new AppError("Sesi telah berakhir. Silakan masuk kembali.", 401, "SESSION_EXPIRED");
  }
  const result = await authService.refresh(presentedToken);
  if (result.state === "missing") {
    res.clearCookie("refresh_token", { ...cookieBase, sameSite: "strict", path: "/api/auth" });
    throw new AppError("Sesi telah berakhir. Silakan masuk kembali.", 401, "SESSION_EXPIRED");
  }
  if (result.state !== "active") {
    clearSessionCookies(res);
    throw new AppError("Sesi tidak berlaku lagi. Silakan masuk kembali.", 401, "SESSION_INVALID");
  }
  setSessionCookies(res, result.accessToken, result.refreshToken);
  res.json({ user: result.user });
};

export const logout: RequestHandler = async (req, res) => {
  await authService.logout(req.cookies?.refresh_token as string | undefined);
  clearSessionCookies(res);
  res.json({ success: true });
};
