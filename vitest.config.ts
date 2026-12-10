import { defineConfig } from 'vitest/config';
import 'dotenv/config';

export default defineConfig({
  test: {
    globals: true,
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: process.env.TEST_JWT_SECRET,
      DATABASE_URL: process.env.TEST_DATABASE_URL,
    },
    setupFiles: ['./tests/setup.ts'],
    fileParallelism: false,
    testTimeout: 30000,
  },
});
