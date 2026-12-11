import { beforeEach, afterAll, beforeAll } from 'vitest';
import prisma from '../prisma/client.ts';
import { cleanDatabase } from './helpers/db.ts';

beforeAll(async () => {
  await prisma.$connect();
});

beforeEach(async () => {
  await cleanDatabase();
});

afterAll(async () => {
  await cleanDatabase();
  await prisma.$disconnect();
});
