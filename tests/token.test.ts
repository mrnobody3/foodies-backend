import { describe, it, expect, beforeEach } from 'vitest';
import jwt from 'jsonwebtoken';

import prisma from '../prisma/client.ts';
import {
  createTokens,
  hashToken,
  verifyToken,
} from '../src/services/auth.service.ts';
import { generateId } from '../src/helpers/generateId.ts';
import { env } from '../src/config/env.ts';

const testUser = {
  name: 'Test User',
  email: 'test@gmail.com',
  password: 'some_hashed_password',
};

describe('createTokens', () => {
  let userId: string;

  beforeEach(async () => {
    const user = await prisma.user.create({
      data: { id: generateId(), ...testUser },
    });
    userId = user.id;
  });

  it('creates access and refresh tokens carrying the user id and type', async () => {
    const { accessToken, refreshToken } = await createTokens(userId);

    const access = jwt.verify(accessToken, env.JWT_SECRET) as jwt.JwtPayload;
    const refresh = jwt.verify(refreshToken, env.JWT_SECRET) as jwt.JwtPayload;

    expect(access).toMatchObject({ id: userId, type: 'access' });
    expect(refresh).toMatchObject({ id: userId, type: 'refresh' });
    expect(access.exp! - access.iat!).toBe(env.JWT_ACCESS_EXPIRES_IN);
    expect(refresh.exp! - refresh.iat!).toBe(env.JWT_REFRESH_EXPIRES_IN);
  });

  it('persists the refresh token in the database', async () => {
    const { refreshToken } = await createTokens(userId);

    const saved = await prisma.refreshToken.findUnique({
      where: { token: hashToken(refreshToken) },
    });

    expect(saved).not.toBeNull();
    expect(saved?.userId).toBe(userId);
  });

  it('replaces the previous refresh token with a new one', async () => {
    const { refreshToken: oldToken } = await createTokens(userId);
    const { refreshToken: newToken } = await createTokens(userId);

    expect(newToken).not.toBe(oldToken);

    expect(await prisma.refreshToken.count({ where: { userId } })).toBe(1);

    expect(
      await prisma.refreshToken.findUnique({
        where: { token: hashToken(oldToken) },
      }),
    ).toBeNull();

    expect(
      await prisma.refreshToken.findUnique({
        where: { token: hashToken(newToken) },
      }),
    ).not.toBeNull();
  });

  it('throws if the user does not exist', async () => {
    await expect(createTokens(generateId())).rejects.toThrow();
  });
});

describe('verifyToken', () => {
  it('verifies a token of the expected type and returns its payload', () => {
    const id = generateId();

    const token = jwt.sign({ id, type: 'access' }, env.JWT_SECRET, {
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    });

    const payload = verifyToken(token, 'access');

    expect(payload.id).toBe(id);
    expect(payload.type).toBe('access');
    expect(typeof payload.exp).toBe('number');
  });

  it('throws when the token type does not match', () => {
    const token = jwt.sign(
      { id: generateId(), type: 'refresh' },
      env.JWT_SECRET,
      { expiresIn: env.JWT_REFRESH_EXPIRES_IN },
    );

    expect(() => verifyToken(token, 'access')).toThrow();
  });

  it('throws for a malformed token', () => {
    expect(() => verifyToken('not-a-real-token', 'access')).toThrow();
  });

  it('throws for a token signed with another secret', () => {
    const token = jwt.sign(
      { id: generateId(), type: 'access' },
      'other-secret',
      { expiresIn: env.JWT_ACCESS_EXPIRES_IN },
    );

    expect(() => verifyToken(token, 'access')).toThrow();
  });

  it('rejects an expired token', () => {
    const token = jwt.sign(
      { id: generateId(), type: 'access' },
      env.JWT_SECRET,
      { expiresIn: -1 },
    );

    expect(() => verifyToken(token, 'access')).toThrow(jwt.TokenExpiredError);
  });

  it('rejects a token without expiration', () => {
    const token = jwt.sign(
      { id: generateId(), type: 'access' },
      env.JWT_SECRET,
    );

    expect(() => verifyToken(token, 'access')).toThrow(jwt.JsonWebTokenError);
  });

  it.each([undefined, null, 123, '', '   '])(
    'rejects an invalid user id: %s',
    (id) => {
      const token = jwt.sign({ id, type: 'access' }, env.JWT_SECRET, {
        expiresIn: env.JWT_ACCESS_EXPIRES_IN,
      });

      expect(() => verifyToken(token, 'access')).toThrow(jwt.JsonWebTokenError);
    },
  );
});
