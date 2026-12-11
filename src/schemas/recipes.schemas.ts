import { z } from 'zod';

const objectId = z
  .string()
  .trim()
  .regex(/^[a-f\d]{24}$/i, 'Must be a 24-character hex id');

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
