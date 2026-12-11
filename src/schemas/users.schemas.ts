import { z } from 'zod';
import { registry } from '../openapi.ts';
import {
  paginatedResponseSchema,
  paginationQuerySchema,
} from './pagination.schemas.ts';

const objectId = z
  .string()
  .trim()
  .regex(/^[a-f\d]{24}$/i, 'Must be a 24-character hex id');

export const userIdParamsSchema = z.object({
  userId: objectId,
});

export type UserIdParams = z.infer<typeof userIdParamsSchema>;

export const userRecipesQuerySchema = paginationQuerySchema;

const UserRecipeSchema = registry.register(
  'UserRecipe',
  z.object({
    id: z.string(),
    title: z.string(),
    description: z.string(),
    thumb: z.string().nullable(),
  }),
);

registry.registerPath({
  method: 'get',
  path: '/api/users/{userId}/recipes',
  tags: ['Users'],
  summary: 'Get recipes of a user',
  description:
    'Recipes created by the user (own or another profile), newest first, with server-side pagination.',
  security: [{ bearerAuth: [] }],
  request: {
    params: userIdParamsSchema,
    query: userRecipesQuerySchema,
  },
  responses: {
    200: {
      description: 'A page of the user recipes (data is empty if none)',
      content: {
        'application/json': {
          schema: paginatedResponseSchema(UserRecipeSchema),
        },
      },
    },
    400: { description: 'Invalid user id or pagination params' },
    401: { description: 'Not authorized' },
    404: { description: 'User not found' },
  },
});

registry.registerPath({
  method: 'patch',
  path: '/api/users/{userId}/avatar',
  tags: ['Users'],
  summary: 'Update the current user avatar',
  description: 'Upload one JPEG, PNG or WebP image up to 5 MiB.',
  security: [{ bearerAuth: [] }],
  request: {
    params: userIdParamsSchema,
    body: {
      required: true,
      content: {
        'multipart/form-data': {
          schema: z.object({
            avatar: z.string().openapi({ type: 'string', format: 'binary' }),
          }),
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Avatar updated',
      content: {
        'application/json': { schema: z.object({ avatar: z.string() }) },
      },
    },
    400: { description: 'Missing, invalid or unsupported image' },
    401: { description: 'Not authorized' },
    413: { description: 'Image exceeds 5 MiB' },
    500: { description: 'Image upload or database error' },
  },
});
