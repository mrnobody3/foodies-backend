import prisma from '../../prisma/client.ts';
import { Prisma } from '../../generated/prisma/client.ts';
import type {
  CreateRecipeBody,
  RecipeFiltersQuery,
} from '../schemas/recipes.schemas.ts';
import { HttpError } from '../helpers/HttpError.ts';
import { paginate, toSkipTake } from '../helpers/pagination.ts';
import { generateId } from '../helpers/generateId.ts';
import { assertValidImage } from '../helpers/assertValidImage.ts';
import {
  CLOUDINARY_FOLDERS,
  deleteImage,
  uploadImage,
  type UploadedImage,
} from '../helpers/cloudinary.ts';

// Fields of a recipe card in lists
const recipeCardSelect = {
  id: true,
  title: true,
  description: true,
  thumb: true,
  owner: { select: { id: true, name: true, avatar: true } },
} satisfies Prisma.RecipeSelect;

// Fields of the recipe page
const recipeDetailsSelect = {
  id: true,
  title: true,
  description: true,
  instructions: true,
  time: true,
  thumb: true,
  category: { select: { id: true, name: true } },
  area: { select: { id: true, name: true } },
  owner: { select: { id: true, name: true, avatar: true } },
  ingredients: {
    select: {
      measure: true,
      ingredient: { select: { id: true, name: true, img: true } },
    },
    orderBy: { ingredient: { name: 'asc' } },
  },
} satisfies Prisma.RecipeSelect;

type RecipeFilters = Pick<
  RecipeFiltersQuery,
  'category' | 'ingredient' | 'area'
>;

// Shared by the recipes list and the random recipe, so both filter the same way
const buildRecipeFiltersWhere = ({
  category,
  ingredient,
  area,
}: RecipeFilters): Prisma.RecipeWhereInput => ({
  categoryId: category,
  areaId: area,
  ...(ingredient && {
    ingredients: { some: { ingredientId: ingredient } },
  }),
});

export const listRecipes = async ({
  category,
  ingredient,
  area,
  page,
  limit,
}: RecipeFiltersQuery) => {
  const where = buildRecipeFiltersWhere({ category, ingredient, area });

  // One transaction with a single snapshot, so total always matches data
  // even if recipes are added or deleted between the two queries
  const [total, data] = await prisma.$transaction(
    [
      prisma.recipe.count({ where }),
      prisma.recipe.findMany({
        where,
        select: recipeCardSelect,
        // Stable order: by title, then by id for equal titles
        orderBy: [{ title: 'asc' }, { id: 'asc' }],
        ...toSkipTake({ page, limit }),
      }),
    ],
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );

  return paginate(data, total, { page, limit });
};

export const getRecipeById = async (id: string) => {
  const recipe = await prisma.recipe.findUnique({
    where: { id },
    select: recipeDetailsSelect,
  });

  if (!recipe) return null;

  // Flatten the join table: { measure, ingredient: {...} } -> { ...ingredient, measure }
  const { ingredients, ...rest } = recipe;

  return {
    ...rest,
    ingredients: ingredients.map(({ measure, ingredient }) => ({
      ...ingredient,
      measure,
    })),
  };
};

// Popular = added to favorites most often. If fewer recipes have likes than
// the limit, the list is filled with the newest recipes (stable order, so the
// response does not change between requests).
export const getPopularRecipes = async (limit: number) => {
  const top = await prisma.favorite.groupBy({
    by: ['recipeId'],
    _count: { recipeId: true },
    orderBy: [{ _count: { recipeId: 'desc' } }, { recipeId: 'asc' }],
    take: limit,
  });
  const topIds = top.map(({ recipeId }) => recipeId);

  const popular =
    topIds.length > 0
      ? await prisma.recipe.findMany({
          where: { id: { in: topIds } },
          select: recipeCardSelect,
        })
      : [];
  // findMany does not keep the order of "in", restore the popularity order
  popular.sort((a, b) => topIds.indexOf(a.id) - topIds.indexOf(b.id));

  const missing = limit - popular.length;
  const fillers =
    missing > 0
      ? await prisma.recipe.findMany({
          where: { id: { notIn: topIds } },
          select: recipeCardSelect,
          orderBy: [{ createdAt: 'desc' }, { title: 'asc' }, { id: 'asc' }],
          take: missing,
        })
      : [];

  return { data: [...popular, ...fillers] };
};

