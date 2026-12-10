import 'dotenv/config';

export const env = {
  PORT: Number(process.env.PORT) || 3000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  CORS_ORIGIN: process.env.CORS_ORIGIN || '*',
  JWT_SECRET: process.env.JWT_SECRET || '',
  // Access token lifetime in seconds (default: 15 minutes)
  JWT_ACCESS_EXPIRES_IN: Number(process.env.JWT_ACCESS_EXPIRES_IN) || 15 * 60,
  // Refresh token lifetime in seconds (default: 7 days)
  JWT_REFRESH_EXPIRES_IN:
    Number(process.env.JWT_REFRESH_EXPIRES_IN) || 7 * 24 * 60 * 60,
};

export const isDev = env.NODE_ENV === 'development';
