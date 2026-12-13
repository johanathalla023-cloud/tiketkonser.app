import type { RequestHandler } from "express";
import { AppError } from "../../core/http/errors.js";
import * as userService from "./users.service.js";
import { createUserSchema, organizationSchema, updateUserSchema, userIdSchema } from "./users.validation.js";

export const list: RequestHandler = async (_req, res) => {
  res.json(await userService.listUsers());
};

export const listCustomers: RequestHandler = async (_req, res) => {
  res.json(await userService.listCustomers());
};

export const listOrganizations: RequestHandler = async (_req, res) => {
  res.json(await userService.listOrganizations());
};

export const createOrganization: RequestHandler = async (req, res) => {
  const parsed = organizationSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError("Nama organisasi minimal 2 karakter.", 400, "VALIDATION_ERROR");
  res.status(201).json(await userService.addOrganization(req.user!.id, parsed.data.name, req.ip ?? null));
};

export const create: RequestHandler = async (req, res) => {
  const parsed = createUserSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError("Data pengguna tidak valid. Password minimal 12 karakter.", 400, "VALIDATION_ERROR");
  }
  res.status(201).json(await userService.addUser(req.user!.id, req.ip ?? null, parsed.data));
};

export const update: RequestHandler = async (req, res) => {
  const id = userIdSchema.safeParse(req.params.id);
  const parsed = updateUserSchema.safeParse(req.body);
  if (!id.success) throw new AppError("ID akun tidak valid.", 400, "VALIDATION_ERROR");
  if (!parsed.success) throw new AppError("Perubahan akun tidak valid.", 400, "VALIDATION_ERROR");
  res.json(await userService.editUser({ id: req.user!.id, ipAddress: req.ip ?? null }, id.data, parsed.data));
};
