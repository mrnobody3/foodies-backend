import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';

import app from '../app.ts';
import prisma from '../prisma/client.ts';
import { deleteImage, uploadImage } from '../src/helpers/cloudinary.ts';
import { generateId } from '../src/helpers/generateId.ts';
import {
  authHeader,
  createRecipe,
  createRecipeRefs,
  createUser,
} from './helpers/fixtures.ts';

vi.mock('../src/helpers/cloudinary.ts', () => ({
  CLOUDINARY_FOLDERS: {
    recipes: 'foodies/recipes',
    avatars: 'foodies/avatars',
  },
  uploadImage: vi.fn(),
  deleteImage: vi.fn(),
}));

const recipeUrl = (id: string) => `/api/recipes/${id}`;
const PHOTO = {
  url: 'https://res.cloudinary.com/demo/image/upload/foodies/recipes/new.jpg',
  publicId: 'foodies/recipes/new',
};

interface RecipeResponse {
  id: string;
  title: string;
  description: string;
  time: number;
  thumb: string | null;
  owner: { id: string };
  category: { id: string };
  area: { id: string };
  ingredients: { id: string; measure: string }[];
}

const jpeg = (size = 100) => ({
  buffer: Buffer.alloc(size, 1),
  filename: 'dish.jpg',
  contentType: 'image/jpeg',
});

/** PATCH /api/recipes/:id as multipart/form-data */
const patchRecipe = async (
  userId: string,
  recipeId: string,
  fields: Record<string, string> = {},
  file?: { buffer: Buffer; filename: string; contentType: string },
) => {
  const req = request(app)
    .patch(recipeUrl(recipeId))
    .set(await authHeader(userId));

  for (const [key, value] of Object.entries(fields)) {
    void req.field(key, value);
  }
  if (file) {
    void req.attach('thumb', file.buffer, {
      filename: file.filename,
      contentType: file.contentType,
    });
  }

  return req;
};

