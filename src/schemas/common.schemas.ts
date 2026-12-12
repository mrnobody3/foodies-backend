import { z } from 'zod';
// Importing openapi.ts first adds .openapi() to Zod (extendZodWithOpenApi)
import '../openapi.ts';

// One shared rule for MongoDB-style ids (24 hex chars) used by the CSV seed
// data and generateId(). Keep it without regex flags: OpenAPI patterns cannot
// carry flags, so /.../i became "^...$/i" and Swagger rejected every id.
export const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F\d]{24}$/, 'Must be a 24-character hex id')
  .openapi({ example: '6462a8f74c3d0ddd28897fcd' });
