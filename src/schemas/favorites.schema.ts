import { z } from 'zod';
import { registry } from '../openapi.ts';

export const FavoriteParamsSchema = z.object({
  recipeId: z.string().regex(/^[a-fA-F0-9]{24}$/, {
    message: 'Invalid recipe ID',
  }),
});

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
