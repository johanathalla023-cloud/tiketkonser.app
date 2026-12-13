import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { AppError } from "../../core/http/errors.js";
import { signToken, type AuthUser } from "../../auth.js";
import * as authRepository from "./auth.repository.js";

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const newRefreshToken = () => randomBytes(48).toString("base64url");

function isDuplicateEmail(error: unknown) {
  return error instanceof Error && "code" in error && error.code === "ER_DUP_ENTRY";
}

export async function register(input: { name: string; email: string; password: string }) {
  const existing = await authRepository.findUserByEmail(input.email);
  if (existing) throw new AppError("Email sudah terdaftar.", 409, "EMAIL_ALREADY_REGISTERED");
  const passwordHash = await bcrypt.hash(input.password, 12);
  let id: number;
  try {
    id = await authRepository.insertCustomer({
      name: input.name,
      email: input.email,
      passwordHash,
    });
  } catch (error) {
    if (isDuplicateEmail(error)) {
      throw new AppError("Email sudah terdaftar.", 409, "EMAIL_ALREADY_REGISTERED");
    }
    throw error;
  }
  const user: AuthUser = {
    id,
    name: input.name,
    email: input.email,
    role: "customer",
    organization_id: null,
  };
  const refreshToken = newRefreshToken();
  await authRepository.insertRefreshSession(user.id, hashToken(refreshToken));
  return { user, accessToken: signToken(user), refreshToken };
}

export async function login(input: { email: string; password: string }) {
  const row = await authRepository.findUserByEmail(input.email);
  if (!row || !(await bcrypt.compare(input.password, row.password_hash))) {
    throw new AppError("Email atau password salah.", 401, "INVALID_CREDENTIALS");
  }
  if (!row.is_active) {
    throw new AppError("Akun dinonaktifkan. Hubungi Super Admin.", 403, "ACCOUNT_DISABLED");
  }
  const user: AuthUser = {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    organization_id: row.organization_id,
  };
  const refreshToken = newRefreshToken();
  await authRepository.insertRefreshSession(user.id, hashToken(refreshToken));
  return { user, accessToken: signToken(user), refreshToken };
}

export async function updateProfile(userId: number, input: { name: string; email: string }) {
  try {
    await authRepository.updateProfile(userId, input);
  } catch (error) {
    if (isDuplicateEmail(error)) {
      throw new AppError("Email sudah digunakan akun lain.", 409, "EMAIL_ALREADY_REGISTERED");
    }
    throw error;
  }
  return input;
}

export async function changePassword(
  userId: number,
  currentRefreshToken: string,
  input: { current_password: string; new_password: string },
) {
  const currentHash = await authRepository.getPasswordHash(userId);
  if (!currentHash || !(await bcrypt.compare(input.current_password, currentHash))) {
    throw new AppError("Password saat ini tidak sesuai.", 400, "CURRENT_PASSWORD_MISMATCH");
  }
  await authRepository.updatePassword(
    userId,
    await bcrypt.hash(input.new_password, 12),
    hashToken(currentRefreshToken),
  );
  return { success: true };
}

export async function refresh(presentedToken: string) {
  const replacementToken = newRefreshToken();
  const result = await authRepository.rotateRefreshSession(
    hashToken(presentedToken),
    hashToken(replacementToken),
  );
  if (result.state !== "active") return result;
  return {
    state: "active" as const,
    user: result.user,
    accessToken: signToken(result.user),
    refreshToken: replacementToken,
  };
}

export async function logout(presentedToken?: string) {
  if (presentedToken) await authRepository.revokeRefreshSession(hashToken(presentedToken));
}
