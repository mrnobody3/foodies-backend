import type { NextFunction, Request, Response } from 'express';
import { isDev } from '../config/env.ts';
import { HttpError } from '../helpers/HttpError.ts';

type AppError = Error & {
  status?: number;
  statusCode?: number;
  type?: string;
  code?: string;
};

// Prisma known request errors -> HTTP status + client-safe message
const prismaErrors: Record<string, [number, string]> = {
  P2002: [409, 'Resource already exists'],
  P2003: [409, 'Related resource does not exist or is still in use'],
  P2025: [404, 'Resource not found'],
};

export const errorHandler = (
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction,
) => {
  let status = err.status ?? err.statusCode ?? 500;
  let message = err.message || 'Internal Server Error';

  // Request body larger than the express.json() limit
  if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Request body is too large';
  }

  // Malformed JSON body (thrown by express.json())
  if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Invalid JSON format in request body';
  }

  if (err.code && prismaErrors[err.code]) {
    [status, message] = prismaErrors[err.code];
  }

  // Never leak details of unexpected errors to clients (intentional HttpErrors are safe)
  if (status >= 500) {
    console.error(err);
    if (!isDev && !(err instanceof HttpError))
      message = 'Internal Server Error';
  }

  res.status(status).json({
    status,
    message,
    ...(isDev && { stack: err.stack }),
  });
};
