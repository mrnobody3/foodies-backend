import { z } from 'zod';
import { registry } from '../openapi.ts';

// Normalize email so casing/whitespace can't create duplicate accounts or
// break login (e.g. "John@Mail.com " and "john@mail.com" are the same user).
const emailField = z.string().trim().toLowerCase().pipe(z.email());

// bcrypt only hashes the first 72 bytes, so cap the password at 72 bytes
// (UTF-8 length, not character count). Otherwise two passwords sharing the
// same 72-byte prefix would be treated as identical.
const passwordField = z
  .string()
  .min(6)
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, {
    message: 'Password must not exceed 72 bytes',
  });

export const RegisterSchema = registry.register(
  'Register',
  z.object({
    name: z.string().min(2).max(100),
    email: emailField,
    password: passwordField,
  }),
);

export const LoginSchema = registry.register(
  'Login',
  z.object({
    email: emailField,
    password: passwordField,
  }),
);

export const RefreshSchema = registry.register(
  'Refresh',
  z.object({
    refreshToken: z.string().min(1),
  }),
);

const PublicUserSchema = registry.register(
  'PublicUser',
  z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    avatar: z.string().nullable(),
  }),
);

const TokensSchema = registry.register(
  'Tokens',
  z.object({
    accessToken: z.string(),
    refreshToken: z.string(),
  }),
);

const AuthResponseSchema = registry.register(
  'AuthResponse',
  z.object({ ...TokensSchema.shape, user: PublicUserSchema }),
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
    201: {
      description: 'User registered successfully',
      content: { 'application/json': { schema: AuthResponseSchema } },
    },
    400: { description: 'Validation error' },
    409: { description: 'Email already in use' },
    429: { description: 'Too many requests' },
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
    200: {
      description: 'Login successful',
      content: { 'application/json': { schema: AuthResponseSchema } },
    },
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
    200: {
      description: 'Tokens refreshed successfully',
      content: { 'application/json': { schema: TokensSchema } },
    },
    400: { description: 'Validation error' },
    401: { description: 'Invalid or expired refresh token' },
    429: { description: 'Too many requests' },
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
    200: {
      description: 'Current user retrieved successfully',
      content: { 'application/json': { schema: PublicUserSchema } },
    },
    401: { description: 'Not authorized' },
  },
});
