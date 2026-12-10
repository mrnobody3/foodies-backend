import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

import app from '../app.ts';
import prisma from '../prisma/client.ts';
import { generateId } from '../src/helpers/generateId.ts';
import { env } from '../src/config/env.ts';

const route = '/api/recipes/favorites';

describe('Favorites List API', () => {
  let userId: string;
  let otherUserId: string;
  let accessToken: string;
  let recipeIds: string[];

  beforeEach(async () => {
    const user = await prisma.user.create({
      data: {
        id: generateId(),
        name: 'Favorites List User',
        email: 'list@test.com',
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

    userId = user.id;
    otherUserId = otherUser.id;

    accessToken = jwt.sign({ id: userId, type: 'access' }, env.JWT_SECRET, {
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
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

    recipeIds = [];

    for (let i = 0; i < 5; i++) {
      const recipe = await prisma.recipe.create({
        data: {
          id: generateId(),
          title: `Recipe ${i + 1}`,
          description: 'Test description',
          instructions: 'Test instructions',
          time: 30,
          ownerId: otherUserId,
          categoryId: category.id,
          areaId: area.id,
        },
      });

      recipeIds.push(recipe.id);
    }
  });

  const addFavorites = async () => {
    await prisma.favorite.createMany({
      data: recipeIds.map((recipeId, index) => ({
        userId,
        recipeId,
        createdAt: new Date(2026, 0, index + 1),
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

    const response = await request(app)
      .get(route)
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      total: 1,
      page: 1,
      limit: 12,
      totalPages: 1,
      data: [
        {
          id: recipeIds[0],
          isFavorite: true,
        },
      ],
    });

    expect(response.body).not.toHaveProperty('data.0.owner.password');

    expect(response.body).not.toHaveProperty('data.0.owner.email');
  });

  it('returns the correct first page', async () => {
    await addFavorites();

    const response = await request(app)
      .get(route)
      .query({ page: 1, limit: 2 })
      .set('Authorization', `Bearer ${accessToken}`);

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
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(200);

    expect(response.body).toMatchObject({
      total: 5,
      page: 2,
      limit: 2,
      totalPages: 3,
      data: [{ id: recipeIds[2] }, { id: recipeIds[1] }],
    });
  });

  it('returns the remaining recipes on the last page', async () => {
    await addFavorites();

    const response = await request(app)
      .get(route)
      .query({ page: 3, limit: 2 })
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(200);

    expect(response.body).toMatchObject({
      total: 5,
      page: 3,
      limit: 2,
      totalPages: 3,
      data: [{ id: recipeIds[0] }],
    });
  });

  it('returns an empty list beyond the last page', async () => {
    await addFavorites();

    const response = await request(app)
      .get(route)
      .query({ page: 4, limit: 2 })
      .set('Authorization', `Bearer ${accessToken}`);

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
    const response = await request(app)
      .get(route)
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      total: 0,
      page: 1,
      limit: 12,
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
      .set('Authorization', `Bearer ${accessToken}`);

    expect(removed.status).toBe(204);

    const response = await request(app)
      .get(route)
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      total: 0,
      page: 1,
      limit: 12,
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
    { limit: 101 },
  ])('rejects invalid pagination: %j', async (query) => {
    const response = await request(app)
      .get(route)
      .query(query)
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(400);
  });

  it('rejects unauthorized requests', async () => {
    const response = await request(app).get(route);

    expect(response.status).toBe(401);
  });
});