describe('PATCH /api/recipes/:id', () => {
  beforeEach(() => {
    vi.mocked(uploadImage).mockReset().mockResolvedValue(PHOTO);
    vi.mocked(deleteImage).mockReset();
  });

  it('updates scalar fields of an own recipe (200)', async () => {
    const owner = await createUser('Owner');
    const refs = await createRecipeRefs();
    const recipe = await createRecipe(owner.id, refs);

    const response = await patchRecipe(owner.id, recipe.id, {
      title: 'Updated title',
      description: 'Updated description',
      time: '45',
    });
    const body = response.body as RecipeResponse;

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      id: recipe.id,
      title: 'Updated title',
      description: 'Updated description',
      time: 45,
      owner: { id: owner.id },
    });
    expect(response.body).not.toHaveProperty('thumbId');
    expect(response.body).not.toHaveProperty('ownerId');

    const saved = await prisma.recipe.findUniqueOrThrow({
      where: { id: recipe.id },
    });
    expect(saved).toMatchObject({
      title: 'Updated title',
      description: 'Updated description',
      time: 45,
    });
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it('moves the recipe to another category and area', async () => {
    const owner = await createUser();
    const recipe = await createRecipe(owner.id, await createRecipeRefs());
    const next = await createRecipeRefs();

    const response = await patchRecipe(owner.id, recipe.id, {
      category: next.category.id,
      area: next.area.id,
    });

    expect(response.status).toBe(200);
    const saved = await prisma.recipe.findUniqueOrThrow({
      where: { id: recipe.id },
    });
    expect(saved).toMatchObject({
      categoryId: next.category.id,
      areaId: next.area.id,
    });
  });

  it('replaces the whole ingredients list', async () => {
    const owner = await createUser();
    const refs = await createRecipeRefs();
    const recipe = await createRecipe(owner.id, refs);
    const extra = await prisma.ingredient.create({
      data: { id: generateId(), name: `Ingredient ${generateId()}` },
    });

    const response = await patchRecipe(owner.id, recipe.id, {
      ingredients: JSON.stringify([{ id: extra.id, measure: '2 pcs' }]),
    });
    const body = response.body as RecipeResponse;

    expect(response.status).toBe(200);
    expect(body.ingredients).toHaveLength(1);
    expect(body.ingredients[0]).toMatchObject({
      id: extra.id,
      measure: '2 pcs',
    });

    const rows = await prisma.recipeIngredient.findMany({
      where: { recipeId: recipe.id },
    });
    expect(rows).toEqual([
      { recipeId: recipe.id, ingredientId: extra.id, measure: '2 pcs' },
    ]);
  });

  it('replaces the photo and removes the old one from Cloudinary', async () => {
    const owner = await createUser();
    const recipe = await createRecipe(owner.id, await createRecipeRefs(), {
      thumb: 'https://res.cloudinary.com/demo/old.jpg',
      thumbId: 'foodies/recipes/old',
    });

    const response = await patchRecipe(owner.id, recipe.id, {}, jpeg());

    expect(response.status).toBe(200);
    expect((response.body as RecipeResponse).thumb).toBe(PHOTO.url);
    expect(uploadImage).toHaveBeenCalledWith(
      expect.any(Buffer),
      'foodies/recipes',
    );
    expect(deleteImage).toHaveBeenCalledWith('foodies/recipes/old');

    const saved = await prisma.recipe.findUniqueOrThrow({
      where: { id: recipe.id },
    });
    expect(saved).toMatchObject({ thumb: PHOTO.url, thumbId: PHOTO.publicId });
  });

  it('adds a photo when the recipe had none (no Cloudinary delete)', async () => {
    const owner = await createUser();
    const recipe = await createRecipe(owner.id, await createRecipeRefs());

    const response = await patchRecipe(owner.id, recipe.id, {}, jpeg());

    expect(response.status).toBe(200);
    expect((response.body as RecipeResponse).thumb).toBe(PHOTO.url);
    expect(uploadImage).toHaveBeenCalled();
    expect(deleteImage).not.toHaveBeenCalled();
  });

  it('leaves untouched fields unchanged on a partial update', async () => {
    const owner = await createUser();
    const refs = await createRecipeRefs();
    const recipe = await createRecipe(owner.id, refs, { title: 'Original' });

    await patchRecipe(owner.id, recipe.id, { title: 'Renamed' });

    const saved = await prisma.recipe.findUniqueOrThrow({
      where: { id: recipe.id },
      include: { ingredients: true },
    });
    expect(saved).toMatchObject({
      title: 'Renamed',
      description: 'Test description',
      instructions: 'Test instructions',
      time: 30,
      categoryId: refs.category.id,
      areaId: refs.area.id,
    });
    // Ingredients are kept when not sent
    expect(saved.ingredients).toEqual([
      {
        recipeId: recipe.id,
        ingredientId: refs.ingredient.id,
        measure: '100 g',
      },
    ]);
  });

  it('returns 400 when there is nothing to update', async () => {
    const owner = await createUser();
    const recipe = await createRecipe(owner.id, await createRecipeRefs());

    const response = await patchRecipe(owner.id, recipe.id);

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ message: 'Nothing to update' });
  });

  it.each([
    ['title is too short', { title: 'S' }],
    ['time is 0', { time: '0' }],
    ['category is not an id', { category: 'beef' }],
    ['ingredients list is empty', { ingredients: '[]' }],
  ])('returns 400 when %s', async (_case, overrides) => {
    const owner = await createUser();
    const recipe = await createRecipe(owner.id, await createRecipeRefs());

    const response = await patchRecipe(owner.id, recipe.id, overrides);

    expect(response.status).toBe(400);
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it('returns 400 for an unknown category', async () => {
    const owner = await createUser();
    const recipe = await createRecipe(owner.id, await createRecipeRefs());

    const response = await patchRecipe(owner.id, recipe.id, {
      category: generateId(),
    });

    expect(response.status).toBe(400);
  });

  it('returns 400 for an unknown ingredient', async () => {
    const owner = await createUser();
    const refs = await createRecipeRefs();
    const recipe = await createRecipe(owner.id, refs);

    const response = await patchRecipe(owner.id, recipe.id, {
      ingredients: JSON.stringify([{ id: generateId(), measure: '1' }]),
    });

    expect(response.status).toBe(400);
    // The original ingredients list is untouched
    expect(
      await prisma.recipeIngredient.count({ where: { recipeId: recipe.id } }),
    ).toBe(1);
  });

  it("returns 403 and keeps someone else's recipe unchanged", async () => {
    const owner = await createUser('Owner');
    const stranger = await createUser('Stranger');
    const recipe = await createRecipe(owner.id, await createRecipeRefs(), {
      title: 'Original',
    });

    const response = await patchRecipe(stranger.id, recipe.id, {
      title: 'Hacked',
    });

    expect(response.status).toBe(403);
    const saved = await prisma.recipe.findUniqueOrThrow({
      where: { id: recipe.id },
    });
    expect(saved.title).toBe('Original');
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it('returns 404 for a recipe that does not exist', async () => {
    const user = await createUser();

    const response = await patchRecipe(user.id, generateId(), {
      title: 'New title',
    });

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ message: 'Recipe not found' });
  });

  it('returns 400 for an invalid recipe id', async () => {
    const user = await createUser();

    const response = await patchRecipe(user.id, 'not-an-id', {
      title: 'New title',
    });

    expect(response.status).toBe(400);
  });

  it('returns 401 without a token', async () => {
    const owner = await createUser();
    const recipe = await createRecipe(owner.id, await createRecipeRefs(), {
      title: 'Original',
    });

    const response = await request(app)
      .patch(recipeUrl(recipe.id))
      .field('title', 'New title');

    expect(response.status).toBe(401);
    const saved = await prisma.recipe.findUniqueOrThrow({
      where: { id: recipe.id },
    });
    expect(saved.title).toBe('Original');
  });

  it('removes the uploaded photo if the update was rolled back', async () => {
    const owner = await createUser();
    const recipe = await createRecipe(owner.id, await createRecipeRefs());
    // Delete the recipe mid-flight, after the new photo is uploaded
    vi.mocked(uploadImage).mockImplementationOnce(async () => {
      await prisma.recipe.delete({ where: { id: recipe.id } });
      return PHOTO;
    });

    const response = await patchRecipe(owner.id, recipe.id, {}, jpeg());

    expect(response.status).toBe(404);
    expect(deleteImage).toHaveBeenCalledWith(PHOTO.publicId);
  });

  it('returns 409 and keeps both photos when the photo was replaced concurrently', async () => {
    const owner = await createUser();
    const recipe = await createRecipe(owner.id, await createRecipeRefs(), {
      thumb: 'https://res.cloudinary.com/demo/old.jpg',
      thumbId: 'foodies/recipes/old',
    });
    vi.mocked(uploadImage).mockImplementationOnce(async () => {
      await prisma.recipe.update({
        where: { id: recipe.id },
        data: {
          thumb: 'https://res.cloudinary.com/demo/other.jpg',
          thumbId: 'foodies/recipes/other',
        },
      });
      return PHOTO;
    });

    const response = await patchRecipe(owner.id, recipe.id, {}, jpeg());

    expect(response.status).toBe(409);
    expect(deleteImage).toHaveBeenCalledTimes(1);
    expect(deleteImage).toHaveBeenCalledWith(PHOTO.publicId);
    const saved = await prisma.recipe.findUniqueOrThrow({
      where: { id: recipe.id },
    });
    expect(saved.thumbId).toBe('foodies/recipes/other');
  });

  it('returns 404 for an ingredients-only update of a concurrently deleted recipe', async () => {
    const owner = await createUser();
    const refs = await createRecipeRefs();
    const recipe = await createRecipe(owner.id, refs);
    const original = prisma.$transaction.bind(prisma);
    const spy = vi
      .spyOn(prisma, '$transaction')
      .mockImplementationOnce(async (...args: Parameters<typeof original>) => {
        await prisma.recipe.delete({ where: { id: recipe.id } });
        return original(...args);
      });

    const response = await patchRecipe(owner.id, recipe.id, {
      ingredients: JSON.stringify([{ id: refs.ingredient.id, measure: '1' }]),
    });
    spy.mockRestore();

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ message: 'Recipe not found' });
  });
});
