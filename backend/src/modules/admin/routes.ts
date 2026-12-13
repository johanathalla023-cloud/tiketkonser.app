import { Router } from "express";
import { requireAuth, requirePermissions } from "../../auth.js";
import { auditRouter } from "../audit-logs/routes.js";
import { contentRouter } from "../content/routes.js";
import { eventsAdminRouter } from "../events/admin.routes.js";
import { financeRouter } from "../finance/routes.js";
import { paymentAdminRouter } from "../payments/admin.routes.js";
import { promotionRouter } from "../promotions/routes.js";
import { reportRouter } from "../reports/routes.js";
import { supportAdminRouter } from "../support/admin.routes.js";
import { ticketingRouter } from "../ticketing/routes.js";
import { roleRouter } from "../roles/routes.js";
import { userRouter } from "../users/routes.js";

export const adminRouter = Router();

adminRouter.use(requireAuth, requirePermissions("dashboard:read"));
adminRouter.use(
  auditRouter,
  contentRouter,
  eventsAdminRouter,
  financeRouter,
  paymentAdminRouter,
  promotionRouter,
  reportRouter,
  supportAdminRouter,
  ticketingRouter,
  roleRouter,
  userRouter,
);
