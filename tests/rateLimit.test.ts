import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';

import {
  AUTH_RATE_LIMIT,
  RATE_LIMIT_MESSAGE,
  REFRESH_RATE_LIMIT,
  createRateLimiter,
  refreshLimiter,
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

describe('Rate limiter for /auth/refresh', () => {
  it('uses a 15 minute window with a limit of 100 requests', () => {
    expect(REFRESH_RATE_LIMIT).toEqual({
      windowMs: 15 * 60 * 1000,
      limit: 100,
    });
  });

  it('keeps a separate counter from the strict auth limiter', async () => {
    const app = express();
    app.post('/login', createRateLimiter(AUTH_RATE_LIMIT), (_req, res) => {
      res.status(200).json({ ok: true });
    });
    app.post('/refresh', createRateLimiter(REFRESH_RATE_LIMIT), (_req, res) => {
      res.status(200).json({ ok: true });
    });

    // Refreshing well past the strict limit must stay allowed...
    for (let i = 0; i <= AUTH_RATE_LIMIT.limit; i++) {
      const response = await request(app).post('/refresh');
      expect(response.status).toBe(200);
    }

    // ...and must not consume the login quota.
    const login = await request(app).post('/login');
    expect(login.status).toBe(200);
    expect(login.headers.ratelimit).toContain(`r=${AUTH_RATE_LIMIT.limit - 1}`);
  });

  it('returns 429 after the refresh limit is exhausted', async () => {
    const app = express();
    app.use(createRateLimiter(REFRESH_RATE_LIMIT));
    app.post('/refresh', (_req, res) => {
      res.status(200).json({ ok: true });
    });

    for (let i = 0; i < REFRESH_RATE_LIMIT.limit; i++) {
      const response = await request(app).post('/refresh');
      expect(response.status).toBe(200);
    }

    const blocked = await request(app).post('/refresh');
    expect(blocked.status).toBe(429);
  });

  it('is skipped in the test environment for the real auth router', async () => {
    const app = express();
    app.use(refreshLimiter);
    app.post('/refresh', (_req, res) => {
      res.status(200).json({ ok: true });
    });

    const response = await request(app).post('/refresh');
    expect(response.status).toBe(200);
    expect(response.headers).not.toHaveProperty('ratelimit');
  });
});
