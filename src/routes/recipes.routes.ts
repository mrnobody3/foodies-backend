import { Router } from 'express';
import { getRecipes } from '../controllers/recipes.controller.ts';
import { validate } from '../middlewares/validate.ts';
import { recipeFiltersQuerySchema } from '../schemas/recipes.schemas.ts';

const recipesRouter = Router();

recipesRouter.get('/', validate('query', recipeFiltersQuerySchema), getRecipes);

export default recipesRouter;
