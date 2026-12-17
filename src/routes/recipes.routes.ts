import { Router } from 'express';
import {
  deleteRecipe,
  getPopular,
  getRecipe,
  getRecipes,
  getRandomRecipe,
  createRecipe,
  updateRecipe,
} from '../controllers/recipes.controller.ts';
import authenticate from '../middlewares/authenticate.ts';
import { validate } from '../middlewares/validate.ts';
import { uploadSingleImage } from '../middlewares/upload.ts';
import {
  popularRecipesQuerySchema,
  recipeFiltersQuerySchema,
  randomRecipeQuerySchema,
  recipeIdParamsSchema,
  createRecipeSchema,
  updateRecipeSchema,
} from '../schemas/recipes.schemas.ts';

const recipesRouter = Router();

recipesRouter.get('/', validate('query', recipeFiltersQuerySchema), getRecipes);
// Must stay above /:id, otherwise "popular" is treated as a recipe id
recipesRouter.get(
  '/popular',
  validate('query', popularRecipesQuerySchema),
  getPopular,
);
// Must stay above /:id, otherwise "random" is treated as a recipe id
recipesRouter.get(
  '/random',
  validate('query', randomRecipeQuerySchema),
  getRandomRecipe,
);
recipesRouter.get('/:id', validate('params', recipeIdParamsSchema), getRecipe);
recipesRouter.post(
  '/',
  authenticate,
  uploadSingleImage('thumb'),
  validate('body', createRecipeSchema),
  createRecipe,
);
recipesRouter.patch(
  '/:id',
  authenticate,
  uploadSingleImage('thumb'),
  validate('params', recipeIdParamsSchema),
  validate('body', updateRecipeSchema),
  updateRecipe,
);
recipesRouter.delete(
  '/:id',
  authenticate,
  validate('params', recipeIdParamsSchema),
  deleteRecipe,
);

export default recipesRouter;
