import { Router } from "express";
import { requireAuth } from "../../auth.js";
import * as supportController from "./support.controller.js";

export const supportRouter = Router();

supportRouter.use(requireAuth);
supportRouter.get("/mine", supportController.listMine);
supportRouter.post("/mine", supportController.createMine);
supportRouter.get("/mine/:id", supportController.getMine);
supportRouter.post("/mine/:id/messages", supportController.sendMessage);
