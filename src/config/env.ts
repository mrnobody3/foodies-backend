import 'dotenv/config';

// Express `trust proxy` setting. Controls how req.ip is derived behind reverse
// proxies, and therefore which X-Forwarded-For hops the rate limiter trusts.
//   unset / "false" -> no proxy (dev/local)
//   a number        -> trust that many hops (e.g. 1 behind Render/Nginx/Heroku)
//   "true"          -> trust all hops (avoid: allows X-Forwarded-For spoofing)
//   otherwise       -> passed through as-is (IP/subnet/preset like "loopback")
const parseTrustProxy = (
  value: string | undefined,
): boolean | number | string => {
  if (!value) return false;
  if (value === 'true') return true;
  if (value === 'false') return false;
  const hops = Number(value);
  return Number.isInteger(hops) && hops >= 0 ? hops : value;
};

// Parses a duration given in seconds. Unset falls back to the default; any
// other non-(positive-integer) value (e.g. "15m", "abc", "0", "-5") throws, so
// a misconfiguration is surfaced instead of silently using the default.
const parseSeconds = (
  value: string | undefined,
  fallback: number,
  name: string,
): number => {
  if (value === undefined || value === '') return fallback;
  const seconds = Number(value);
  if (!Number.isInteger(seconds) || seconds <= 0) {
    throw new Error(
      `${name} must be a positive integer number of seconds (got "${value}")`,
    );
  }
  return seconds;
};

export const env = {
  PORT: Number(process.env.PORT) || 3000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  CORS_ORIGIN: process.env.CORS_ORIGIN || '*',
  TRUST_PROXY: parseTrustProxy(process.env.TRUST_PROXY),
  JWT_SECRET: process.env.JWT_SECRET || '',
  // Access token lifetime in seconds (default: 15 minutes)
  JWT_ACCESS_EXPIRES_IN: parseSeconds(
    process.env.JWT_ACCESS_EXPIRES_IN,
    15 * 60,
    'JWT_ACCESS_EXPIRES_IN',
  ),
  // Refresh token lifetime in seconds (default: 7 days)
  JWT_REFRESH_EXPIRES_IN: parseSeconds(
    process.env.JWT_REFRESH_EXPIRES_IN,
    7 * 24 * 60 * 60,
    'JWT_REFRESH_EXPIRES_IN',
  ),

  // Cloudinary: recipe photos and avatars
  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || '',
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY || '',
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET || '',
};

// Fail fast on a missing secret so a misconfigured deployment does not boot
// and masquerade as bad client tokens on the auth routes.
if (!env.JWT_SECRET) {
  throw new Error(
    'JWT_SECRET is not set. Copy .env.example to .env and set a value.',
  );
}

export const isDev = env.NODE_ENV === 'development';
