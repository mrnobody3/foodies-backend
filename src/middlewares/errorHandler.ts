import type { NextFunction, Request, Response } from "express";
import { isDev } from "../config/env.ts";

type AppError = Error & { status?: number; statusCode?: number; type?: string };

export const errorHandler = (
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction,
) => {
  let status = err.status ?? err.statusCode ?? 500;
  let message = err.message || "Internal Server Error";

  // Malformed JSON body (thrown by express.json())
  if (err.type === "entity.parse.failed") {
    status = 400;
    message = "Invalid JSON format in request body";
  }

  // Never leak internal error details to clients
  if (status >= 500) {
    console.error(err);
    if (!isDev) message = "Internal Server Error";
  }

  res.status(status).json({
    status,
    message,
    ...(isDev && { stack: err.stack }),
  });
};
