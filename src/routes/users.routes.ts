import { Router } from 'express';
import { getUserRecipes } from '../controllers/users.controller.ts';
import authenticate from '../middlewares/authenticate.ts';
import { validate } from '../middlewares/validate.ts';
import {
  userIdParamsSchema,
  userRecipesQuerySchema,
} from '../schemas/users.schemas.ts';

const usersRouter = Router();

usersRouter.get(
  '/:userId/recipes',
  authenticate,
  validate('params', userIdParamsSchema),
  validate('query', userRecipesQuerySchema),
  getUserRecipes,
);

export default usersRouter;
