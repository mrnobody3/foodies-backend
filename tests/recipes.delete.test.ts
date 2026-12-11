import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';

import app from '../app.ts';
import prisma from '../prisma/client.ts';
import { deleteImage } from '../src/helpers/cloudinary.ts';
import { generateId } from '../src/helpers/generateId.ts';
import {
  authHeader,
  createRecipe,
  createRecipeRefs,
  createUser,
} from './helpers/fixtures.ts';

// Never call the real Cloudinary API from tests
vi.mock('../src/helpers/cloudinary.ts', () => ({
  deleteImage: vi.fn(),
}));

const recipeUrl = (id: string) => `/api/recipes/${id}`;

describe('DELETE /api/recipes/:id', () => {
  beforeEach(() => {
    vi.mocked(deleteImage).mockClear();
  });

  it('deletes own recipe with its ingredients list and favorites', async () => {
    const owner = await createUser('Owner');
    const fan = await createUser('Fan');
    const refs = await createRecipeRefs();
    const recipe = await createRecipe(owner.id, refs, {
      thumbId: 'foodies/recipes/abc',
    });
    await prisma.favorite.create({
      data: { userId: fan.id, recipeId: recipe.id },
    });

    const response = await request(app)
      .delete(recipeUrl(recipe.id))
      .set(await authHeader(owner.id));

    expect(response.status).toBe(204);
    expect(response.body).toEqual({});

    // The recipe and rows that depend on it are gone
    expect(
      await prisma.recipe.findUnique({ where: { id: recipe.id } }),
    ).toBeNull();
    expect(
      await prisma.recipeIngredient.count({ where: { recipeId: recipe.id } }),
    ).toBe(0);
    expect(
      await prisma.favorite.count({ where: { recipeId: recipe.id } }),
    ).toBe(0);

    // Shared records are kept
    expect(await prisma.user.count()).toBe(2);
    expect(await prisma.ingredient.count()).toBe(1);
    expect(await prisma.category.count()).toBe(1);
    expect(await prisma.area.count()).toBe(1);

    // The photo is removed from Cloudinary
    expect(deleteImage).toHaveBeenCalledWith('foodies/recipes/abc');
  });

  it('does not call Cloudinary when the recipe has no photo', async () => {
    const owner = await createUser();
    const recipe = await createRecipe(owner.id, await createRecipeRefs());

    const response = await request(app)
      .delete(recipeUrl(recipe.id))
      .set(await authHeader(owner.id));

    expect(response.status).toBe(204);
    expect(deleteImage).not.toHaveBeenCalled();
  });

  it("returns 403 and keeps someone else's recipe", async () => {
    const owner = await createUser('Owner');
    const stranger = await createUser('Stranger');
    const recipe = await createRecipe(owner.id, await createRecipeRefs(), {
      thumbId: 'foodies/recipes/abc',
    });

    const response = await request(app)
      .delete(recipeUrl(recipe.id))
      .set(await authHeader(stranger.id));

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ status: 403 });
    expect(
      await prisma.recipe.findUnique({ where: { id: recipe.id } }),
    ).not.toBeNull();
    expect(
      await prisma.recipeIngredient.count({ where: { recipeId: recipe.id } }),
    ).toBe(1);
    expect(deleteImage).not.toHaveBeenCalled();
  });

  it('returns 404 for a recipe that does not exist', async () => {
    const user = await createUser();

    const response = await request(app)
      .delete(recipeUrl(generateId()))
      .set(await authHeader(user.id));

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      status: 404,
      message: 'Recipe not found',
    });
  });

  it('returns 404 when the recipe is deleted twice', async () => {
    const owner = await createUser();
    const recipe = await createRecipe(owner.id, await createRecipeRefs());
    const headers = await authHeader(owner.id);

    await request(app).delete(recipeUrl(recipe.id)).set(headers);
    const response = await request(app)
      .delete(recipeUrl(recipe.id))
      .set(headers);

    expect(response.status).toBe(404);
  });

  it('returns 400 for an invalid recipe id', async () => {
    const user = await createUser();

    const response = await request(app)
      .delete(recipeUrl('not-an-id'))
      .set(await authHeader(user.id));

    expect(response.status).toBe(400);
  });

  it('returns 401 without a token', async () => {
    const owner = await createUser();
    const recipe = await createRecipe(owner.id, await createRecipeRefs());

    const response = await request(app).delete(recipeUrl(recipe.id));

    expect(response.status).toBe(401);
    expect(
      await prisma.recipe.findUnique({ where: { id: recipe.id } }),
    ).not.toBeNull();
  });

  it('returns 401 with an invalid token', async () => {
    const response = await request(app)
      .delete(recipeUrl(generateId()))
      .set({ Authorization: 'Bearer invalid.token.value' });

    expect(response.status).toBe(401);
  });
});
