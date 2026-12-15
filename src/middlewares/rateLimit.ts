import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.ts';

export const RATE_LIMIT_MESSAGE = 'Too many requests, please try again later';

// Limit for auth routes: no more than 10 requests per IP per 15 minutes.
export const AUTH_RATE_LIMIT = {
  windowMs: 15 * 60 * 1000,
  limit: 10,
};

// Softer limit for /auth/refresh: the client calls it on every page load,
// so sharing the strict auth limit would log users out after ~10 reloads.
export const REFRESH_RATE_LIMIT = {
  windowMs: 15 * 60 * 1000,
  limit: 100,
};

type RateLimiterOptions = {
  windowMs: number;
  limit: number;
  skip?: () => boolean;
};

export const createRateLimiter = ({
  windowMs,
  limit,
  skip,
}: RateLimiterOptions) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { status: 429, message: RATE_LIMIT_MESSAGE },
    ...(skip && { skip }),
  });

// Disabled in tests so integration tests of /auth are not rate limited;
// the limiters themselves are covered by tests/rateLimit.test.ts.
const skipInTests = () => env.NODE_ENV === 'test';

export const strictLimiter = createRateLimiter({
  ...AUTH_RATE_LIMIT,
  skip: skipInTests,
});

// Separate instance = separate counter, so refreshes don't eat into the
// login/register quota and vice versa.
export const refreshLimiter = createRateLimiter({
  ...REFRESH_RATE_LIMIT,
  skip: skipInTests,
});

// General limit for the whole /api: basic protection against request floods (DoS).
// Generous enough for normal browsing (~10 requests per page view).
export const API_RATE_LIMIT = {
  windowMs: 15 * 60 * 1000,
  limit: 500,
};

export const apiLimiter = createRateLimiter({
  ...API_RATE_LIMIT,
  skip: skipInTests,
});
