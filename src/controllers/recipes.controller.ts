import type { Request, Response } from 'express';
import { listRecipes } from '../services/recipes.service.ts';
import type { RecipeFiltersQuery } from '../schemas/recipes.schemas.ts';

export const getRecipes = async (_req: Request, res: Response) => {
  const filters = res.locals.query as RecipeFiltersQuery;
  const result = await listRecipes(filters);

  res.status(200).json(result);
};