// ---------- Create ----------

const assertRecipeRefsExist = async ({
  category,
  area,
  ingredients,
}: CreateRecipeBody) => {
  const ingredientIds = ingredients.map(({ id }) => id);

  const [foundCategory, foundArea, ingredientsCount] = await Promise.all([
    prisma.category.findUnique({
      where: { id: category },
      select: { id: true },
    }),
    prisma.area.findUnique({ where: { id: area }, select: { id: true } }),
    prisma.ingredient.count({ where: { id: { in: ingredientIds } } }),
  ]);

  if (!foundCategory) throw new HttpError(400, 'Category not found');
  if (!foundArea) throw new HttpError(400, 'Area not found');
  if (ingredientsCount !== ingredientIds.length) {
    throw new HttpError(400, 'Some ingredients not found');
  }
};

export const createRecipe = async (
  ownerId: string,
  body: CreateRecipeBody,
  file?: Express.Multer.File,
) => {
  await assertRecipeRefsExist(body);
  if (file) await assertValidImage(file);

  const image: UploadedImage | null = file
    ? await uploadImage(file.buffer, CLOUDINARY_FOLDERS.recipes)
    : null;

  const { category, area, ingredients, ...fields } = body;
  const id = generateId();

  try {
    await prisma.recipe.create({
      data: {
        id,
        ...fields,
        thumb: image?.url ?? null,
        thumbId: image?.publicId ?? null,
        ownerId,
        categoryId: category,
        areaId: area,
        ingredients: {
          create: ingredients.map(({ id: ingredientId, measure }) => ({
            ingredientId,
            measure,
          })),
        },
      },
      select: { id: true },
    });
  } catch (error) {
    if (image) await deleteImage(image.publicId);
    throw error;
  }

  return getRecipeById(id);
};
/**
 * Deletes a recipe owned by `userId`.
 * recipe_ingredients and favorites rows are removed by the DB (ON DELETE
 * CASCADE); ingredients, categories, areas and the owner are kept
 * (Restrict / no relation). The Cloudinary photo is removed afterwards.
 */
export const deleteOwnRecipe = async (recipeId: string, userId: string) => {
  const recipe = await prisma.recipe.findUnique({
    where: { id: recipeId },
    select: { ownerId: true, thumbId: true },
  });

  if (!recipe) {
    throw new HttpError(404, 'Recipe not found');
  }

  if (recipe.ownerId !== userId) {
    throw new HttpError(403, 'You can delete only your own recipes');
  }

  // ownerId in the filter keeps the check and the delete atomic;
  // count 0 means the recipe was deleted by a concurrent request.
  const { count } = await prisma.recipe.deleteMany({
    where: { id: recipeId, ownerId: userId },
  });

  if (count === 0) {
    throw new HttpError(404, 'Recipe not found');
  }

  // Best effort: deleteImage logs and swallows Cloudinary errors,
  // the recipe itself is already deleted.
  if (recipe.thumbId) {
    await deleteImage(recipe.thumbId);
  }
};

// GET /recipes/random: "What should I cook today?"
// A random offset within the filtered recipes gives every recipe the same chance.
// Count and pick run in one RepeatableRead snapshot (as in listRecipes): a recipe
// deleted in between can't push the offset past the last row and cause a false 404.
export const getRandomRecipeId = async (filters: RecipeFilters) => {
  const where = buildRecipeFiltersWhere(filters);

  return prisma.$transaction(
    async (tx) => {
      const total = await tx.recipe.count({ where });

      if (total === 0) return null;

      return tx.recipe.findFirst({
        where,
        select: { id: true },
        orderBy: { id: 'asc' },
        skip: Math.floor(Math.random() * total),
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
};
