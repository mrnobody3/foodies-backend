import 'dotenv/config';
import { execSync } from 'node:child_process';

// Applies all migrations to the dedicated test database before running tests.
execSync('prisma migrate deploy', {
  env: {
    ...process.env,
    DATABASE_URL: process.env.TEST_DATABASE_URL,
  },
  stdio: 'inherit',
});
