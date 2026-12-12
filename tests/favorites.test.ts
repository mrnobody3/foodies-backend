import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';

import app from '../app.ts';
import prisma from '../prisma/client.ts';
import { generateId } from '../src/helpers/generateId.ts';
import {
  authHeader,
  createRecipe,
  createRecipeRefs,
  createUser,
} from './helpers/fixtures.ts';

const favoriteRoute = (recipeId: string) =>
  `/api/recipes/${recipeId}/favorites`;

describe('Favorites API', () => {
  let userId: string;
  let otherUserId: string;
  let recipeId: string;
  let headers: Awaited<ReturnType<typeof authHeader>>;

  beforeEach(async () => {
    const user = await createUser('Favorites Test User');
    const otherUser = await createUser('Other User');
    const refs = await createRecipeRefs();

    const recipe = await createRecipe(otherUser.id, refs, {
      title: 'Test Recipe',
    });

    userId = user.id;
    otherUserId = otherUser.id;
    recipeId = recipe.id;

    headers = await authHeader(userId);
  });

  it('adds a recipe to favorites', async () => {
    const response = await request(app)
      .post(favoriteRoute(recipeId))
      .set(headers);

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
      .set(headers);

    expect(response.status).toBe(200);

    const count = await prisma.favorite.count({
      where: { userId, recipeId },
    });

    expect(count).toBe(1);
  });

  it('prevents duplicates during concurrent requests', async () => {
    const [first, second] = await Promise.all([
      request(app).post(favoriteRoute(recipeId)).set(headers),

      request(app).post(favoriteRoute(recipeId)).set(headers),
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
      .set(headers);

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
      .set(headers);

    const second = await request(app)
      .delete(favoriteRoute(recipeId))
      .set(headers);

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
      .set(headers);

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
        .set(headers);

      expect(response.status).toBe(404);
    },
  );

  it.each(['post', 'delete'] as const)(
    'returns 400 for an invalid recipe ID: %s',
    async (method) => {
      const response = await request(app)
        [method](favoriteRoute('invalid-id'))
        .set(headers);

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
