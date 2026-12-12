import { describe, it, expect } from 'vitest';
import request from 'supertest';

import app from '../app.ts';
import prisma from '../prisma/client.ts';
import {
  authHeader,
  createRecipe,
  createRecipeRefs,
  createUser,
} from './helpers/fixtures.ts';

const currentUrl = '/api/users/current';

const follow = (followerId: string, followingId: string) =>
  prisma.follower.create({ data: { followerId, followingId } });

const addFavorite = (userId: string, recipeId: string) =>
  prisma.favorite.create({ data: { userId, recipeId } });

describe('GET /api/users/current', () => {
  it('returns the current user with all counts', async () => {
    const user = await createUser('Current');
    const other = await createUser('Other');
    const fan = await createUser('Fan');
    const refs = await createRecipeRefs();
    const ownRecipe = await createRecipe(user.id, refs);
    await createRecipe(user.id, refs);
    await createRecipe(user.id, refs);
    const otherRecipe = await createRecipe(other.id, refs);
    await addFavorite(user.id, ownRecipe.id);
    await addFavorite(user.id, otherRecipe.id);
    await addFavorite(other.id, ownRecipe.id);
    await follow(fan.id, user.id);
    await follow(other.id, user.id);
    await follow(user.id, other.id);

    const response = await request(app)
      .get(currentUrl)
      .set(await authHeader(user.id));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: user.id,
      name: 'Current',
      email: user.email,
      avatar: null,
      recipesCount: 3,
      favoritesCount: 2,
      followersCount: 2,
      followingCount: 1,
    });
  });

  it('returns zero counts for a new user', async () => {
    const user = await createUser();

    const response = await request(app)
      .get(currentUrl)
      .set(await authHeader(user.id));

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      id: user.id,
      recipesCount: 0,
      favoritesCount: 0,
      followersCount: 0,
      followingCount: 0,
    });
  });

  it('does not return private fields', async () => {
    const user = await createUser();

    const response = await request(app)
      .get(currentUrl)
      .set(await authHeader(user.id));

    expect(Object.keys(response.body as object).sort()).toEqual([
      'avatar',
      'email',
      'favoritesCount',
      'followersCount',
      'followingCount',
      'id',
      'name',
      'recipesCount',
    ]);
  });

  it('returns 401 without a token', async () => {
    const response = await request(app).get(currentUrl);

    expect(response.status).toBe(401);
  });

  it('returns 401 with an invalid token', async () => {
    const response = await request(app)
      .get(currentUrl)
      .set({ Authorization: 'Bearer invalid.token.value' });

    expect(response.status).toBe(401);
  });
});
