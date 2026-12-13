import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { pool } from "./db.js";
import { authRouter } from "./modules/auth/routes.js";
import { eventRouter } from "./modules/events/routes.js";
import { orderRouter } from "./modules/orders/routes.js";
import { ticketRouter } from "./modules/tickets/routes.js";
import { adminRouter } from "./modules/admin/routes.js";
import { supportRouter } from "./modules/support/routes.js";
import { paymentRouter } from "./modules/payments/routes.js";
import { qrValidationRouter } from "./modules/qr-validation/routes.js";
import { errorHandler, notFoundHandler } from "./core/http/errors.js";
import { requestLogger } from "./core/http/request-logger.js";
import { openApiDocument } from "./openapi.js";

const app = express();
app.set("trust proxy", 1);
app.use(requestLogger);
app.use(helmet());
app.use(
  cors({
    origin: process.env.WEB_URL ?? "http://localhost:3000",
    credentials: true,
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use((req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.get("origin");
  const fetchSite = req.get("sec-fetch-site");
  const allowedOrigin = new URL(process.env.WEB_URL ?? "http://localhost:3000").origin;
  const hasSessionCookie = Boolean(req.cookies?.session || req.cookies?.refresh_token);
  if ((origin && origin !== allowedOrigin) || (hasSessionCookie && fetchSite === "cross-site")) {
    return res.status(403).json({ error: "Origin permintaan tidak diizinkan." });
  }
  next();
});
app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 600,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) =>
      res.status(429).json({
        error: "Terlalu banyak permintaan. Silakan coba kembali nanti.",
        code: "RATE_LIMITED",
        request_id: req.requestId,
      }),
  }),
);
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 }), authRouter);
app.use("/api/events", eventRouter);
app.use("/api/orders", orderRouter);
app.use("/api/orders", paymentRouter);
app.use("/api/tickets", ticketRouter);
app.use("/api/tickets", qrValidationRouter);
app.use("/api/admin", adminRouter);
app.use("/api/support", supportRouter);
app.get("/api/health", async (_req, res, next) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  } catch (error) {
    next(error);
  }
});
app.get(["/api/docs", "/api/openapi.json"], (_req, res) => res.json(openApiDocument));
app.use(notFoundHandler);
app.use(errorHandler);

const port = Number(process.env.API_PORT ?? 4000);
app.listen(port, () => console.log(`Konserku API berjalan di http://localhost:${port}`));
