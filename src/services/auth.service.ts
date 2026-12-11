import { createHash, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';

import prisma from '../../prisma/client.ts';
import { env } from '../config/env.ts';
import { generateId } from '../helpers/generateId.ts';

export type TokenType = 'access' | 'refresh';

export interface TokenPayload extends jwt.JwtPayload {
  id: string;
  type: TokenType;
  exp: number;
}

// Thrown inside the rotation transaction to roll it back when the presented
// refresh token has already been consumed (lost a concurrent race, or unknown).
class RefreshTokenConsumedError extends Error {}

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

const buildTokens = (userId: string) => ({
  accessToken: signToken(userId, 'access'),
  refreshToken: signToken(userId, 'refresh'),
});

/**
 * Hashes a refresh token for storage. Refresh tokens are high-entropy, so a
 * fast SHA-256 is sufficient; storing only the hash means a leaked database
 * (backup, read-only SQLi) cannot be used to mint valid sessions.
 */
export const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

const refreshTokenData = (userId: string, refreshToken: string) => ({
  id: generateId(),
  userId,
  token: hashToken(refreshToken),
  expiresAt: new Date(Date.now() + env.JWT_REFRESH_EXPIRES_IN * 1000),
});

/**
 * Issues a fresh token pair for a user, replacing any existing refresh token
 * (single active session). Used on register and login.
 */
export const createTokens = async (userId: string) => {
  const tokens = buildTokens(userId);

  await prisma.$transaction([
    prisma.refreshToken.deleteMany({ where: { userId } }),
    prisma.refreshToken.create({
      data: refreshTokenData(userId, tokens.refreshToken),
    }),
  ]);

  return tokens;
};

/**
 * Atomically consumes the presented refresh token and issues a new pair.
 * The delete + create run in a single transaction and the token must still
 * exist exactly once, so two concurrent refreshes with the same token can
 * never both succeed. Returns null when the token was already consumed.
 */
export const rotateTokens = async (
  currentRefreshToken: string,
  userId: string,
) => {
  const tokens = buildTokens(userId);

  try {
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.refreshToken.deleteMany({
        where: { token: hashToken(currentRefreshToken) },
      });

      if (count !== 1) {
        throw new RefreshTokenConsumedError();
      }

      await tx.refreshToken.create({
        data: refreshTokenData(userId, tokens.refreshToken),
      });
    });
  } catch (error) {
    if (error instanceof RefreshTokenConsumedError) {
      return null;
    }
    throw error;
  }

  return tokens;
};

/**
 * Verifies a JWT and asserts it is of the expected type. Throws if the token
 * is invalid, expired, or of the wrong type.
 */
export const verifyToken = (token: string, type: TokenType): TokenPayload => {
  const payload = jwt.verify(token, getSecret());

  if (
    typeof payload === 'string' ||
    payload.type !== type ||
    typeof payload.id !== 'string' ||
    !payload.id.trim() ||
    typeof payload.exp !== 'number' ||
    !Number.isFinite(payload.exp)
  ) {
    throw new jwt.JsonWebTokenError('Invalid token');
  }

  return payload as TokenPayload;
};
