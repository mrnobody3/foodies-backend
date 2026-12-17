import { z } from 'zod';
import { registry } from '../openapi.ts';
import { objectIdSchema } from './common.schemas.ts';

const objectId = objectIdSchema;

// An empty or whitespace-only value (?category=, ?category=%20) means "no filter"
const optionalObjectId = z.preprocess(
  (value) =>
    typeof value === 'string' && value.trim() === '' ? undefined : value,
  objectId.optional(),
);

export const recipeFiltersQuerySchema = z.object({
  category: optionalObjectId,
  ingredient: optionalObjectId,
  area: optionalObjectId,
});

export const recipeIdParamsSchema = z.object({
  id: objectId,
});

export type RecipeFiltersQuery = z.infer<typeof recipeFiltersQuerySchema>;
export type RecipeIdParams = z.infer<typeof recipeIdParamsSchema>;

// GET /recipes/popular?limit=4 (1..12, default 4 as in the design)
export const popularRecipesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(12).default(4),
});

export type PopularRecipesQuery = z.infer<typeof popularRecipesQuerySchema>;

// ---------- POST /api/recipes ----------

const parseJsonString = (value: unknown) => {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return value;
  }
};

export const createRecipeSchema = z.object({
  title: z.string().trim().min(2).max(100),
  description: z.string().trim().min(1).max(200),
  instructions: z.string().trim().min(1).max(1000),
  time: z.coerce.number().int().min(1).max(1440),
  category: objectId,
  area: objectId,
  ingredients: z.preprocess(
    parseJsonString,
    z
      .array(
        z.object({
          id: objectId,
          measure: z.string().trim().min(1).max(50),
        }),
      )
      .min(1, 'Add at least one ingredient')
      .refine(
        (items) => new Set(items.map(({ id }) => id)).size === items.length,
        'Ingredients must be unique',
      ),
  ),
});

export type CreateRecipeBody = z.infer<typeof createRecipeSchema>;

// ---------- PATCH /api/recipes/:id ----------
// Every field is optional; a request must change at least one of them (or the
// photo). Ingredients, when sent, replace the whole list. The default lets an
// empty request body through so the service answers with "Nothing to update".
export const updateRecipeSchema = createRecipeSchema.partial().default({});

export type UpdateRecipeBody = z.infer<typeof updateRecipeSchema>;

const createRecipeFormSchema = createRecipeSchema.extend({
  ingredients: z.string().openapi({
    description: 'JSON string: array of `{ id, measure }`, at least one item',
    example:
      '[{"id":"640c2dd963a319ea671e3796","measure":"200 g"},{"id":"640c2dd963a319ea671e37ab","measure":"1 pc"}]',
  }),
  thumb: z.string().optional().openapi({
    type: 'string',
    format: 'binary',
    description: 'Optional photo: JPEG / PNG / WebP, up to 5 MB',
  }),
});

registry.registerPath({
  method: 'post',
  path: '/api/recipes',
  tags: ['Recipes'],
  summary: 'Create own recipe',
  description:
    'multipart/form-data. The photo is optional and goes to Cloudinary; the current user becomes the owner. Returns the created recipe in the same shape as GET /api/recipes/{id}.',
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      required: true,
      content: { 'multipart/form-data': { schema: createRecipeFormSchema } },
    },
  },
  responses: {
    201: { description: 'Recipe created' },
    400: {
      description:
        'Validation error, wrong file type or unknown category / area / ingredient',
    },
    401: { description: 'Not authorized' },
    413: { description: 'File is too large (max 5 MB)' },
  },
});
const updateRecipeFormSchema = createRecipeFormSchema.partial();

registry.registerPath({
  method: 'patch',
  path: '/api/recipes/{id}',
  tags: ['Recipes'],
  summary: 'Update own recipe',
  description:
    'multipart/form-data with any subset of the recipe fields. Only the author can edit a recipe. A new photo (optional) replaces the old one in Cloudinary; sending `ingredients` replaces the whole list. Returns the updated recipe in the same shape as GET /api/recipes/{id}.',
  security: [{ bearerAuth: [] }],
  request: {
    params: recipeIdParamsSchema,
    body: {
      required: true,
      content: { 'multipart/form-data': { schema: updateRecipeFormSchema } },
    },
  },
  responses: {
    200: { description: 'Recipe updated' },
    400: {
      description:
        'Validation error, nothing to update, wrong file type or unknown category / area / ingredient',
    },
    401: { description: 'Not authorized' },
    403: { description: 'The recipe belongs to another user' },
    404: { description: 'Recipe not found' },
    413: { description: 'File is too large (max 5 MB)' },
  },
});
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
