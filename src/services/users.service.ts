import prisma from '../../prisma/client.ts';
import { Prisma } from '../../generated/prisma/client.ts';
import { HttpError } from '../helpers/HttpError.ts';
import { paginate, toSkipTake } from '../helpers/pagination.ts';
import type { PaginationQuery } from '../schemas/pagination.schemas.ts';

// Fields of a recipe in the profile list
const userRecipeSelect = {
  id: true,
  title: true,
  description: true,
  thumb: true,
} satisfies Prisma.RecipeSelect;

export const listUserRecipes = async (
  userId: string,
  pagination: PaginationQuery,
) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });

  if (!user) {
    throw new HttpError(404, 'User not found');
  }

  const where = { ownerId: userId } satisfies Prisma.RecipeWhereInput;

  // One snapshot (as in listRecipes), so total always matches data
  const [total, data] = await prisma.$transaction(
    [
      prisma.recipe.count({ where }),
      prisma.recipe.findMany({
        where,
        select: userRecipeSelect,
        // Stable order: newest first, id breaks ties
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        ...toSkipTake(pagination),
      }),
    ],
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );

  return paginate(data, total, pagination);
};
