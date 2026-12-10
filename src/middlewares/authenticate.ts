import type { Request, Response, NextFunction } from 'express';

import { HttpError } from '../helpers/HttpError.ts';
import { verifyToken, type TokenPayload } from '../services/auth.service.ts';

declare module 'express-serve-static-core' {
  interface Request {
    user?: TokenPayload;
  }
}

const authenticate = (req: Request, _res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new HttpError(401, 'Not authorized'));
  }

  const token = authHeader.slice('Bearer '.length).trim();

  if (!token) {
    return next(new HttpError(401, 'Not authorized'));
  }

  try {
    req.user = verifyToken(token, 'access');
    next();
  } catch {
    return next(new HttpError(401, 'Not authorized'));
  }
};

export default authenticate;
