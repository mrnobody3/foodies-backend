import prisma from '../../prisma/client.ts';

export const getIngredients = async () => {
  return prisma.ingredient.findMany({
    select: {
      id: true,
      name: true,
      img: true,
    },
    orderBy: {
      name: 'asc',
    },
  });
};
