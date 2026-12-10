import prisma from '../../prisma/client.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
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

  const [total, data] = await Promise.all([
    prisma.recipe.count({ where }),
    prisma.recipe.findMany({
      where,
      select: recipeCardSelect,
      // Stable order: by title, then by id for equal titles
      orderBy: [{ title: 'asc' }, { id: 'asc' }],
    }),
  ]);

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
