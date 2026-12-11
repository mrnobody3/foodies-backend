import { Router } from 'express';
import {
  deleteRecipe,
  getPopular,
  getRecipe,
  getRecipes,
} from '../controllers/recipes.controller.ts';
import authenticate from '../middlewares/authenticate.ts';
import { validate } from '../middlewares/validate.ts';
import {
  popularRecipesQuerySchema,
  recipeFiltersQuerySchema,
  recipeIdParamsSchema,
} from '../schemas/recipes.schemas.ts';

const recipesRouter = Router();

recipesRouter.get('/', validate('query', recipeFiltersQuerySchema), getRecipes);
// Must stay above /:id, otherwise "popular" is treated as a recipe id
recipesRouter.get(
  '/popular',
  validate('query', popularRecipesQuerySchema),
  getPopular,
);
recipesRouter.get('/:id', validate('params', recipeIdParamsSchema), getRecipe);
recipesRouter.delete(
  '/:id',
  authenticate,
  validate('params', recipeIdParamsSchema),
  deleteRecipe,
);

export default recipesRouter;
