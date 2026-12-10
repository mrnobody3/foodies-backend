import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';

import {
  AUTH_RATE_LIMIT,
  RATE_LIMIT_MESSAGE,
  createRateLimiter,
  strictLimiter,
} from '../src/middlewares/rateLimit.ts';

// A minimal app with the same limits as the auth router, but without the
// test-environment skip, so the limit actually applies.
const createTestApp = () => {
  const app = express();
  app.use(createRateLimiter(AUTH_RATE_LIMIT));
  app.post('/login', (_req, res) => {
    res.status(200).json({ ok: true });
  });
  return app;
};

describe('Rate limiter for auth routes', () => {
  it(`allows ${AUTH_RATE_LIMIT.limit} requests and returns 429 on the next one`, async () => {
    const app = createTestApp();

    for (let i = 0; i < AUTH_RATE_LIMIT.limit; i++) {
      const response = await request(app).post('/login');
      expect(response.status).toBe(200);
    }

    const blocked = await request(app).post('/login');

    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({ status: 429, message: RATE_LIMIT_MESSAGE });
  });

  it('uses a 15 minute window with a limit of 10 requests', () => {
    expect(AUTH_RATE_LIMIT).toEqual({ windowMs: 15 * 60 * 1000, limit: 10 });
  });

  it('sends rate limit headers with the remaining quota', async () => {
    const app = createTestApp();

    const response = await request(app).post('/login');

    expect(response.headers).toHaveProperty('ratelimit-policy');
    expect(response.headers.ratelimit).toContain(
      `r=${AUTH_RATE_LIMIT.limit - 1}`,
    );
  });

  it('is skipped in the test environment for the real auth router', async () => {
    const app = express();
    app.use(strictLimiter);
    app.post('/login', (_req, res) => {
      res.status(200).json({ ok: true });
    });

    for (let i = 0; i <= AUTH_RATE_LIMIT.limit; i++) {
      const response = await request(app).post('/login');
      expect(response.status).toBe(200);
    }
  });
});
