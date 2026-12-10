import { z } from 'zod';
import { registry } from '../openapi.ts';

const objectId = z
  .string()
  .trim()
  .regex(/^[a-f\d]{24}$/i, 'Must be a 24-character hex id');

export const recipeIdParamsSchema = z.object({
  id: objectId,
});

export type RecipeIdParams = z.infer<typeof recipeIdParamsSchema>;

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
