import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';

import app from '../app.ts';
import {
  API_RATE_LIMIT,
  apiLimiter,
  createRateLimiter,
} from '../src/middlewares/rateLimit.ts';

describe('Security headers (helmet)', () => {
  it('sets protective headers and hides the framework', async () => {
    const response = await request(app).get('/api/health');

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(response.headers['content-security-policy']).toBeDefined();
    expect(response.headers).not.toHaveProperty('x-powered-by');
  });

  it('keeps Swagger UI available', async () => {
    const response = await request(app).get('/api-docs/');

    expect(response.status).toBe(200);
    expect(response.text).toContain('swagger-ui');
  });
});

describe('Request body size limit', () => {
  it('rejects JSON bodies larger than 100kb with 413', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send(
        JSON.stringify({
          email: 'john@mail.com',
          password: 'x'.repeat(110 * 1024),
        }),
      );

    expect(response.status).toBe(413);
    expect(response.body).toMatchObject({
      status: 413,
      message: 'Request body is too large',
    });
  });
});

describe('General API rate limiter', () => {
  it('uses a 15 minute window with a limit of 500 requests', () => {
    expect(API_RATE_LIMIT).toEqual({ windowMs: 15 * 60 * 1000, limit: 500 });
  });

  it('returns 429 once the limit is exhausted', async () => {
    const limited = express();
    limited.use(createRateLimiter({ windowMs: 60_000, limit: 3 }));
    limited.get('/ping', (_req, res) => {
      res.json({ ok: true });
    });

    for (let i = 0; i < 3; i++) {
      const response = await request(limited).get('/ping');
      expect(response.status).toBe(200);
    }

    const blocked = await request(limited).get('/ping');
    expect(blocked.status).toBe(429);
  });

  it('is skipped in the test environment for the real /api router', async () => {
    const skipped = express();
    skipped.use(apiLimiter);
    skipped.get('/ping', (_req, res) => {
      res.json({ ok: true });
    });

    const response = await request(skipped).get('/ping');

    expect(response.status).toBe(200);
    expect(response.headers).not.toHaveProperty('ratelimit');
  });
});
