import type { z } from 'zod';
import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../helpers/HttpError.ts';

/**
 * Validates `req.body` against a Zod schema. On success the parsed (and
 * coerced) data replaces `req.body`; on failure it forwards a 400 HttpError
 * with a readable, field-aware message to the global error handler.
 */
export const validateBody =
  <T extends z.ZodType>(schema: T) =>
  (
    req: Request<unknown, unknown, z.infer<T>>,
    _res: Response,
    next: NextFunction,
  ) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const message = result.error.issues
        .map((issue) => {
          const path = issue.path.join('.');
          return path ? `${path}: ${issue.message}` : issue.message;
        })
        .join('; ');

      return next(new HttpError(400, message || 'Validation failed'));
    }

    req.body = result.data;
    next();
  };

export default validateBody;
