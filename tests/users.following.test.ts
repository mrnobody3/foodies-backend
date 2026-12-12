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

const followingUrl = (userId: string) => `/api/users/${userId}/following`;

type FollowingPage = {
  total: number;
  data: { id: string; recipesCount: number; recipes: unknown[] }[];
};

const follow = (followerId: string, followingId: string, createdAt?: Date) =>
  prisma.follower.create({ data: { followerId, followingId, createdAt } });

const minutesAgo = (minutes: number) =>
  new Date(Date.now() - minutes * 60 * 1000);

describe('GET /api/users/:userId/following', () => {
  it('returns followed users, latest followed first', async () => {
    const user = await createUser('Current');
    const first = await createUser('First');
    const second = await createUser('Second');
    const refs = await createRecipeRefs();
    await createRecipe(first.id, refs);
    await createRecipe(first.id, refs);
    await follow(user.id, first.id, minutesAgo(10));
    await follow(user.id, second.id, minutesAgo(5));

    const response = await request(app)
      .get(followingUrl(user.id))
      .set(await authHeader(user.id));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      total: 2,
      page: 1,
      limit: 9,
      totalPages: 1,
      data: [
        {
          id: second.id,
          name: 'Second',
          avatar: null,
          recipesCount: 0,
          recipes: [],
          isFollowing: true,
        },
        {
          id: first.id,
          name: 'First',
          avatar: null,
          recipesCount: 2,
          // Recipes without a photo are counted but not shown
          recipes: [],
          isFollowing: true,
        },
      ],
    });

    describe('Follow and unfollow users', () => {
      it('uses the body target when following and unfollowing', async () => {
        const user = await createUser();
        const target = await createUser();
        const headers = await authHeader(user.id);
        const body = { followedUserId: target.id };

        const followResponse = await request(app)
          .post(`/api/users/${user.id}/follow`)
          .set(headers)
          .send(body);

        expect(followResponse.status).toBe(201);
        expect(followResponse.body).toEqual({
          message: `Followed user ${target.id}`,
        });
        expect(
          await prisma.follower.findUnique({
            where: {
              followerId_followingId: {
                followerId: user.id,
                followingId: target.id,
              },
            },
          }),
        ).not.toBeNull();

        const unfollowResponse = await request(app)
          .delete(`/api/users/${user.id}/unfollow`)
          .set(headers)
          .send(body);

        expect(unfollowResponse.status).toBe(204);
        expect(await prisma.follower.count()).toBe(0);
      });

      it('returns 404 when the followed user does not exist', async () => {
        const user = await createUser();

        const response = await request(app)
          .post(`/api/users/${user.id}/follow`)
          .set(await authHeader(user.id))
          .send({ followedUserId: generateId() });

        expect(response.status).toBe(404);
        expect(await prisma.follower.count()).toBe(0);
      });

      it('preserves the conflict response for duplicate follows', async () => {
        const user = await createUser();
        const target = await createUser();
        await follow(user.id, target.id);

        const response = await request(app)
          .post(`/api/users/${user.id}/follow`)
          .set(await authHeader(user.id))
          .send({ followedUserId: target.id });

        expect(response.status).toBe(409);
        expect(await prisma.follower.count()).toBe(1);
      });

      it.each(['follow', 'unfollow'] as const)(
        'rejects %s on behalf of another user',
        async (action) => {
          const user = await createUser();
          const other = await createUser();
          const target = await createUser();
          const headers = await authHeader(user.id);
          const call =
            action === 'follow'
              ? request(app).post(`/api/users/${other.id}/follow`)
              : request(app).delete(`/api/users/${other.id}/unfollow`);

          const response = await call
            .set(headers)
            .send({ followedUserId: target.id });

          expect(response.status).toBe(403);
        },
      );

      it.each(['follow', 'unfollow'] as const)(
        'rejects %s for the authenticated user',
        async (action) => {
          const user = await createUser();
          const headers = await authHeader(user.id);
          const call =
            action === 'follow'
              ? request(app).post(`/api/users/${user.id}/follow`)
              : request(app).delete(`/api/users/${user.id}/unfollow`);

          const response = await call
            .set(headers)
            .send({ followedUserId: user.id });

          expect(response.status).toBe(400);
        },
      );
    });
  });

  it('returns up to 4 latest recipes with a photo', async () => {
    const user = await createUser();
    const chef = await createUser('Chef');
    const refs = await createRecipeRefs();
    const withPhoto = [];
    for (let i = 0; i < 5; i += 1) {
      const recipe = await createRecipe(chef.id, refs, {
        thumb: `https://example.com/${i}.jpg`,
      });
      await prisma.recipe.update({
        where: { id: recipe.id },
        data: { createdAt: minutesAgo(10 - i) },
      });
      withPhoto.push(recipe);
    }
    await createRecipe(chef.id, refs);
    await follow(user.id, chef.id);

    const response = await request(app)
      .get(followingUrl(user.id))
      .set(await authHeader(user.id));

    expect(response.status).toBe(200);
    const body = response.body as FollowingPage;
    expect(body.data[0].recipesCount).toBe(6);
    expect(body.data[0].recipes).toEqual(
      withPhoto
        .slice(1)
        .reverse()
        .map(({ id, thumb }) => ({ id, thumb })),
    );
  });

  it('paginates the list', async () => {
    const user = await createUser();
    const followed = [];
    for (let i = 0; i < 5; i += 1) {
      const other = await createUser(`User ${i}`);
      await follow(user.id, other.id, minutesAgo(10 - i));
      followed.push(other.id);
    }

    const response = await request(app)
      .get(followingUrl(user.id))
      .query({ page: 2, limit: 2 })
      .set(await authHeader(user.id));

    expect(response.status).toBe(200);
    const body = response.body as FollowingPage;
    expect(response.body).toMatchObject({
      total: 5,
      page: 2,
      limit: 2,
      totalPages: 3,
    });
    expect(body.data.map(({ id }) => id)).toEqual([followed[2], followed[1]]);
  });

  it('returns an empty list when the user follows nobody', async () => {
    const user = await createUser();
    const fan = await createUser();
    await follow(fan.id, user.id);

    const response = await request(app)
      .get(followingUrl(user.id))
      .set(await authHeader(user.id));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      total: 0,
      page: 1,
      limit: 9,
      totalPages: 0,
      data: [],
    });
  });

  it('returns the specified user’s following list to another user', async () => {
    const viewer = await createUser();
    const user = await createUser();
    const target = await createUser();
    await follow(user.id, target.id);

    const response = await request(app)
      .get(followingUrl(user.id))
      .set(await authHeader(viewer.id));

    expect(response.status).toBe(200);
    expect((response.body as FollowingPage).data.map(({ id }) => id)).toEqual([
      target.id,
    ]);
  });

  it('returns an empty page past the end', async () => {
    const user = await createUser();
    const other = await createUser();
    await follow(user.id, other.id);

    const response = await request(app)
      .get(followingUrl(user.id))
      .query({ page: 3 })
      .set(await authHeader(user.id));

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ total: 1, totalPages: 1, data: [] });
  });

  it('does not return a user after unfollow', async () => {
    const user = await createUser();
    const kept = await createUser();
    const removed = await createUser();
    await follow(user.id, kept.id);
    await follow(user.id, removed.id);
    await prisma.follower.delete({
      where: {
        followerId_followingId: {
          followerId: user.id,
          followingId: removed.id,
        },
      },
    });

    const response = await request(app)
      .get(followingUrl(user.id))
      .set(await authHeader(user.id));

    expect(response.status).toBe(200);
    const body = response.body as FollowingPage;
    expect(body.total).toBe(1);
    expect(body.data.map(({ id }) => id)).toEqual([kept.id]);
  });

  it('returns 400 for invalid pagination params', async () => {
    const user = await createUser();

    const response = await request(app)
      .get(followingUrl(user.id))
      .query({ limit: 0 })
      .set(await authHeader(user.id));

    expect(response.status).toBe(400);
  });

  it('returns 401 without a token', async () => {
    const user = await createUser();
    const response = await request(app).get(followingUrl(user.id));

    expect(response.status).toBe(401);
  });
});
