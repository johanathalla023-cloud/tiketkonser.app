import { Router } from "express";
import * as paymentController from "./payments.controller.js";

export const paymentRouter = Router();

paymentRouter.post("/webhook", paymentController.webhook);
