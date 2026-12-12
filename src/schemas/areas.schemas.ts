import { z } from 'zod';

import { registry } from '../openapi.ts';
import { objectIdSchema } from './common.schemas.ts';

const AreaSchema = registry.register(
  'Area',
  z.object({
    id: objectIdSchema,
    name: z.string(),
  }),
);

registry.registerPath({
  method: 'get',
  path: '/api/areas',
  tags: ['Areas'],
  summary: 'Get all areas',
  description: 'Returns all recipe areas sorted by name.',
  responses: {
    200: {
      description: 'List of areas',
      content: {
        'application/json': {
          schema: z.array(AreaSchema),
        },
      },
    },
    500: {
      description: 'Internal server error',
    },
  },
});
