import { Router } from "express";
import { requireAuth } from "../../auth.js";
import * as authController from "./auth.controller.js";

export const authRouter = Router();

authRouter.post("/register", authController.register);
authRouter.post("/login", authController.login);
authRouter.get("/me", requireAuth, authController.me);
authRouter.patch("/me", requireAuth, authController.updateProfile);
authRouter.post("/me/password", requireAuth, authController.changePassword);
authRouter.post("/forgot-password", authController.forgotPassword);
authRouter.post("/reset-password", authController.resetPassword);
authRouter.post("/refresh", authController.refresh);
authRouter.post("/logout", authController.logout);
