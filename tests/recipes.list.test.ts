import { describe, it, expect } from 'vitest';
import request from 'supertest';

import app from '../app.ts';
import {
  createRecipe,
  createRecipeRefs,
  createUser,
} from './helpers/fixtures.ts';

type RecipesPage = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  data: {
    id: string;
    title: string;
    owner: Record<string, unknown>;
  }[];
};

const URL = '/api/recipes';

// 5 recipes "Recipe 01".."Recipe 05" + 3 recipes "Other 1".."Other 3"
// in another category / area / with another ingredient
const seed = async () => {
  const owner = await createUser('Owner');
  const refs = await createRecipeRefs();
  const otherRefs = await createRecipeRefs();

  for (let i = 1; i <= 5; i += 1) {
    await createRecipe(owner.id, refs, { title: `Recipe 0${i}` });
  }
  for (let i = 1; i <= 3; i += 1) {
    await createRecipe(owner.id, otherRefs, { title: `Other ${i}` });
  }

  return { refs, otherRefs };
};

const getPage = async (query = '') => {
  const response = await request(app).get(`${URL}${query}`);
  return { status: response.status, body: response.body as RecipesPage };
};

describe('GET /api/recipes (pagination)', () => {
  it('is public and uses the default pagination', async () => {
    await seed();

    const { status, body } = await getPage();

    expect(status).toBe(200);
    expect(body).toMatchObject({ total: 8, page: 1, limit: 9, totalPages: 1 });
    expect(body.data).toHaveLength(8);
  });

  it('returns the requested page sorted by title', async () => {
    await seed();

    const { body } = await getPage('?page=2&limit=3');

    expect(body).toMatchObject({ total: 8, page: 2, limit: 3, totalPages: 3 });
    expect(body.data.map(({ title }) => title)).toEqual([
      'Recipe 01',
      'Recipe 02',
      'Recipe 03',
    ]);
  });

  it('returns a partial last page and an empty page after the last one', async () => {
    await seed();

    const last = await getPage('?page=3&limit=3');
    expect(last.body.data.map(({ title }) => title)).toEqual([
      'Recipe 04',
      'Recipe 05',
    ]);

    const after = await getPage('?page=4&limit=3');
    expect(after.status).toBe(200);
    expect(after.body).toMatchObject({ total: 8, page: 4, totalPages: 3 });
    expect(after.body.data).toEqual([]);
  });

  it('paginates filtered results (category, area, ingredient)', async () => {
    const { otherRefs } = await seed();

    for (const query of [
      `?category=${otherRefs.category.id}`,
      `?area=${otherRefs.area.id}`,
      `?ingredient=${otherRefs.ingredient.id}`,
    ]) {
      const { body } = await getPage(`${query}&limit=2`);

      expect(body).toMatchObject({ total: 3, limit: 2, totalPages: 2 });
      expect(body.data.map(({ title }) => title)).toEqual([
        'Other 1',
        'Other 2',
      ]);
    }
  });

  it('returns recipe cards without extra fields', async () => {
    await seed();

    const { body } = await getPage('?limit=1');

    expect(Object.keys(body.data[0]).sort()).toEqual([
      'description',
      'id',
      'owner',
      'thumb',
      'title',
    ]);
    expect(Object.keys(body.data[0].owner).sort()).toEqual([
      'avatar',
      'id',
      'name',
    ]);
  });

  it('rejects invalid pagination params with 400', async () => {
    for (const query of ['?page=0', '?page=abc', '?limit=0', '?limit=51']) {
      const { status } = await getPage(query);
      expect(status).toBe(400);
    }
  });
});
