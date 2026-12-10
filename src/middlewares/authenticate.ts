import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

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
  } catch (error) {
    // Only an invalid/expired token is a 401; anything else (e.g. a
    // misconfigured secret) is a real server error and must not be disguised
    // as a bad client token.
    if (error instanceof jwt.JsonWebTokenError) {
      return next(new HttpError(401, 'Not authorized'));
    }
    return next(error);
  }

  next();
};

export default authenticate;
