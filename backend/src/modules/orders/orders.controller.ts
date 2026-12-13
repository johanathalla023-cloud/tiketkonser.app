import type { RequestHandler } from "express";
import { AppError } from "../../core/http/errors.js";
import * as orderService from "./orders.service.js";
import { checkoutSchema, orderIdSchema, orderPaginationSchema } from "./orders.validation.js";

export const quote: RequestHandler = async (req, res) => {
  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError("Detail checkout tidak valid.", 400, "VALIDATION_ERROR");
  res.json(await orderService.quote(parsed.data));
};

export const create: RequestHandler = async (req, res) => {
  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError("Detail checkout tidak valid.", 400, "VALIDATION_ERROR");
  res.status(201).json(await orderService.createOrder(req.user!, parsed.data));
};

export const listMine: RequestHandler = async (req, res) => {
  const parsed = orderPaginationSchema.safeParse(req.query);
  if (!parsed.success) throw new AppError("Parameter pagination tidak valid.", 400, "VALIDATION_ERROR");
  res.json(await orderService.listOrders(req.user!.id, parsed.data.page, parsed.data.limit));
};

export const getMine: RequestHandler = async (req, res) => {
  const id = orderIdSchema.safeParse(req.params.id);
  if (!id.success) throw new AppError("ID pesanan tidak valid.", 400, "VALIDATION_ERROR");
  res.json(await orderService.getOrder(id.data, req.user!.id));
};
