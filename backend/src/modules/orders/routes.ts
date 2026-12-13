import { Router } from "express";
import { requireAuth } from "../../auth.js";
import * as orderController from "./orders.controller.js";

export const orderRouter = Router();

orderRouter.post("/quote", requireAuth, orderController.quote);
orderRouter.post("/", requireAuth, orderController.create);
orderRouter.get("/mine", requireAuth, orderController.listMine);
orderRouter.get("/:id", requireAuth, orderController.getMine);
