import { describe, it, expect } from 'vitest';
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

const profileUrl = (userId: string) => `/api/users/${userId}`;

const follow = (followerId: string, followingId: string) =>
  prisma.follower.create({ data: { followerId, followingId } });

describe('GET /api/users/:userId', () => {
  it('returns the profile with recipes and followers counts', async () => {
    const viewer = await createUser('Viewer');
    const author = await createUser('Author');
    const fan = await createUser('Fan');
    const refs = await createRecipeRefs();
    await createRecipe(author.id, refs);
    await createRecipe(author.id, refs);
    await createRecipe(viewer.id, refs);
    await follow(fan.id, author.id);
    // Author's own subscriptions do not count as followers
    await follow(author.id, fan.id);

    const response = await request(app)
      .get(profileUrl(author.id))
      .set(await authHeader(viewer.id));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: author.id,
      name: 'Author',
      email: author.email,
      avatar: null,
      recipesCount: 2,
      followersCount: 1,
      isFollowing: false,
    });
  });

  it('shows whether the current user follows the profile', async () => {
    const viewer = await createUser('Viewer');
    const author = await createUser('Author');
    await follow(viewer.id, author.id);

    const response = await request(app)
      .get(profileUrl(author.id))
      .set(await authHeader(viewer.id));

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      followersCount: 1,
      isFollowing: true,
    });
  });

  it('returns own profile with isFollowing false', async () => {
    const user = await createUser();

    const response = await request(app)
      .get(profileUrl(user.id))
      .set(await authHeader(user.id));

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      id: user.id,
      recipesCount: 0,
      followersCount: 0,
      isFollowing: false,
    });
  });

  it('does not return private fields', async () => {
    const viewer = await createUser();
    const author = await createUser();

    const response = await request(app)
      .get(profileUrl(author.id))
      .set(await authHeader(viewer.id));

    expect(Object.keys(response.body as object).sort()).toEqual([
      'avatar',
      'email',
      'followersCount',
      'id',
      'isFollowing',
      'name',
      'recipesCount',
    ]);
  });

  it('returns 404 for a user that does not exist', async () => {
    const viewer = await createUser();

    const response = await request(app)
      .get(profileUrl(generateId()))
      .set(await authHeader(viewer.id));

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ message: 'User not found' });
  });

  it('returns 400 for an invalid user id', async () => {
    const viewer = await createUser();

    const response = await request(app)
      .get(profileUrl('not-an-id'))
      .set(await authHeader(viewer.id));

    expect(response.status).toBe(400);
  });

  it('returns 401 without a token', async () => {
    const user = await createUser();

    const response = await request(app).get(profileUrl(user.id));

    expect(response.status).toBe(401);
  });
});
