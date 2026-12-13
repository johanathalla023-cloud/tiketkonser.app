import type { ErrorRequestHandler } from "express";

export class AppError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const notFoundHandler = (req: import("express").Request, res: import("express").Response) =>
  res.status(404).json({
    error: "Endpoint tidak ditemukan.",
    code: "NOT_FOUND",
    request_id: req.requestId,
  });

export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);

  const knownError = error instanceof AppError ? error : null;
  const statusCode = knownError?.statusCode ?? 500;
  const message = knownError?.message ?? "Terjadi kesalahan pada server.";
  const code = knownError?.code ?? "INTERNAL_SERVER_ERROR";

  console.error(
    JSON.stringify({
      level: "error",
      request_id: req.requestId,
      method: req.method,
      path: req.path,
      status: statusCode,
      code,
      message: error instanceof Error ? error.message : String(error),
      ...(process.env.NODE_ENV === "development" && error instanceof Error ? { stack: error.stack } : {}),
    }),
  );

  res.status(statusCode).json({ error: message, code, request_id: req.requestId });
};
