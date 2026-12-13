import { z } from 'zod';
import { registry } from '../openapi.ts';
import { objectIdSchema } from './common.schemas.ts';
import {
  paginatedResponseSchema,
  paginationQuerySchema,
} from './pagination.schemas.ts';

const objectId = objectIdSchema;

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

const UserProfileSchema = registry.register(
  'UserProfile',
  z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    avatar: z.string().nullable(),
    recipesCount: z.number().int(),
    followersCount: z.number().int(),
    isFollowing: z.boolean(),
  }),
);

registry.registerPath({
  method: 'get',
  path: '/api/users/{userId}',
  tags: ['Users'],
  summary: 'Get profile of a user',
  description:
    'Public profile of another user (or own) with recipes and followers counts. isFollowing shows whether the current user follows this profile.',
  security: [{ bearerAuth: [] }],
  request: {
    params: userIdParamsSchema,
  },
  responses: {
    200: {
      description: 'User profile',
      content: { 'application/json': { schema: UserProfileSchema } },
    },
    400: { description: 'Invalid user id' },
    401: { description: 'Not authorized' },
    404: { description: 'User not found' },
  },
});

const CurrentUserSchema = registry.register(
  'CurrentUser',
  z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    avatar: z.string().nullable(),
    recipesCount: z.number().int(),
    favoritesCount: z.number().int(),
    followersCount: z.number().int(),
    followingCount: z.number().int(),
  }),
);

registry.registerPath({
  method: 'get',
  path: '/api/users/current',
  tags: ['Users'],
  summary: 'Get current user',
  description:
    'Profile of the authorized user with recipes, favorites, followers and following counts.',
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: 'Current user',
      content: { 'application/json': { schema: CurrentUserSchema } },
    },
    401: { description: 'Not authorized' },
  },
});

export const followingQuerySchema = paginationQuerySchema;
export const followersQuerySchema = paginationQuerySchema;

export const UserCardSchema = registry.register(
  'UserCard',
  z.object({
    id: z.string(),
    name: z.string(),
    avatar: z.string().nullable(),
    recipesCount: z.number().int(),
    recipes: z.array(z.object({ id: z.string(), thumb: z.string() })),
    isFollowing: z.boolean(),
  }),
);

registry.registerPath({
  method: 'get',
  path: '/api/users/{userId}/following',
  tags: ['Users'],
  summary: 'Get users followed by a specific user',
  description:
    'Users followed by the specified user, latest followed first, with server-side pagination. recipes has up to 4 latest recipes with a photo.',
  security: [{ bearerAuth: [] }],
  request: {
    params: userIdParamsSchema,
    query: followingQuerySchema,
  },
  responses: {
    200: {
      description: 'A page of followed users (data is empty if none)',
      content: {
        'application/json': {
          schema: paginatedResponseSchema(UserCardSchema),
        },
      },
    },
    400: { description: 'Invalid pagination params' },
    401: { description: 'Not authorized' },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/users/{userId}/followers',
  tags: ['Users'],
  summary: 'Get users following a specific user',
  description:
    'Users following the specified user, latest followed first, with server-side pagination. recipes has up to 4 latest recipes with a photo.',
  security: [{ bearerAuth: [] }],
  request: {
    params: userIdParamsSchema,
    query: followersQuerySchema,
  },
  responses: {
    200: {
      description: 'A page of followers (data is empty if none)',
      content: {
        'application/json': {
          schema: paginatedResponseSchema(UserCardSchema),
        },
      },
    },
    400: { description: 'Invalid pagination params' },
    401: { description: 'Not authorized' },
  },
});

export const followedUserIdParamsSchema = z.object({
  followedUserId: objectId,
});

export type FollowedUserIdBody = z.infer<typeof followedUserIdParamsSchema>;

registry.registerPath({
  method: 'post',
  path: '/api/users/{userId}/follow',
  tags: ['Users'],
  summary: 'Make user follow a specific user',
  description:
    'The authenticated user ID goes in the path; the user to follow goes in followedUserId.',
  security: [{ bearerAuth: [] }],
  request: {
    params: userIdParamsSchema,
    body: {
      required: true,
      content: {
        'application/json': { schema: followedUserIdParamsSchema },
      },
    },
  },
  responses: {
    201: {
      description: 'User successfully followed',
    },
    400: { description: 'Invalid user ID or followed user ID' },
    401: { description: 'Not authorized' },
    403: { description: 'Path user ID does not match the authenticated user' },
    404: { description: 'User not found' },
    409: { description: 'Already following this user' },
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/users/{userId}/unfollow',
  tags: ['Users'],
  summary: 'Make user unfollow a specific user',
  description:
    'The authenticated user ID goes in the path; the user to unfollow goes in followedUserId.',
  security: [{ bearerAuth: [] }],
  request: {
    params: userIdParamsSchema,
    body: {
      required: true,
      content: {
        'application/json': { schema: followedUserIdParamsSchema },
      },
    },
  },
  responses: {
    204: {
      description: 'User successfully unfollowed',
    },
    400: { description: 'Invalid user ID or followed user ID' },
    401: { description: 'Not authorized' },
    403: { description: 'Path user ID does not match the authenticated user' },
    404: { description: 'Follow relationship not found' },
  },
});
