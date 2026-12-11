import { defineConfig } from 'vitest/config';
import 'dotenv/config';

// Guard against running the suite against the dev/shared database: tests call
// cleanDatabase() which deletes all users/recipes/etc. `dotenv/config` has
// already loaded the real DATABASE_URL, so if TEST_DATABASE_URL is missing the
// workers would inherit it and wipe real data. Fail fast instead.
const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const testJwtSecret = process.env.TEST_JWT_SECRET;

if (!testDatabaseUrl || !testJwtSecret) {
  throw new Error(
    'TEST_DATABASE_URL and TEST_JWT_SECRET must be set to run the tests',
  );
}

if (testDatabaseUrl === process.env.DATABASE_URL) {
  throw new Error(
    'TEST_DATABASE_URL must differ from DATABASE_URL (the tests wipe the database)',
  );
}

export default defineConfig({
  test: {
    globals: true,
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: testJwtSecret,
      DATABASE_URL: testDatabaseUrl,
    },
    setupFiles: ['./tests/setup.ts'],
    fileParallelism: false,
    testTimeout: 30000,
  },
});
