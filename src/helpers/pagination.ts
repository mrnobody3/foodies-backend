import type { PaginationQuery } from '../schemas/pagination.schemas.ts';

// Prisma skip/take for a page
export const toSkipTake = ({ page, limit }: PaginationQuery) => ({
  skip: (page - 1) * limit,
  take: limit,
});

export const paginate = <T>(
  data: T[],
  total: number,
  { page, limit }: PaginationQuery,
) => ({
  total,
  page,
  limit,
  totalPages: Math.ceil(total / limit),
  data,
});
