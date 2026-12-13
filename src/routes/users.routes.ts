import { Router } from 'express';
import {
  getCurrent,
  getFollowing,
  getUserById,
  getUserRecipes,
  updateAvatar,
} from '../controllers/users.controller.ts';
import authenticate from '../middlewares/authenticate.ts';
import { validate } from '../middlewares/validate.ts';
import {
  followingQuerySchema,
  userIdParamsSchema,
  userRecipesQuerySchema,
} from '../schemas/users.schemas.ts';
import { uploadSingleImage } from '../middlewares/upload.ts';

const usersRouter = Router();

usersRouter.get('/current', authenticate, getCurrent);

usersRouter.get(
  '/following',
  authenticate,
  validate('query', followingQuerySchema),
  getFollowing,
);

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

// Keep /:userId last: static paths (/current, /following) go above it
usersRouter.get(
  '/:userId',
  authenticate,
  validate('params', userIdParamsSchema),
  getUserById,
);

export default usersRouter;
