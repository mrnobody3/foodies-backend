import { z } from 'zod';
import { registry } from '../openapi.ts';
import { objectIdSchema } from './common.schemas.ts';
import {
  paginationQuerySchema,
  paginatedResponseSchema,
} from './pagination.schemas.ts';

export const FavoriteParamsSchema = z.object({
  recipeId: z.string().regex(/^[a-fA-F0-9]{24}$/, {
    message: 'Invalid recipe ID',
  }),
});

export const FavoritesQuerySchema = paginationQuerySchema.extend({
  page: paginationQuerySchema.shape.page.unwrap().max(100000).default(1),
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
  paginatedResponseSchema(FavoriteRecipeSchema),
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

export const FavoritesStatusBodySchema = z.object({
  recipeIds: z.array(objectIdSchema).min(1).max(100),
});

export type FavoritesStatusBody = z.infer<typeof FavoritesStatusBodySchema>;

const FavoritesStatusResponseSchema = registry.register(
  'FavoritesStatusResponse',
  z.record(z.string(), z.boolean()),
);

registry.registerPath({
  method: 'post',
  path: '/api/recipes/favorites/status',
  tags: ['Recipes'],
  summary: 'Get favorite statuses for multiple recipes',
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      required: true,
      content: {
        'application/json': {
          schema: FavoritesStatusBodySchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Favorite status for each requested recipe',
      content: {
        'application/json': {
          schema: FavoritesStatusResponseSchema,
        },
      },
    },
    400: { description: 'Invalid recipe IDs' },
    401: { description: 'Unauthorized' },
  },
});
