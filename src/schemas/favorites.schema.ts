import { z } from 'zod';
import { registry } from '../openapi.ts';

export const FavoriteParamsSchema = z.object({
  recipeId: z.string().regex(/^[a-fA-F0-9]{24}$/, {
    message: 'Invalid recipe ID',
  }),
});

export const FavoritesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
});

export type FavoritesQuery = z.infer<typeof FavoritesQuerySchema>;

const FavoriteResponseSchema = registry.register(
  'FavoriteResponse',
  z.object({
    recipeId: z.string(),
    isFavorite: z.boolean(),
  }),
);

registry.registerPath({
  method: 'post',
  path: '/api/recipes/{recipeId}/favorites',
  tags: ['Recipes'],
  summary: 'Add recipe to favorites',
  security: [{ bearerAuth: [] }],
  request: {
    params: FavoriteParamsSchema,
  },
  responses: {
    201: {
      description: 'Recipe added to favorites',
      content: {
        'application/json': {
          schema: FavoriteResponseSchema,
        },
      },
    },
    200: {
      description: 'Recipe is already in favorites',
      content: {
        'application/json': {
          schema: FavoriteResponseSchema,
        },
      },
    },
    400: { description: 'Invalid recipe ID' },
    401: { description: 'Unauthorized' },
    404: { description: 'Recipe not found' },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/recipes/{recipeId}/favorites',
  tags: ['Recipes'],
  summary: 'Remove recipe from favorites',
  security: [{ bearerAuth: [] }],
  request: {
    params: FavoriteParamsSchema,
  },
  responses: {
    204: { description: 'Recipe is not in favorites' },
    400: { description: 'Invalid recipe ID' },
    401: { description: 'Unauthorized' },
    404: { description: 'Recipe not found' },
  },
});

const FavoriteRecipeSchema = registry.register(
  'FavoriteRecipe',
  z.object({
    id: z.string(),
    title: z.string(),
    description: z.string(),
    thumb: z.string().nullable(),
    owner: z.object({
      id: z.string(),
      name: z.string(),
      avatar: z.string().nullable(),
    }),
    isFavorite: z.literal(true),
  }),
);

const FavoritesListResponseSchema = registry.register(
  'FavoritesListResponse',
  z.object({
    total: z.number().int().nonnegative(),
    page: z.number().int().positive(),
    limit: z.number().int().positive(),
    totalPages: z.number().int().nonnegative(),
    data: z.array(FavoriteRecipeSchema),
  }),
);

registry.registerPath({
  method: 'get',
  path: '/api/recipes/favorites',
  tags: ['Recipes'],
  summary: 'Get current user favorites',
  security: [{ bearerAuth: [] }],
  request: {
    query: FavoritesQuerySchema,
  },
  responses: {
    200: {
      description: 'Paginated list of favorite recipes',
      content: {
        'application/json': {
          schema: FavoritesListResponseSchema,
        },
      },
    },
    400: {
      description: 'Invalid pagination parameters',
    },
    401: {
      description: 'Unauthorized',
    },
  },
});
