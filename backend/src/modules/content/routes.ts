import { Router } from "express";
import { requirePermissions } from "../../auth.js";
import * as contentController from "./content.controller.js";

export const contentRouter = Router();

contentRouter.get("/banners", requirePermissions("content:manage"), contentController.list);
contentRouter.post("/banners", requirePermissions("content:manage"), contentController.create);
contentRouter.patch("/banners/:id", requirePermissions("content:manage"), contentController.update);
