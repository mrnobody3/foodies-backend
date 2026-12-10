import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';

import prisma from '../../prisma/client.ts';
import { env } from '../config/env.ts';
import { generateId } from '../helpers/generateId.ts';

export type TokenType = 'access' | 'refresh';

export interface TokenPayload extends jwt.JwtPayload {
  id: string;
  type: TokenType;
}

const getSecret = (): string => {
  if (!env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not set');
  }
  return env.JWT_SECRET;
};

const LIFETIMES: Record<TokenType, number> = {
  access: env.JWT_ACCESS_EXPIRES_IN,
  refresh: env.JWT_REFRESH_EXPIRES_IN,
};

const signToken = (id: string, type: TokenType): string =>
  jwt.sign({ id, type }, getSecret(), {
    expiresIn: LIFETIMES[type],
    // A unique token id keeps successive tokens distinct even when issued
    // within the same second (iat has second resolution).
    jwtid: randomUUID(),
  });

/**
 * Creates a short-lived access token and a long-lived refresh token for the
 * given user. The refresh token is persisted in the `refresh_tokens` table,
 * replacing any previous one for that user (single active session).
 */
export const createTokens = async (userId: string) => {
  const accessToken = signToken(userId, 'access');
  const refreshToken = signToken(userId, 'refresh');

  await prisma.$transaction([
    prisma.refreshToken.deleteMany({ where: { userId } }),
    prisma.refreshToken.create({
      data: {
        id: generateId(),
        userId,
        token: refreshToken,
        expiresAt: new Date(Date.now() + env.JWT_REFRESH_EXPIRES_IN * 1000),
      },
    }),
  ]);

  return { accessToken, refreshToken };
};

/**
 * Verifies a JWT and asserts it is of the expected type. Throws if the token
 * is invalid, expired, or of the wrong type.
 */
export const verifyToken = (token: string, type: TokenType): TokenPayload => {
  const payload = jwt.verify(token, getSecret());

  if (typeof payload === 'string' || payload.type !== type || !payload.id) {
    throw new jwt.JsonWebTokenError('Invalid token');
  }

  return payload as TokenPayload;
};
