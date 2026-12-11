import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.ts';

export const RATE_LIMIT_MESSAGE = 'Too many requests, please try again later';

// Limit for auth routes: no more than 10 requests per IP per 15 minutes.
export const AUTH_RATE_LIMIT = {
  windowMs: 15 * 60 * 1000,
  limit: 10,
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
// the limiter itself is covered by tests/rateLimit.test.ts.
export const strictLimiter = createRateLimiter({
  ...AUTH_RATE_LIMIT,
  skip: () => env.NODE_ENV === 'test',
});
