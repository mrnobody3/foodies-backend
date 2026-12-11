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
