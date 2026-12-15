import { afterEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';

import app from '../app.ts';
import {
  createRecipe,
  createRecipeRefs,
  createUser,
} from './helpers/fixtures.ts';

const URL = '/api/recipes/random';

// 3 recipes in `refs` + 1 recipe in `otherRefs` (another category / area / ingredient)
const seed = async () => {
  const owner = await createUser('Owner');
  const refs = await createRecipeRefs();
  const otherRefs = await createRecipeRefs();

  const alpha = await createRecipe(owner.id, refs, { title: 'Alpha' });
  const beta = await createRecipe(owner.id, refs, { title: 'Beta' });
  const gamma = await createRecipe(owner.id, refs, { title: 'Gamma' });
  const other = await createRecipe(owner.id, otherRefs, { title: 'Other' });

  return { otherRefs, ids: [alpha.id, beta.id, gamma.id, other.id], other };
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GET /api/recipes/random', () => {
  it('is public and returns only the id of an existing recipe', async () => {
    const { ids } = await seed();

    const response = await request(app).get(URL);

    expect(response.status).toBe(200);
    const body = response.body as { id: string };
    expect(Object.keys(body)).toEqual(['id']);
    expect(ids).toContain(body.id);
  });

  it('can return any recipe, from the first to the last', async () => {
    const { ids } = await seed();
    const sorted = [...ids].sort();
    const random = vi.spyOn(Math, 'random');

    random.mockReturnValue(0);
    const first = await request(app).get(URL);

    random.mockReturnValue(0.999);
    const last = await request(app).get(URL);

    expect(first.body).toEqual({ id: sorted[0] });
    expect(last.body).toEqual({ id: sorted[sorted.length - 1] });
  });

  it('applies the filters (category, area, ingredient)', async () => {
    const { otherRefs, other } = await seed();

    for (const query of [
      `?category=${otherRefs.category.id}`,
      `?area=${otherRefs.area.id}`,
      `?ingredient=${otherRefs.ingredient.id}`,
    ]) {
      const response = await request(app).get(`${URL}${query}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ id: other.id });
    }
  });

  it('returns 404 when no recipe matches', async () => {
    const response = await request(app).get(URL);

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      status: 404,
      message: 'No recipes match the filters',
    });
  });

  it('returns 400 for an invalid filter id', async () => {
    const response = await request(app).get(`${URL}?category=not-an-id`);

    expect(response.status).toBe(400);
  });
});
