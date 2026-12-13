import { describe, expect, it } from 'vitest';
import request from 'supertest';

import app from '../app.ts';
import prisma from '../prisma/client.ts';
import { authHeader, createUser } from './helpers/fixtures.ts';

const followersUrl = (userId: string) => `/api/users/${userId}/followers`;

type UserCardsPage = {
  total: number;
  data: { id: string; isFollowing: boolean }[];
};

const follow = (followerId: string, followingId: string, createdAt?: Date) =>
  prisma.follower.create({ data: { followerId, followingId, createdAt } });

const minutesAgo = (minutes: number) =>
  new Date(Date.now() - minutes * 60 * 1000);

describe('GET /api/users/:userId/followers', () => {
  it('returns the followers, not the user, latest first', async () => {
    const user = await createUser('Current');
    const first = await createUser('First');
    const second = await createUser('Second');
    const followed = await createUser('Followed');
    await follow(first.id, user.id, minutesAgo(10));
    await follow(second.id, user.id, minutesAgo(5));
    await follow(user.id, followed.id);

    const response = await request(app)
      .get(followersUrl(user.id))
      .set(await authHeader(user.id));

    const body = response.body as UserCardsPage;
    expect(response.status).toBe(200);
    expect(body.total).toBe(2);
    expect(body.data.map(({ id }) => id)).toEqual([second.id, first.id]);
  });

  it('sets isFollowing only for followers the viewer follows', async () => {
    const viewer = await createUser();
    const user = await createUser();
    const known = await createUser();
    const stranger = await createUser();
    await follow(known.id, user.id, minutesAgo(10));
    await follow(stranger.id, user.id, minutesAgo(5));
    await follow(viewer.id, known.id);
    // The profile owner's own follows must not affect the viewer's flags
    await follow(user.id, stranger.id);

    const response = await request(app)
      .get(followersUrl(user.id))
      .set(await authHeader(viewer.id));

    expect(response.status).toBe(200);
    expect((response.body as UserCardsPage).data).toMatchObject([
      { id: stranger.id, isFollowing: false },
      { id: known.id, isFollowing: true },
    ]);
  });

  it('paginates without repeats when follow dates are equal', async () => {
    const user = await createUser();
    const createdAt = minutesAgo(5);
    const ids: string[] = [];
    for (let i = 0; i < 3; i += 1) {
      const fan = await createUser();
      await follow(fan.id, user.id, createdAt);
      ids.push(fan.id);
    }
    const headers = await authHeader(user.id);

    const seen: string[] = [];
    for (const page of [1, 2]) {
      const response = await request(app)
        .get(followersUrl(user.id))
        .query({ page, limit: 2 })
        .set(headers);

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ total: 3, page, totalPages: 2 });
      seen.push(...(response.body as UserCardsPage).data.map(({ id }) => id));
    }

    expect(seen).toEqual(ids.sort().reverse());
  });

  it('returns an empty page when there are no followers', async () => {
    const user = await createUser();

    const response = await request(app)
      .get(followersUrl(user.id))
      .set(await authHeader(user.id));

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ total: 0, data: [] });
  });

  it('rejects invalid pagination params and user IDs', async () => {
    const user = await createUser();
    const headers = await authHeader(user.id);

    const badLimit = await request(app)
      .get(followersUrl(user.id))
      .query({ limit: 0 })
      .set(headers);
    const badId = await request(app)
      .get(followersUrl('invalid-id'))
      .set(headers);

    expect(badLimit.status).toBe(400);
    expect(badId.status).toBe(400);
  });

  it('returns 401 without a token', async () => {
    const user = await createUser();

    const response = await request(app).get(followersUrl(user.id));

    expect(response.status).toBe(401);
  });
});
