import { describe, it, expect } from 'vitest';
import request from 'supertest';

import app from '../app.ts';
import prisma from '../prisma/client.ts';
import { generateId } from '../src/helpers/generateId.ts';

describe('GET /api/categories', () => {
  it('returns all categories sorted by name without authorization', async () => {
    const dessert = {
      id: generateId(),
      name: 'Dessert',
      thumb: 'https://example.com/dessert.jpg',
      description: 'Sweet treats for every occasion.',
    };

    const beef = {
      id: generateId(),
      name: 'Beef',
      thumb: null,
      description: null,
    };

    await prisma.category.createMany({
      data: [dessert, beef],
    });

    const response = await request(app).get('/api/categories');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body).toEqual([beef, dessert]);
  });

  it('returns an empty array when no categories exist', async () => {
    const response = await request(app).get('/api/categories');

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });
});

describe('GET /api/areas', () => {
  it('returns all areas sorted by name without authorization', async () => {
    const ukrainian = {
      id: generateId(),
      name: 'Ukrainian',
    };

    const italian = {
      id: generateId(),
      name: 'Italian',
    };

    await prisma.area.createMany({
      data: [ukrainian, italian],
    });

    const response = await request(app).get('/api/areas');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body).toEqual([italian, ukrainian]);
  });

  it('returns an empty array when no areas exist', async () => {
    const response = await request(app).get('/api/areas');

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });
});
