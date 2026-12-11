import { describe, it, expect } from 'vitest';
import request from 'supertest';

import app from '../app.ts';
import prisma from '../prisma/client.ts';
import { generateId } from '../src/helpers/generateId.ts';
import {
  authHeader,
  createRecipe,
  createRecipeRefs,
  createUser,
} from './helpers/fixtures.ts';

type RecipesPage = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  data: { id: string; title: string; description: string; thumb: unknown }[];
};

const recipesUrl = (userId: string) => `/api/users/${userId}/recipes`;

// Creates `count` recipes, "Recipe 1" being the oldest
const createRecipes = async (ownerId: string, count: number) => {
  const refs = await createRecipeRefs();
  const recipes = [];

  for (let i = 1; i <= count; i += 1) {
    const recipe = await createRecipe(ownerId, refs, { title: `Recipe ${i}` });
    recipes.push(
      await prisma.recipe.update({
        where: { id: recipe.id },
        data: { createdAt: new Date(Date.UTC(2026, 0, i)) },
      }),
    );
  }

  return recipes;
};

describe('GET /api/users/:userId/recipes', () => {
  it('returns own recipes, newest first, with default pagination', async () => {
    const user = await createUser();
    await createRecipes(user.id, 3);

    const response = await request(app)
      .get(recipesUrl(user.id))
      .set(await authHeader(user.id));
    const body = response.body as RecipesPage;

    expect(response.status).toBe(200);
    expect(body).toMatchObject({ total: 3, page: 1, limit: 9, totalPages: 1 });
    expect(body.data.map(({ title }) => title)).toEqual([
      'Recipe 3',
      'Recipe 2',
      'Recipe 1',
    ]);
    expect(Object.keys(body.data[0]).sort()).toEqual([
      'description',
      'id',
      'thumb',
      'title',
    ]);
  });

  it("returns another user's recipes only", async () => {
    const viewer = await createUser('Viewer');
    const author = await createUser('Author');
    await createRecipes(viewer.id, 2);
    const [authorRecipe] = await createRecipes(author.id, 1);

    const response = await request(app)
      .get(recipesUrl(author.id))
      .set(await authHeader(viewer.id));
    const body = response.body as RecipesPage;

    expect(response.status).toBe(200);
    expect(body.total).toBe(1);
    expect(body.data.map(({ id }) => id)).toEqual([authorRecipe.id]);
  });

  it('paginates with a stable order', async () => {
    const user = await createUser();
    await createRecipes(user.id, 5);
    const headers = await authHeader(user.id);

    const page1 = await request(app)
      .get(recipesUrl(user.id))
      .query({ page: 1, limit: 2 })
      .set(headers);
    const page3 = await request(app)
      .get(recipesUrl(user.id))
      .query({ page: 3, limit: 2 })
      .set(headers);

    expect(page1.body).toMatchObject({
      total: 5,
      page: 1,
      limit: 2,
      totalPages: 3,
    });
    expect((page1.body as RecipesPage).data.map(({ title }) => title)).toEqual([
      'Recipe 5',
      'Recipe 4',
    ]);
    expect((page3.body as RecipesPage).data.map(({ title }) => title)).toEqual([
      'Recipe 1',
    ]);
  });

  it('breaks ties of equal createdAt by id', async () => {
    const user = await createUser();
    const refs = await createRecipeRefs();
    const createdAt = new Date('2026-01-01T00:00:00Z');
    const ids = [];
    for (let i = 0; i < 3; i += 1) {
      const recipe = await createRecipe(user.id, refs);
      await prisma.recipe.update({
        where: { id: recipe.id },
        data: { createdAt },
      });
      ids.push(recipe.id);
    }
    const headers = await authHeader(user.id);

    const first = await request(app).get(recipesUrl(user.id)).set(headers);
    const second = await request(app).get(recipesUrl(user.id)).set(headers);
    const order = (first.body as RecipesPage).data.map(({ id }) => id);

    expect(order).toEqual([...ids].sort().reverse());
    expect((second.body as RecipesPage).data.map(({ id }) => id)).toEqual(
      order,
    );
  });

  it('returns an empty page past the last page', async () => {
    const user = await createUser();
    await createRecipes(user.id, 2);

    const response = await request(app)
      .get(recipesUrl(user.id))
      .query({ page: 5 })
      .set(await authHeader(user.id));

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ total: 2, page: 5, data: [] });
  });

  it('returns an empty list for a user without recipes', async () => {
    const user = await createUser();

    const response = await request(app)
      .get(recipesUrl(user.id))
      .set(await authHeader(user.id));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      total: 0,
      page: 1,
      limit: 9,
      totalPages: 0,
      data: [],
    });
  });

  it('does not return deleted recipes', async () => {
    const user = await createUser();
    const [oldest, newest] = await createRecipes(user.id, 2);
    await prisma.recipe.delete({ where: { id: oldest.id } });

    const response = await request(app)
      .get(recipesUrl(user.id))
      .set(await authHeader(user.id));
    const body = response.body as RecipesPage;

    expect(body.total).toBe(1);
    expect(body.data.map(({ id }) => id)).toEqual([newest.id]);
  });

  it('returns 404 for a user that does not exist', async () => {
    const viewer = await createUser();

    const response = await request(app)
      .get(recipesUrl(generateId()))
      .set(await authHeader(viewer.id));

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ message: 'User not found' });
  });

  it.each([
    ['an invalid user id', 'not-an-id', {}],
    ['page 0', null, { page: 0 }],
    ['a non-numeric page', null, { page: 'abc' }],
    ['limit over the maximum', null, { limit: 51 }],
  ])('returns 400 for %s', async (_case, userId, query) => {
    const viewer = await createUser();

    const response = await request(app)
      .get(recipesUrl(userId ?? viewer.id))
      .query(query)
      .set(await authHeader(viewer.id));

    expect(response.status).toBe(400);
  });

  it('returns 401 without a token', async () => {
    const user = await createUser();

    const response = await request(app).get(recipesUrl(user.id));

    expect(response.status).toBe(401);
  });
});
