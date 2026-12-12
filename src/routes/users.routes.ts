import { Router } from 'express';
import {
  getUserRecipes,
  updateAvatar,
} from '../controllers/users.controller.ts';
import authenticate from '../middlewares/authenticate.ts';
import { validate } from '../middlewares/validate.ts';
import {
  userIdParamsSchema,
  userRecipesQuerySchema,
} from '../schemas/users.schemas.ts';
import { uploadSingleImage } from '../middlewares/upload.ts';

const usersRouter = Router();

usersRouter.get(
  '/:userId/recipes',
  authenticate,
  validate('params', userIdParamsSchema),
  validate('query', userRecipesQuerySchema),
  getUserRecipes,
);

usersRouter.patch(
  '/:userId/avatar',
  authenticate,
  uploadSingleImage('avatar'),
  updateAvatar,
);

export default usersRouter;
