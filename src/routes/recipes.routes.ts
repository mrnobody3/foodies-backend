import { Router } from 'express';
import { deleteRecipe } from '../controllers/recipes.controller.ts';
import authenticate from '../middlewares/authenticate.ts';
import { validate } from '../middlewares/validate.ts';
import { recipeIdParamsSchema } from '../schemas/recipes.schemas.ts';

const recipesRouter = Router();

recipesRouter.delete(
  '/:id',
  authenticate,
  validate('params', recipeIdParamsSchema),
  deleteRecipe,
);

export default recipesRouter;
