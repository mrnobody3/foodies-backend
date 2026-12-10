import { z } from 'zod';
import { registry } from '../openapi.ts';

export const RegisterSchema = registry.register(
  'Register',
  z.object({
    name: z.string().min(2).max(100),
    email: z.email(),
    password: z.string().min(6).max(100),
  }),
);

export const LoginSchema = registry.register(
  'Login',
  z.object({
    email: z.email(),
    password: z.string().min(6).max(100),
  }),
);

export const RefreshSchema = registry.register(
  'Refresh',
  z.object({
    refreshToken: z.string().min(1),
  }),
);

export type RegisterBody = z.infer<typeof RegisterSchema>;
export type LoginBody = z.infer<typeof LoginSchema>;
export type RefreshBody = z.infer<typeof RefreshSchema>;

registry.registerPath({
  method: 'post',
  path: '/api/auth/register',
  tags: ['Auth'],
  summary: 'Register a new user',
  request: {
    body: {
      content: {
        'application/json': {
          schema: RegisterSchema,
        },
      },
    },
  },
  responses: {
    201: { description: 'User registered successfully' },
    400: { description: 'Validation error' },
    409: { description: 'Email already in use' },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/auth/login',
  tags: ['Auth'],
  summary: 'Log in an existing user',
  request: {
    body: {
      content: {
        'application/json': {
          schema: LoginSchema,
        },
      },
    },
  },
  responses: {
    200: { description: 'Login successful' },
    400: { description: 'Validation error' },
    401: { description: 'Email or password is wrong' },
    429: { description: 'Too many requests' },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/auth/refresh',
  tags: ['Auth'],
  summary: 'Exchange a refresh token for a new token pair',
  request: {
    body: {
      content: {
        'application/json': {
          schema: RefreshSchema,
        },
      },
    },
  },
  responses: {
    200: { description: 'Tokens refreshed successfully' },
    400: { description: 'Validation error' },
    401: { description: 'Invalid or expired refresh token' },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/auth/logout',
  tags: ['Auth'],
  summary: 'Log out the current user',
  security: [{ bearerAuth: [] }],
  responses: {
    204: { description: 'Logged out successfully' },
    401: { description: 'Not authorized' },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/auth/me',
  tags: ['Auth'],
  summary: 'Get the current authenticated user',
  security: [{ bearerAuth: [] }],
  responses: {
    200: { description: 'Current user retrieved successfully' },
    401: { description: 'Not authorized' },
  },
});
