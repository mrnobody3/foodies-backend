import prisma from '../../prisma/client.ts';
import { HttpError } from '../helpers/HttpError.ts';
import { paginate, toSkipTake } from '../helpers/pagination.ts';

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

export const listFavorites = async (
  userId: string,
  page: number,
  limit: number,
) => {
  const where = { userId };

  const [total, favorites] = await prisma.$transaction(
    [
      prisma.favorite.count({ where }),

      prisma.favorite.findMany({
        where,
        ...toSkipTake({ page, limit }),

        orderBy: [{ createdAt: 'desc' }, { recipeId: 'asc' }],

        select: {
          recipe: {
            select: {
              id: true,
              title: true,
              description: true,
              thumb: true,
              owner: {
                select: {
                  id: true,
                  name: true,
                  avatar: true,
                },
              },
            },
          },
        },
      }),
    ],
    {
      isolationLevel: 'RepeatableRead',
    },
  );

  const data = favorites.map(({ recipe }) => ({
    ...recipe,
    isFavorite: true,
  }));

  return paginate(data, total, { page, limit });
};

export const getFavoritesStatus = async (
  userId: string,
  recipeIds: string[],
): Promise<Record<string, boolean>> => {
  const uniqueIds = [...new Set(recipeIds)];

  const favorites = await prisma.favorite.findMany({
    where: {
      userId,
      recipeId: {
        in: uniqueIds,
      },
    },
    select: {
      recipeId: true,
    },
  });

  const favoriteIds = new Set(favorites.map(({ recipeId }) => recipeId));

  return Object.fromEntries(
    uniqueIds.map((recipeId) => [recipeId, favoriteIds.has(recipeId)]),
  );
};
