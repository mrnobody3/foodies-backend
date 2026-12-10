import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';

import app from '../app.ts';
import prisma from '../prisma/client.ts';
import { generateId } from '../src/helpers/generateId.ts';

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

      // The refresh token is persisted in the refresh_tokens table.
      const storedToken = await prisma.refreshToken.findUnique({
        where: { token: body.refreshToken },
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
  });

  describe(`POST ${ERoutes.LOGIN}`, () => {
    beforeEach(createTestUser);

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
          where: { token: body.refreshToken },
        }),
      ).not.toBeNull();
      expect(
        await prisma.refreshToken.findUnique({
          where: { token: registered.refreshToken },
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

    it('should return 401 without an access token', async () => {
      const response = await request(app).post(ERoutes.LOGOUT);
      expect(response.status).toBe(401);
    });
  });
});
