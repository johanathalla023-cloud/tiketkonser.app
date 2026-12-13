import type { RequestHandler } from "express";
import { AppError } from "../../core/http/errors.js";
import * as auditService from "./audit.service.js";
import { auditPaginationSchema } from "./audit.validation.js";

export const list: RequestHandler = async (req, res) => {
  const parsed = auditPaginationSchema.safeParse(req.query);
  if (!parsed.success) throw new AppError("Parameter pagination tidak valid.", 400, "VALIDATION_ERROR");
  const result = await auditService.getRecentAuditLogs(parsed.data.page, parsed.data.limit);
  res.json({
    logs: result.logs,
    pagination: {
      page: parsed.data.page,
      limit: parsed.data.limit,
      total: result.total,
      pages: Math.ceil(result.total / parsed.data.limit),
    },
  });
};
