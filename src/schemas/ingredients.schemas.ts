import { z } from 'zod';

import { registry } from '../openapi.ts';
import { objectIdSchema } from './common.schemas.ts';

const IngredientSchema = registry.register(
  'Ingredient',
  z.object({
    id: objectIdSchema,
    name: z.string(),
    img: z.string().nullable(),
  }),
);

registry.registerPath({
  method: 'get',
  path: '/api/ingredients',
  tags: ['Ingredients'],
  summary: 'Get all ingredients',
  description: 'Returns all recipe ingredients sorted by name.',
  responses: {
    200: {
      description: 'List of ingredients',
      content: {
        'application/json': {
          schema: z.array(IngredientSchema),
        },
      },
    },
    500: {
      description: 'Internal server error',
    },
  },
});
