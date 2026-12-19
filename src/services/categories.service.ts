import prisma from '../../prisma/client.ts';

export const getCategories = async () => {
  return prisma.category.findMany({
    select: {
      id: true,
      name: true,
      thumb: true,
      description: true,
    },
    orderBy: {
      name: 'asc',
    },
  });
};
