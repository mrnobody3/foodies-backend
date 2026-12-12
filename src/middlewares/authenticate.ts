import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

import prisma from '../../prisma/client.ts';
import { HttpError } from '../helpers/HttpError.ts';
import { verifyToken, type TokenPayload } from '../services/auth.service.ts';

declare module 'express-serve-static-core' {
  interface Request {
    user?: TokenPayload;
  }
}

const authenticate = async (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new HttpError(401, 'Not authorized'));
  }

  const token = authHeader.slice('Bearer '.length).trim();

  if (!token) {
    return next(new HttpError(401, 'Not authorized'));
  }

  try {
    const payload = verifyToken(token, 'access');

    const user = await prisma.user.findUnique({
      where: { id: payload.id },
      select: { id: true, tokensValidAfter: true },
    });

    if (!user) {
      return next(new HttpError(401, 'Not authorized'));
    }

    // Tokens issued before the last logout are no longer valid.
    if (
      user.tokensValidAfter &&
      (payload.iat ?? 0) * 1000 < user.tokensValidAfter.getTime()
    ) {
      return next(new HttpError(401, 'Not authorized'));
    }

    req.user = payload;
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return next(new HttpError(401, 'Not authorized'));
    }

    return next(error);
  }

  next();
};

export default authenticate;
