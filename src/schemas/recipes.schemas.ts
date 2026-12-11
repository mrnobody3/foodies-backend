import { z } from 'zod';
import { registry } from '../openapi.ts';

const objectId = z
  .string()
  .trim()
  .regex(/^[a-f\d]{24}$/i, 'Must be a 24-character hex id');

// An empty or whitespace-only value (?category=, ?category=%20) means "no filter"
const optionalObjectId = z.preprocess(
  (value) =>
    typeof value === 'string' && value.trim() === '' ? undefined : value,
  objectId.optional(),
);

export const recipeFiltersQuerySchema = z.object({
  category: optionalObjectId,
  ingredient: optionalObjectId,
  area: optionalObjectId,
});

export const recipeIdParamsSchema = z.object({
  id: objectId,
});

export type RecipeFiltersQuery = z.infer<typeof recipeFiltersQuerySchema>;
export type RecipeIdParams = z.infer<typeof recipeIdParamsSchema>;

// GET /recipes/popular?limit=4 (1..12, default 4 as in the design)
export const popularRecipesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(12).default(4),
});

export type PopularRecipesQuery = z.infer<typeof popularRecipesQuerySchema>;

registry.registerPath({
  method: 'delete',
  path: '/api/recipes/{id}',
  tags: ['Recipes'],
  summary: 'Delete own recipe',
  description:
    'Deletes a recipe of the current user together with its ingredients list and favorites. Only the author can delete a recipe.',
  security: [{ bearerAuth: [] }],
  request: { params: recipeIdParamsSchema },
  responses: {
    204: { description: 'Recipe deleted' },
    400: { description: 'Invalid recipe id' },
    401: { description: 'Not authorized' },
    403: { description: 'The recipe belongs to another user' },
    404: { description: 'Recipe not found' },
  },
});
