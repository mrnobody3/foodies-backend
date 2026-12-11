import { Router } from 'express';
import {
  getPopular,
  getRecipe,
  getRecipes,
  createRecipe,
} from '../controllers/recipes.controller.ts';
import { validate } from '../middlewares/validate.ts';
import authenticate from '../middlewares/authenticate.ts';
import { uploadSingleImage } from '../middlewares/upload.ts';
import {
  popularRecipesQuerySchema,
  recipeFiltersQuerySchema,
  recipeIdParamsSchema,
  createRecipeSchema,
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
recipesRouter.post(
  '/',
  authenticate,
  uploadSingleImage('thumb'),
  validate('body', createRecipeSchema),
  createRecipe,
);

export default recipesRouter;
