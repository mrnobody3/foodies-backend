import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

import app from '../app.ts';
import prisma from '../prisma/client.ts';
import { generateId } from '../src/helpers/generateId.ts';
import { hashToken } from '../src/services/auth.service.ts';
import { env } from '../src/config/env.ts';

enum ERoutes {
  REGISTER = '/api/auth/register',
  LOGIN = '/api/auth/login',
  REFRESH = '/api/auth/refresh',
  LOGOUT = '/api/auth/logout',
  ME = '/api/auth/me',
}

type AuthBody = {
  accessToken: string;
  refreshToken: string;
  user: { id: string; name: string; email: string };
};

const testUser = {
  name: 'Test User',
  email: 'test@gmail.com',
  password: '12345678',
};

const testUserInvalid = {
  name: '',
  email: 'invalid-email',
  password: '123',
};

const createTestUser = async () =>
  prisma.user.create({
    data: {
      id: generateId(),
      ...testUser,
      password: await bcrypt.hash(testUser.password, 10),
    },
  });

describe('Auth API', () => {
  describe(`POST ${ERoutes.REGISTER}`, () => {
    it('should register a new user with valid data', async () => {
      const response = await request(app).post(ERoutes.REGISTER).send(testUser);
      const body = response.body as AuthBody;

      expect(response.status).toBe(201);
      expect(typeof body.accessToken).toBe('string');
      expect(typeof body.refreshToken).toBe('string');

      expect(response.body).toHaveProperty('user.id');
      expect(body.user.name).toBe(testUser.name);
      expect(body.user.email).toBe(testUser.email);
      expect(response.body).not.toHaveProperty('user.password');

      const user = await prisma.user.findUniqueOrThrow({
        where: { email: testUser.email },
      });
      expect(user.id).toBe(body.user.id);
      expect(await bcrypt.compare(testUser.password, user.password)).toBe(true);

      // The refresh token is persisted (hashed) in the refresh_tokens table.
      const storedToken = await prisma.refreshToken.findUnique({
        where: { token: hashToken(body.refreshToken) },
      });
      expect(storedToken).not.toBeNull();
      expect(storedToken?.userId).toBe(body.user.id);
    });

    it('should return 409 if the email is already taken', async () => {
      await createTestUser();

      const response = await request(app).post(ERoutes.REGISTER).send(testUser);

      expect(response.status).toBe(409);
      expect(response.body).toHaveProperty('message');
    });

    it('should return 400 if the registration data is invalid', async () => {
      const response = await request(app)
        .post(ERoutes.REGISTER)
        .send(testUserInvalid);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('message');
    });

    it('should reject a password longer than 72 bytes', async () => {
      const response = await request(app)
        .post(ERoutes.REGISTER)
        .send({ ...testUser, password: 'a'.repeat(73) });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('message');
    });

    it('should normalize email casing/whitespace and block case-variant duplicates', async () => {
      const first = await request(app)
        .post(ERoutes.REGISTER)
        .send({ ...testUser, email: '  John@Mail.com ' });
      const body = first.body as AuthBody;

      expect(first.status).toBe(201);
      expect(body.user.email).toBe('john@mail.com');

      const duplicate = await request(app)
        .post(ERoutes.REGISTER)
        .send({ ...testUser, email: 'john@mail.com' });
      expect(duplicate.status).toBe(409);
    });
  });

  describe(`POST ${ERoutes.LOGIN}`, () => {
    beforeEach(createTestUser);

    it('should log in regardless of email casing', async () => {
      const response = await request(app)
        .post(ERoutes.LOGIN)
        .send({ email: 'TEST@GMAIL.COM', password: testUser.password });

      expect(response.status).toBe(200);
    });

    it('should return tokens for valid credentials', async () => {
      const response = await request(app).post(ERoutes.LOGIN).send({
        email: testUser.email,
        password: testUser.password,
      });
      const body = response.body as AuthBody;

      expect(response.status).toBe(200);
      expect(typeof body.accessToken).toBe('string');
      expect(typeof body.refreshToken).toBe('string');
      expect(body.user.email).toBe(testUser.email);
    });

    it('should return 401 for an incorrect password', async () => {
      const response = await request(app).post(ERoutes.LOGIN).send({
        email: testUser.email,
        password: 'wrong_password',
      });

      expect(response.status).toBe(401);
    });

    it('should return 401 for a non-existent user', async () => {
      const response = await request(app).post(ERoutes.LOGIN).send({
        email: 'nobody@gmail.com',
        password: testUser.password,
      });

      expect(response.status).toBe(401);
    });
  });

  describe(`POST ${ERoutes.REFRESH}`, () => {
    it('should issue a new token pair for a valid refresh token', async () => {
      const registered = (
        await request(app).post(ERoutes.REGISTER).send(testUser)
      ).body as AuthBody;

      const response = await request(app)
        .post(ERoutes.REFRESH)
        .send({ refreshToken: registered.refreshToken });
      const body = response.body as AuthBody;

      expect(response.status).toBe(200);
      expect(typeof body.accessToken).toBe('string');
      expect(typeof body.refreshToken).toBe('string');
      expect(body.refreshToken).not.toBe(registered.refreshToken);

      // The new refresh token is stored and the old one is gone.
      expect(
        await prisma.refreshToken.findUnique({
          where: { token: hashToken(body.refreshToken) },
        }),
      ).not.toBeNull();
      expect(
        await prisma.refreshToken.findUnique({
          where: { token: hashToken(registered.refreshToken) },
        }),
      ).toBeNull();
    });

    it('should reject a refresh token that no longer matches the stored one', async () => {
      const registered = (
        await request(app).post(ERoutes.REGISTER).send(testUser)
      ).body as AuthBody;

      // First refresh rotates the stored token, invalidating the old one.
      await request(app)
        .post(ERoutes.REFRESH)
        .send({ refreshToken: registered.refreshToken });

      const response = await request(app)
        .post(ERoutes.REFRESH)
        .send({ refreshToken: registered.refreshToken });

      expect(response.status).toBe(401);
    });

    it('should return 401 for an invalid refresh token', async () => {
      const response = await request(app)
        .post(ERoutes.REFRESH)
        .send({ refreshToken: 'not-a-real-token' });

      expect(response.status).toBe(401);
    });

    it('allows only one of two concurrent refreshes with the same token', async () => {
      const registered = (
        await request(app).post(ERoutes.REGISTER).send(testUser)
      ).body as AuthBody;

      const [a, b] = await Promise.all([
        request(app)
          .post(ERoutes.REFRESH)
          .send({ refreshToken: registered.refreshToken }),
        request(app)
          .post(ERoutes.REFRESH)
          .send({ refreshToken: registered.refreshToken }),
      ]);

      // Exactly one wins the race; the other sees the token already consumed.
      expect([a.status, b.status].sort()).toEqual([200, 401]);

      // The user is left with exactly one valid refresh token.
      const count = await prisma.refreshToken.count({
        where: { userId: registered.user.id },
      });
      expect(count).toBe(1);
    });
  });

  describe(`GET ${ERoutes.ME}`, () => {
    it('should return the current user for a valid access token', async () => {
      const registered = (
        await request(app).post(ERoutes.REGISTER).send(testUser)
      ).body as AuthBody;

      const response = await request(app)
        .get(ERoutes.ME)
        .set('Authorization', `Bearer ${registered.accessToken}`);
      const body = response.body as AuthBody['user'];

      expect(response.status).toBe(200);
      expect(body.email).toBe(testUser.email);
      expect(body.name).toBe(testUser.name);
      expect(response.body).not.toHaveProperty('password');
    });

    it('should return 401 without an access token', async () => {
      const response = await request(app).get(ERoutes.ME);
      expect(response.status).toBe(401);
    });
  });

  describe(`POST ${ERoutes.LOGOUT}`, () => {
    it('should clear the stored token and invalidate refresh', async () => {
      const registered = (
        await request(app).post(ERoutes.REGISTER).send(testUser)
      ).body as AuthBody;

      const logoutResponse = await request(app)
        .post(ERoutes.LOGOUT)
        .set('Authorization', `Bearer ${registered.accessToken}`);
      expect(logoutResponse.status).toBe(204);

      // All refresh tokens for the user are removed on logout.
      const remaining = await prisma.refreshToken.count({
        where: { userId: registered.user.id },
      });
      expect(remaining).toBe(0);

      // The refresh token can no longer be used after logout.
      const refreshResponse = await request(app)
        .post(ERoutes.REFRESH)
        .send({ refreshToken: registered.refreshToken });
      expect(refreshResponse.status).toBe(401);
    });

    it('should reject the old access token after logout', async () => {
      const registered = (
        await request(app).post(ERoutes.REGISTER).send(testUser)
      ).body as AuthBody;

      // Token issued a minute ago, as in a real session. Tokens issued in
      // the same second as the logout are not revoked (see logout).
      const oldToken = jwt.sign(
        {
          id: registered.user.id,
          type: 'access',
          iat: Math.floor(Date.now() / 1000) - 60,
        },
        env.JWT_SECRET,
        { expiresIn: env.JWT_ACCESS_EXPIRES_IN },
      );

      const beforeLogout = await request(app)
        .get(ERoutes.ME)
        .set('Authorization', `Bearer ${oldToken}`);
      expect(beforeLogout.status).toBe(200);

      const logoutResponse = await request(app)
        .post(ERoutes.LOGOUT)
        .set('Authorization', `Bearer ${oldToken}`);
      expect(logoutResponse.status).toBe(204);

      const afterLogout = await request(app)
        .get(ERoutes.ME)
        .set('Authorization', `Bearer ${oldToken}`);
      expect(afterLogout.status).toBe(401);
    });

    it('should accept a new login right after logout', async () => {
      const registered = (
        await request(app).post(ERoutes.REGISTER).send(testUser)
      ).body as AuthBody;

      await request(app)
        .post(ERoutes.LOGOUT)
        .set('Authorization', `Bearer ${registered.accessToken}`);

      const loggedIn = (
        await request(app)
          .post(ERoutes.LOGIN)
          .send({ email: testUser.email, password: testUser.password })
      ).body as AuthBody;

      const response = await request(app)
        .get(ERoutes.ME)
        .set('Authorization', `Bearer ${loggedIn.accessToken}`);
      expect(response.status).toBe(200);
    });

    it('should return 401 without an access token', async () => {
      const response = await request(app).post(ERoutes.LOGOUT);
      expect(response.status).toBe(401);
    });
  });
});
