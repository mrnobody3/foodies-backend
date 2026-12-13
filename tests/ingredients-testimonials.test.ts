import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';

import app from '../app.ts';
import prisma from '../prisma/client.ts';
import { generateId } from '../src/helpers/generateId.ts';
import { createUser } from './helpers/fixtures.ts';

describe('GET /api/ingredients', () => {
  it('returns all ingredients sorted by name without authorization', async () => {
    const banana = {
      id: generateId(),
      name: 'Banana',
      img: 'https://example.com/banana.png',
    };

    const apple = {
      id: generateId(),
      name: 'Apple',
      img: null,
    };

    await prisma.ingredient.createMany({
      data: [
        { ...banana, desc: 'Banana description' },
        { ...apple, desc: 'Apple description' },
      ],
    });

    const response = await request(app).get('/api/ingredients');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body).toEqual([apple, banana]);
  });

  it('returns an empty array when no ingredients exist', async () => {
    const response = await request(app).get('/api/ingredients');

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it('returns HTTP 500 when the database query fails', async () => {
    const spy = vi
      .spyOn(prisma.ingredient, 'findMany')
      .mockRejectedValueOnce(new Error('Database unavailable'));

    try {
      const response = await request(app).get('/api/ingredients');

      expect(response.status).toBe(500);
      expect(response.body).toMatchObject({
        status: 500,
        message: 'Internal Server Error',
      });
    } finally {
      spy.mockRestore();
    }
  });
});

describe('GET /api/testimonials', () => {
  it('returns three latest testimonials with author names without authorization', async () => {
    const alice = await createUser('Alice');
    const bob = await createUser('Bob');

    const entries = [
      {
        id: generateId(),
        ownerId: alice.id,
        testimonial: 'First testimonial',
        createdAt: new Date('2026-01-01T10:00:00Z'),
      },
      {
        id: generateId(),
        ownerId: bob.id,
        testimonial: 'Second testimonial',
        createdAt: new Date('2026-01-02T10:00:00Z'),
      },
      {
        id: generateId(),
        ownerId: alice.id,
        testimonial: 'Third testimonial',
        createdAt: new Date('2026-01-03T10:00:00Z'),
      },
      {
        id: generateId(),
        ownerId: bob.id,
        testimonial: 'Fourth testimonial',
        createdAt: new Date('2026-01-04T10:00:00Z'),
      },
    ];

    await prisma.testimonial.createMany({
      data: entries,
    });

    const response = await request(app).get('/api/testimonials');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body).toHaveLength(3);

    expect(response.body).toEqual([
      {
        id: entries[3].id,
        name: bob.name,
        testimonial: entries[3].testimonial,
      },
      {
        id: entries[2].id,
        name: alice.name,
        testimonial: entries[2].testimonial,
      },
      {
        id: entries[1].id,
        name: bob.name,
        testimonial: entries[1].testimonial,
      },
    ]);
  });

  it('returns a stable order when creation dates are equal', async () => {
    const user = await createUser('Alice');
    const createdAt = new Date('2026-01-01T10:00:00Z');

    const ids = [generateId(), generateId()].sort();

    await prisma.testimonial.createMany({
      data: [
        {
          id: ids[1],
          ownerId: user.id,
          testimonial: 'Second',
          createdAt,
        },
        {
          id: ids[0],
          ownerId: user.id,
          testimonial: 'First',
          createdAt,
        },
      ],
    });

    const response = await request(app).get('/api/testimonials');

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      {
        id: ids[0],
        name: user.name,
        testimonial: 'First',
      },
      {
        id: ids[1],
        name: user.name,
        testimonial: 'Second',
      },
    ]);
  });

  it('returns an empty array when no testimonials exist', async () => {
    const response = await request(app).get('/api/testimonials');

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it('returns HTTP 500 when the database query fails', async () => {
    const spy = vi
      .spyOn(prisma.testimonial, 'findMany')
      .mockRejectedValueOnce(new Error('Database unavailable'));

    try {
      const response = await request(app).get('/api/testimonials');

      expect(response.status).toBe(500);
      expect(response.body).toMatchObject({
        status: 500,
        message: 'Internal Server Error',
      });
    } finally {
      spy.mockRestore();
    }
  });
});
