import prisma from '../../prisma/client.ts';
import { HttpError } from '../helpers/HttpError.ts';

const ensureRecipeExists = async (recipeId: string) => {
  const recipe = await prisma.recipe.findUnique({
    where: { id: recipeId },
    select: { id: true },
  });

  if (!recipe) {
    throw new HttpError(404, 'Recipe not found');
  }
};

export const addFavorite = async (userId: string, recipeId: string) => {
  await ensureRecipeExists(recipeId);

  const result = await prisma.favorite.createMany({
    data: { userId, recipeId },
    skipDuplicates: true,
  });

  return {
    recipeId,
    isFavorite: true,
    created: result.count === 1,
  };
};

export const removeFavorite = async (userId: string, recipeId: string) => {
  await ensureRecipeExists(recipeId);

  await prisma.favorite.deleteMany({
    where: { userId, recipeId },
  });
};
