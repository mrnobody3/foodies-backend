import { describe, it, expect, beforeEach, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';

import prisma from '../prisma/client.ts';
import authenticate from '../src/middlewares/authenticate.ts';
import { generateId } from '../src/helpers/generateId.ts';
import { env } from '../src/config/env.ts';

const app = express();

app.get('/private', authenticate, (req, res) => {
  res.status(200).json({ id: req.user?.id });
});

describe('Authorization middleware', () => {
  let userId: string;

  beforeEach(async () => {
    const user = await prisma.user.create({
      data: {
        id: generateId(),
        name: 'Middleware Test',
        email: 'middleware@test.com',
        password: 'test_password_hash',
      },
    });

    userId = user.id;
  });

  const signAccessToken = (id: string) =>
    jwt.sign({ id, type: 'access' }, env.JWT_SECRET, {
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    });

  it('allows access and passes the user id', async () => {
    const response = await request(app)
      .get('/private')
      .set('Authorization', `Bearer ${signAccessToken(userId)}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ id: userId });
  });

  it('rejects requests without authorization', async () => {
    const response = await request(app).get('/private');

    expect(response.status).toBe(401);
  });

  it.each(['Bearer', 'Basic test', 'Bearer invalid-token'])(
    'rejects invalid authorization: %s',
    async (header) => {
      const response = await request(app)
        .get('/private')
        .set('Authorization', header);

      expect(response.status).toBe(401);
    },
  );

  it('rejects a token belonging to a deleted user', async () => {
    const token = signAccessToken(userId);

    await prisma.user.delete({
      where: { id: userId },
    });

    const response = await request(app)
      .get('/private')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(401);
  });

  it('rejects a refresh token on a private route', async () => {
    const token = jwt.sign({ id: userId, type: 'refresh' }, env.JWT_SECRET, {
      expiresIn: env.JWT_REFRESH_EXPIRES_IN,
    });

    const response = await request(app)
      .get('/private')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(401);
  });

  it('returns 500 for an unexpected database error', async () => {
    const spy = vi
      .spyOn(prisma.user, 'findUnique')
      .mockRejectedValueOnce(new Error('Database error'));

    try {
      const response = await request(app)
        .get('/private')
        .set('Authorization', `Bearer ${signAccessToken(userId)}`);

      expect(response.status).toBe(500);
    } finally {
      spy.mockRestore();
    }
  });
});
