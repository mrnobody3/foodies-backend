import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';

import app from '../app.ts';
import prisma from '../prisma/client.ts';
import {
  createUser,
  authHeader,
  createRecipeRefs,
  createRecipe,
} from './helpers/fixtures.ts';

const route = '/api/recipes/favorites';

describe('Favorites List API', () => {
  let userId: string;
  let otherUserId: string;
  let headers: Awaited<ReturnType<typeof authHeader>>;
  let recipeIds: string[];

  beforeEach(async () => {
    const user = await createUser('Favorites List User');
    const otherUser = await createUser('Other User');

    userId = user.id;
    otherUserId = otherUser.id;

    headers = await authHeader(userId);

    const refs = await createRecipeRefs();

    const recipes = await Promise.all(
      Array.from({ length: 5 }, (_, index) =>
        createRecipe(otherUserId, refs, {
          title: `Recipe ${index + 1}`,
        }),
      ),
    );

    recipeIds = recipes.map(({ id }) => id);
  });

  const addFavorites = async () => {
    await prisma.favorite.createMany({
      data: recipeIds.map((recipeId, index) => ({
        userId,
        recipeId,
        createdAt: new Date(Date.UTC(2026, 0, index + 1)),
      })),
    });
  };

  it('returns only current user favorites', async () => {
    await prisma.favorite.createMany({
      data: [
        { userId, recipeId: recipeIds[0] },
        { userId: otherUserId, recipeId: recipeIds[1] },
      ],
    });

    const response = await request(app).get(route).set(headers);

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      total: 1,
      page: 1,
      limit: 9,
      totalPages: 1,
      data: [
        {
          id: recipeIds[0],
          title: 'Recipe 1',
          description: 'Test description',
          thumb: null,
          owner: {
            id: otherUserId,
            name: 'Other User',
            avatar: null,
          },
          isFavorite: true,
        },
      ],
    });
  });

  it('returns the correct first page', async () => {
    await addFavorites();

    const response = await request(app)
      .get(route)
      .query({ page: 1, limit: 2 })
      .set(headers);

    expect(response.status).toBe(200);

    expect(response.body).toMatchObject({
      total: 5,
      page: 1,
      limit: 2,
      totalPages: 3,
      data: [
        { id: recipeIds[4], isFavorite: true },
        { id: recipeIds[3], isFavorite: true },
      ],
    });
  });

  it('returns the correct second page', async () => {
    await addFavorites();

    const response = await request(app)
      .get(route)
      .query({ page: 2, limit: 2 })
      .set(headers);

    expect(response.status).toBe(200);

    expect(response.body).toMatchObject({
      total: 5,
      page: 2,
      limit: 2,
      totalPages: 3,
      data: [
        { id: recipeIds[2], isFavorite: true },
        { id: recipeIds[1], isFavorite: true },
      ],
    });
  });

  it('returns the remaining recipes on the last page', async () => {
    await addFavorites();

    const response = await request(app)
      .get(route)
      .query({ page: 3, limit: 2 })
      .set(headers);

    expect(response.status).toBe(200);

    expect(response.body).toMatchObject({
      total: 5,
      page: 3,
      limit: 2,
      totalPages: 3,
      data: [{ id: recipeIds[0], isFavorite: true }],
    });
  });

  it('returns an empty list beyond the last page', async () => {
    await addFavorites();

    const response = await request(app)
      .get(route)
      .query({ page: 4, limit: 2 })
      .set(headers);

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      total: 5,
      page: 4,
      limit: 2,
      totalPages: 3,
      data: [],
    });
  });

  it('returns an empty list when no favorites exist', async () => {
    const response = await request(app).get(route).set(headers);

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      total: 0,
      page: 1,
      limit: 9,
      totalPages: 0,
      data: [],
    });
  });

  it('does not return removed favorites', async () => {
    await prisma.favorite.create({
      data: {
        userId,
        recipeId: recipeIds[0],
      },
    });

    const removed = await request(app)
      .delete(`/api/recipes/${recipeIds[0]}/favorites`)
      .set(headers);

    expect(removed.status).toBe(204);

    const response = await request(app).get(route).set(headers);

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      total: 0,
      page: 1,
      limit: 9,
      totalPages: 0,
      data: [],
    });
  });

  it('sorts favorites with identical dates by recipe ID', async () => {
    const createdAt = new Date(Date.UTC(2026, 0, 1));
    const sortedIds = [...recipeIds].sort();

    await prisma.favorite.createMany({
      data: [...sortedIds].reverse().map((recipeId) => ({
        userId,
        recipeId,
        createdAt,
      })),
    });

    const response = await request(app).get(route).set(headers);

    expect(response.status).toBe(200);

    expect(response.body).toMatchObject({
      total: 5,
      page: 1,
      limit: 9,
      totalPages: 1,
      data: sortedIds.map((id) => ({
        id,
        isFavorite: true,
      })),
    });
  });

  it.each([
    { page: 1, limit: 1 },
    { page: 100000, limit: 50 },
  ])('accepts valid pagination boundaries: %j', async (query) => {
    const response = await request(app).get(route).query(query).set(headers);

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      total: 0,
      page: query.page,
      limit: query.limit,
      totalPages: 0,
      data: [],
    });
  });

  it.each([
    { page: 0 },
    { page: -1 },
    { page: 1.5 },
    { page: 'abc' },
    { page: 100001 },
    { limit: 0 },
    { limit: -1 },
    { limit: 1.5 },
    { limit: 'abc' },
    { limit: 51 },
  ])('rejects invalid pagination: %j', async (query) => {
    const response = await request(app).get(route).query(query).set(headers);

    expect(response.status).toBe(400);
  });

  it('rejects unauthorized requests', async () => {
    const response = await request(app).get(route);

    expect(response.status).toBe(401);
  });
});
