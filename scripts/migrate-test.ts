import 'dotenv/config';
import { execSync } from 'node:child_process';

// Applies all migrations to the dedicated test database before running tests.
//
// Fail fast if TEST_DATABASE_URL is missing or points at the main database:
// otherwise `prisma migrate deploy` would fall back to .env's DATABASE_URL and
// apply migrations (e.g. destructive column drops) to the dev/shared database.
const url = process.env.TEST_DATABASE_URL;

if (!url || url === process.env.DATABASE_URL) {
  throw new Error('TEST_DATABASE_URL must be set and differ from DATABASE_URL');
}

execSync('prisma migrate deploy', {
  env: {
    ...process.env,
    DATABASE_URL: url,
  },
  stdio: 'inherit',
});
