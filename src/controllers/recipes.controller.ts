import type { Request, Response } from 'express';
import { HttpError } from '../helpers/HttpError.ts';
import {
  deleteOwnRecipe,
  getPopularRecipes,
  getRandomRecipeId,
  getRecipeById,
  listRecipes,
  createRecipe as createRecipeService,
  updateOwnRecipe,
} from '../services/recipes.service.ts';
import type {
  PopularRecipesQuery,
  RecipeFiltersQuery,
  RandomRecipeQuery,
  RecipeIdParams,
  CreateRecipeBody,
  UpdateRecipeBody,
} from '../schemas/recipes.schemas.ts';

export const getRecipes = async (_req: Request, res: Response) => {
  const filters = res.locals.query as RecipeFiltersQuery;
  const result = await listRecipes(filters);

  res.status(200).json(result);
};

export const getPopular = async (_req: Request, res: Response) => {
  const { limit } = res.locals.query as PopularRecipesQuery;
  const result = await getPopularRecipes(limit);

  res.status(200).json(result);
};

export const getRecipe = async (_req: Request, res: Response) => {
  const { id } = res.locals.params as RecipeIdParams;
  const recipe = await getRecipeById(id);

  if (!recipe) {
    throw new HttpError(404, 'Recipe not found');
  }

  res.status(200).json(recipe);
};

export const createRecipe = async (req: Request, res: Response) => {
  const body = res.locals.body as CreateRecipeBody;
  const recipe = await createRecipeService(req.user!.id, body, req.file);

  res.status(201).json(recipe);
};

export const updateRecipe = async (req: Request, res: Response) => {
  const { id } = res.locals.params as RecipeIdParams;
  const body = res.locals.body as UpdateRecipeBody;

  const recipe = await updateOwnRecipe(id, req.user!.id, body, req.file);

  res.status(200).json(recipe);
};

export const deleteRecipe = async (req: Request, res: Response) => {
  const { id } = res.locals.params as RecipeIdParams;

  await deleteOwnRecipe(id, req.user!.id);

  res.status(204).end();
};

export const getRandomRecipe = async (_req: Request, res: Response) => {
  const filters = res.locals.query as RandomRecipeQuery;
  const recipe = await getRandomRecipeId(filters);

  if (!recipe) {
    throw new HttpError(404, 'No recipes match the filters');
  }

  res.status(200).json(recipe);
};
