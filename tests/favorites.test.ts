import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

import app from '../app.ts';
import prisma from '../prisma/client.ts';
import { generateId } from '../src/helpers/generateId.ts';
import { env } from '../src/config/env.ts';

const signAccessToken = (id: string) =>
  jwt.sign({ id, type: 'access' }, env.JWT_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  });

const favoriteRoute = (recipeId: string) =>
  `/api/recipes/${recipeId}/favorites`;

describe('Favorites API', () => {
  let userId: string;
  let otherUserId: string;
  let recipeId: string;
  let accessToken: string;

  beforeEach(async () => {
    const user = await prisma.user.create({
      data: {
        id: generateId(),
        name: 'Favorites Test User',
        email: 'favorites@test.com',
        password: 'test_password_hash',
      },
    });

    const otherUser = await prisma.user.create({
      data: {
        id: generateId(),
        name: 'Other User',
        email: 'other@test.com',
        password: 'test_password_hash',
      },
    });

    const category = await prisma.category.create({
      data: {
        id: generateId(),
        name: `Category-${generateId()}`,
      },
    });

    const area = await prisma.area.create({
      data: {
        id: generateId(),
        name: `Area-${generateId()}`,
      },
    });

    const recipe = await prisma.recipe.create({
      data: {
        id: generateId(),
        title: 'Test Recipe',
        description: 'Test description',
        instructions: 'Test instructions',
        time: 30,
        ownerId: otherUser.id,
        categoryId: category.id,
        areaId: area.id,
      },
    });

    userId = user.id;
    otherUserId = otherUser.id;
    recipeId = recipe.id;
    accessToken = signAccessToken(userId);
  });

  it('adds a recipe to favorites', async () => {
    const response = await request(app)
      .post(favoriteRoute(recipeId))
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      recipeId,
      isFavorite: true,
    });

    const favorite = await prisma.favorite.findUnique({
      where: {
        userId_recipeId: { userId, recipeId },
      },
    });

    expect(favorite).not.toBeNull();
  });

  it('does not create duplicate favorites', async () => {
    await prisma.favorite.create({
      data: { userId, recipeId },
    });

    const response = await request(app)
      .post(favoriteRoute(recipeId))
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(200);

    const count = await prisma.favorite.count({
      where: { userId, recipeId },
    });

    expect(count).toBe(1);
  });

  it('prevents duplicates during concurrent requests', async () => {
    const [first, second] = await Promise.all([
      request(app)
        .post(favoriteRoute(recipeId))
        .set('Authorization', `Bearer ${accessToken}`),

      request(app)
        .post(favoriteRoute(recipeId))
        .set('Authorization', `Bearer ${accessToken}`),
    ]);

    expect([first.status, second.status].sort()).toEqual([200, 201]);

    expect(
      await prisma.favorite.count({
        where: { userId, recipeId },
      }),
    ).toBe(1);
  });

  it('removes a recipe from favorites', async () => {
    await prisma.favorite.create({
      data: { userId, recipeId },
    });

    const response = await request(app)
      .delete(favoriteRoute(recipeId))
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(204);

    expect(
      await prisma.favorite.count({
        where: { userId, recipeId },
      }),
    ).toBe(0);
  });

  it('allows repeated removal without errors', async () => {
    await prisma.favorite.create({
      data: { userId, recipeId },
    });

    const first = await request(app)
      .delete(favoriteRoute(recipeId))
      .set('Authorization', `Bearer ${accessToken}`);

    const second = await request(app)
      .delete(favoriteRoute(recipeId))
      .set('Authorization', `Bearer ${accessToken}`);

    expect(first.status).toBe(204);
    expect(second.status).toBe(204);
  });

  it('does not remove another user’s favorite', async () => {
    await prisma.favorite.createMany({
      data: [
        { userId, recipeId },
        { userId: otherUserId, recipeId },
      ],
    });

    const response = await request(app)
      .delete(favoriteRoute(recipeId))
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(204);

    expect(
      await prisma.favorite.count({
        where: { userId, recipeId },
      }),
    ).toBe(0);

    expect(
      await prisma.favorite.count({
        where: { userId: otherUserId, recipeId },
      }),
    ).toBe(1);
  });

  it.each(['post', 'delete'] as const)(
    'returns 404 for a non-existent recipe: %s',
    async (method) => {
      const response = await request(app)
        [method](favoriteRoute(generateId()))
        .set('Authorization', `Bearer ${accessToken}`);

      expect(response.status).toBe(404);
    },
  );

  it.each(['post', 'delete'] as const)(
    'returns 400 for an invalid recipe ID: %s',
    async (method) => {
      const response = await request(app)
        [method](favoriteRoute('invalid-id'))
        .set('Authorization', `Bearer ${accessToken}`);

      expect(response.status).toBe(400);
    },
  );

  it.each(['post', 'delete'] as const)(
    'returns 401 without authorization: %s',
    async (method) => {
      const response = await request(app)[method](favoriteRoute(recipeId));

      expect(response.status).toBe(401);
    },
  );
});
