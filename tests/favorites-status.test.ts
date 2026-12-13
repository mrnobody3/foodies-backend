import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';

import app from '../app.ts';
import prisma from '../prisma/client.ts';
import { generateId } from '../src/helpers/generateId.ts';
import {
  createUser,
  authHeader,
  createRecipeRefs,
  createRecipe,
} from './helpers/fixtures.ts';

const route = '/api/recipes/favorites/status';

describe('Favorites Status API', () => {
  let userId: string;
  let otherUserId: string;
  let recipeIds: string[];
  let headers: Awaited<ReturnType<typeof authHeader>>;

  beforeEach(async () => {
    const user = await createUser();
    const otherUser = await createUser();
    const refs = await createRecipeRefs();

    userId = user.id;
    otherUserId = otherUser.id;
    headers = await authHeader(userId);

    const recipes = await Promise.all([
      createRecipe(otherUserId, refs),
      createRecipe(otherUserId, refs),
      createRecipe(otherUserId, refs),
    ]);

    recipeIds = recipes.map((recipe) => recipe.id);
  });

  it('returns the correct favorite status for each recipe', async () => {
    await prisma.favorite.create({
      data: { userId, recipeId: recipeIds[0] },
    });

    const response = await request(app)
      .post(route)
      .set(headers)
      .send({ recipeIds });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      [recipeIds[0]]: true,
      [recipeIds[1]]: false,
      [recipeIds[2]]: false,
    });
  });

  it('does not expose another user’s favorite status', async () => {
    await prisma.favorite.create({
      data: {
        userId: otherUserId,
        recipeId: recipeIds[0],
      },
    });

    const response = await request(app)
      .post(route)
      .set(headers)
      .send({ recipeIds });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      [recipeIds[0]]: false,
      [recipeIds[1]]: false,
      [recipeIds[2]]: false,
    });
  });

  it('returns false when the user has no favorites', async () => {
    const response = await request(app)
      .post(route)
      .set(headers)
      .send({ recipeIds });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      [recipeIds[0]]: false,
      [recipeIds[1]]: false,
      [recipeIds[2]]: false,
    });
  });

  it('handles duplicate recipe IDs', async () => {
    await prisma.favorite.create({
      data: { userId, recipeId: recipeIds[0] },
    });

    const response = await request(app)
      .post(route)
      .set(headers)
      .send({
        recipeIds: [recipeIds[0], recipeIds[0], recipeIds[1]],
      });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      [recipeIds[0]]: true,
      [recipeIds[1]]: false,
    });
  });

  it('returns false for a non-existent recipe', async () => {
    const unknownId = generateId();

    const response = await request(app)
      .post(route)
      .set(headers)
      .send({ recipeIds: [unknownId] });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      [unknownId]: false,
    });
  });

  it('reflects changes after adding and removing a favorite', async () => {
    const recipeId = recipeIds[0];
    const favoriteRoute = `/api/recipes/${recipeId}/favorites`;

    const added = await request(app).post(favoriteRoute).set(headers);

    expect(added.status).toBe(201);

    const active = await request(app)
      .post(route)
      .set(headers)
      .send({ recipeIds: [recipeId] });

    expect(active.status).toBe(200);
    expect(active.body).toEqual({ [recipeId]: true });

    const removed = await request(app).delete(favoriteRoute).set(headers);

    expect(removed.status).toBe(204);

    const inactive = await request(app)
      .post(route)
      .set(headers)
      .send({ recipeIds: [recipeId] });

    expect(inactive.status).toBe(200);
    expect(inactive.body).toEqual({ [recipeId]: false });
  });

  it('accepts a batch of 100 recipe IDs', async () => {
    const ids = Array.from({ length: 100 }, () => generateId());

    const response = await request(app)
      .post(route)
      .set(headers)
      .send({ recipeIds: ids });

    expect(response.status).toBe(200);
    expect(response.body).toEqual(
      Object.fromEntries(ids.map((id) => [id, false])),
    );
  });

  it.each([
    {},
    { recipeIds: [] },
    { recipeIds: null },
    { recipeIds: 'invalid' },
    { recipeIds: ['invalid-id'] },
    { recipeIds: [123] },
    { recipeIds: Array.from({ length: 101 }, () => generateId()) },
  ])('rejects invalid request body: %j', async (body) => {
    const response = await request(app).post(route).set(headers).send(body);

    expect(response.status).toBe(400);
  });

  it('rejects unauthorized requests', async () => {
    const response = await request(app).post(route).send({ recipeIds });

    expect(response.status).toBe(401);
  });
});
