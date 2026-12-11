import prisma from '../../prisma/client.ts';
import { Prisma } from '../../generated/prisma/client.ts';
import type { RecipeFiltersQuery } from '../schemas/recipes.schemas.ts';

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

export const listRecipes = async ({
  category,
  ingredient,
  area,
}: RecipeFiltersQuery) => {
  const where: Prisma.RecipeWhereInput = {
    categoryId: category,
    areaId: area,
    ...(ingredient && {
      ingredients: { some: { ingredientId: ingredient } },
    }),
  };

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
      }),
    ],
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );

  return { total, data };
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
