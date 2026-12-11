import { Router } from 'express';
import { getRecipe, getRecipes } from '../controllers/recipes.controller.ts';
import { validate } from '../middlewares/validate.ts';
import {
  recipeFiltersQuerySchema,
  recipeIdParamsSchema,
} from '../schemas/recipes.schemas.ts';

const recipesRouter = Router();

recipesRouter.get('/', validate('query', recipeFiltersQuerySchema), getRecipes);
recipesRouter.get('/:id', validate('params', recipeIdParamsSchema), getRecipe);

export default recipesRouter;
