import { Router } from "express";
import { requirePermissions } from "../../auth.js";
import * as promotionController from "./promotions.controller.js";

export const promotionRouter = Router();

promotionRouter.get("/promos", requirePermissions("promos:manage"), promotionController.list);
promotionRouter.post("/promos", requirePermissions("promos:manage"), promotionController.create);
promotionRouter.patch("/promos/:id", requirePermissions("promos:manage"), promotionController.update);
