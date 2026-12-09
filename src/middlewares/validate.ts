import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { HttpError } from '../helpers/HttpError.ts';

type Source = 'query' | 'params' | 'body';

// Validates req[source] with a Zod schema. The parsed result goes to
// res.locals[source], because req.query is read-only in Express 5.
export const validate =
  (source: Source, schema: ZodType) =>
  (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const message = result.error.issues
        .map((issue) => `${issue.path.join('.') || source}: ${issue.message}`)
        .join('; ');
      next(new HttpError(400, message));
      return;
    }

    res.locals[source] = result.data;
    next();
  };
