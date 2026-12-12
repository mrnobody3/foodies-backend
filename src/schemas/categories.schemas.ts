import { z } from 'zod';

import { registry } from '../openapi.ts';
import { objectIdSchema } from './common.schemas.ts';

const CategorySchema = registry.register(
  'Category',
  z.object({
    id: objectIdSchema,
    name: z.string(),
    thumb: z.string().nullable(),
  }),
);

registry.registerPath({
  method: 'get',
  path: '/api/categories',
  tags: ['Categories'],
  summary: 'Get all categories',
  description: 'Returns all recipe categories sorted by name.',
  responses: {
    200: {
      description: 'List of categories',
      content: {
        'application/json': {
          schema: z.array(CategorySchema),
        },
      },
    },
    500: {
      description: 'Internal server error',
    },
  },
});
