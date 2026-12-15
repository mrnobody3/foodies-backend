import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';

import app from '../app.ts';
import prisma from '../prisma/client.ts';
import { deleteImage, uploadImage } from '../src/helpers/cloudinary.ts';
import { generateId } from '../src/helpers/generateId.ts';
import {
  authHeader,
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

const ROUTE = '/api/recipes';
const PHOTO = {
  url: 'https://res.cloudinary.com/demo/image/upload/foodies/recipes/dish.jpg',
  publicId: 'foodies/recipes/dish',
};

type Refs = Awaited<ReturnType<typeof createRecipeRefs>>;

interface RecipeResponse {
  id: string;
  title: string;
  time: number;
  thumb: string | null;
  owner: { id: string };
  category: { id: string };
  area: { id: string };
  ingredients: { id: string; measure: string }[];
}

/** Valid form fields; pass overrides to break one */
const validFields = (refs: Refs, overrides: Record<string, string> = {}) => ({
  title: 'Salmon Avocado Salad',
  description: 'Fresh salad',
  instructions: 'Cut everything and mix.',
  time: '20',
  category: refs.category.id,
  area: refs.area.id,
  ingredients: JSON.stringify([{ id: refs.ingredient.id, measure: '200 g' }]),
  ...overrides,
});

/** POST /api/recipes  */
const postRecipe = async (
  userId: string,
  fields: Record<string, string>,
  file?: { buffer: Buffer; filename: string; contentType: string },
) => {
  const req = request(app)
    .post(ROUTE)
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

const jpegBuffer = await sharp({
  create: { width: 10, height: 10, channels: 3, background: 'red' },
})
  .jpeg()
  .toBuffer();

const jpeg = (buffer = jpegBuffer) => ({
  buffer,
  filename: 'dish.jpg',
  contentType: 'image/jpeg',
});

describe(`POST ${ROUTE}`, () => {
  beforeEach(() => {
    vi.mocked(uploadImage).mockReset().mockResolvedValue(PHOTO);
    vi.mocked(deleteImage).mockReset();
  });

  it('creates a recipe with a photo and saves all relations (201)', async () => {
    const user = await createUser();
    const refs = await createRecipeRefs();

    const response = await postRecipe(user.id, validFields(refs), jpeg());
    const body = response.body as RecipeResponse;

    expect(response.status).toBe(201);
    expect(body.id).toMatch(/^[a-f\d]{24}$/);
    expect(body).toMatchObject({
      title: 'Salmon Avocado Salad',
      time: 20,
      thumb: PHOTO.url,
      owner: { id: user.id },
      category: { id: refs.category.id },
      area: { id: refs.area.id },
      ingredients: [{ id: refs.ingredient.id, measure: '200 g' }],
    });
    expect(response.body).not.toHaveProperty('thumbId');
    expect(response.body).not.toHaveProperty('ownerId');

    const saved = await prisma.recipe.findUniqueOrThrow({
      where: { id: body.id },
      include: { ingredients: true },
    });
    expect(saved).toMatchObject({
      ownerId: user.id,
      categoryId: refs.category.id,
      areaId: refs.area.id,
      thumb: PHOTO.url,
      thumbId: PHOTO.publicId,
    });
    expect(saved.ingredients).toEqual([
      { recipeId: body.id, ingredientId: refs.ingredient.id, measure: '200 g' },
    ]);
    expect(uploadImage).toHaveBeenCalledWith(
      expect.any(Buffer),
      'foodies/recipes',
    );
  });

  it('creates a recipe without a photo (thumb is null)', async () => {
    const user = await createUser();
    const refs = await createRecipeRefs();

    const response = await postRecipe(user.id, validFields(refs));

    expect(response.status).toBe(201);
    expect((response.body as RecipeResponse).thumb).toBeNull();
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it('accepts a JSON body as well (ingredients as an array)', async () => {
    const user = await createUser();
    const refs = await createRecipeRefs();

    const response = await request(app)
      .post(ROUTE)
      .set(await authHeader(user.id))
      .send({
        ...validFields(refs),
        time: 15,
        ingredients: [{ id: refs.ingredient.id, measure: '1 pc' }],
      });

    expect(response.status).toBe(201);
  });

  it('returns 401 without a token and saves nothing', async () => {
    const refs = await createRecipeRefs();

    const response = await request(app).post(ROUTE).send(validFields(refs));

    expect(response.status).toBe(401);
    expect(await prisma.recipe.count()).toBe(0);
  });

  it('returns 401 with an invalid token', async () => {
    const response = await request(app)
      .post(ROUTE)
      .set('Authorization', 'Bearer not-a-token');

    expect(response.status).toBe(401);
  });

  it.each([
    ['title is too short', { title: 'S' }],
    ['description is longer than 200', { description: 'a'.repeat(201) }],
    ['instructions are longer than 1000', { instructions: 'a'.repeat(1001) }],
    ['time is not a number', { time: 'abc' }],
    ['time is 0', { time: '0' }],
    ['category is not an id', { category: 'beef' }],
    ['ingredients are not JSON', { ingredients: 'salmon' }],
    ['ingredients list is empty', { ingredients: '[]' }],
  ])('returns 400 when %s', async (_case, overrides) => {
    const user = await createUser();
    const refs = await createRecipeRefs();

    const response = await postRecipe(user.id, validFields(refs, overrides));

    expect(response.status).toBe(400);
    expect(await prisma.recipe.count()).toBe(0);
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it('returns 400 for duplicated ingredients', async () => {
    const user = await createUser();
    const refs = await createRecipeRefs();
    const { id } = refs.ingredient;

    const response = await postRecipe(
      user.id,
      validFields(refs, {
        ingredients: JSON.stringify([
          { id, measure: '1' },
          { id, measure: '2' },
        ]),
      }),
    );

    expect(response.status).toBe(400);
  });

  it.each([
    [
      'category',
      (refs: Refs) => ({ category: generateId(), area: refs.area.id }),
    ],
    [
      'area',
      (refs: Refs) => ({ category: refs.category.id, area: generateId() }),
    ],
  ])('returns 400 for an unknown %s', async (_case, pick) => {
    const user = await createUser();
    const refs = await createRecipeRefs();

    const response = await postRecipe(
      user.id,
      validFields(refs, pick(refs)),
      jpeg(),
    );

    expect(response.status).toBe(400);
    expect(await prisma.recipe.count()).toBe(0);
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it('returns 400 for an unknown ingredient', async () => {
    const user = await createUser();
    const refs = await createRecipeRefs();

    const response = await postRecipe(
      user.id,
      validFields(refs, {
        ingredients: JSON.stringify([
          { id: refs.ingredient.id, measure: '1' },
          { id: generateId(), measure: '2' },
        ]),
      }),
    );

    expect(response.status).toBe(400);
    expect(await prisma.recipe.count()).toBe(0);
  });

  it('returns 400 for a non-image file', async () => {
    const user = await createUser();
    const refs = await createRecipeRefs();

    const response = await postRecipe(user.id, validFields(refs), {
      buffer: Buffer.from('text'),
      filename: 'notes.txt',
      contentType: 'text/plain',
    });

    expect(response.status).toBe(400);
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it('returns 400 when the file content is not a real image', async () => {
    const user = await createUser();
    const refs = await createRecipeRefs();

    const response = await postRecipe(
      user.id,
      validFields(refs),
      jpeg(Buffer.from('not an image')),
    );

    expect(response.status).toBe(400);
    expect(await prisma.recipe.count()).toBe(0);
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it('returns 413 for a photo larger than 5 MB', async () => {
    const user = await createUser();
    const refs = await createRecipeRefs();

    const response = await postRecipe(
      user.id,
      validFields(refs),
      jpeg(Buffer.alloc(5 * 1024 * 1024 + 1, 1)),
    );

    expect(response.status).toBe(413);
    expect(await prisma.recipe.count()).toBe(0);
  });

  it('removes the uploaded photo if the recipe was not saved', async () => {
    const user = await createUser();
    const refs = await createRecipeRefs();
    vi.mocked(uploadImage).mockImplementationOnce(async () => {
      await prisma.user.delete({ where: { id: user.id } });
      return PHOTO;
    });

    const response = await postRecipe(user.id, validFields(refs), jpeg());

    expect(response.status).toBe(409);
    expect(deleteImage).toHaveBeenCalledWith(PHOTO.publicId);
    expect(await prisma.recipe.count()).toBe(0);
  });
});
