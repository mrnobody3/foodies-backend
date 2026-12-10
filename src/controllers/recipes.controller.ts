import type { Request, Response } from 'express';
import { deleteOwnRecipe } from '../services/recipes.service.ts';
import type { RecipeIdParams } from '../schemas/recipes.schemas.ts';

export const deleteRecipe = async (req: Request, res: Response) => {
  const { id } = res.locals.params as RecipeIdParams;

  await deleteOwnRecipe(id, req.user!.id);

  res.status(204).end();
};
