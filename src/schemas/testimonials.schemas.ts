import { z } from 'zod';

import { registry } from '../openapi.ts';
import { objectIdSchema } from './common.schemas.ts';

const TestimonialSchema = registry.register(
  'Testimonial',
  z.object({
    id: objectIdSchema,
    name: z.string(),
    testimonial: z.string(),
  }),
);

registry.registerPath({
  method: 'get',
  path: '/api/testimonials',
  tags: ['Testimonials'],
  summary: 'Get latest testimonials',
  description: 'Returns up to three latest testimonials with author names.',
  responses: {
    200: {
      description: 'List of testimonials',
      content: {
        'application/json': {
          schema: z.array(TestimonialSchema).max(3),
        },
      },
    },
    500: {
      description: 'Internal server error',
    },
  },
});
