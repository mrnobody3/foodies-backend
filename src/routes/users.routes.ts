import { Router } from 'express';
import {
  getCurrent,
  getUserById,
  getFollowing,
  getUserById,
  getUserRecipes,
  updateAvatar,
  getFollowers,
  followUser,
  unfollowUser,
} from '../controllers/users.controller.ts';
import authenticate from '../middlewares/authenticate.ts';
import { validate } from '../middlewares/validate.ts';
import {
  followingQuerySchema,
  followersQuerySchema,
  userIdParamsSchema,
  userRecipesQuerySchema,
  followedUserIdParamsSchema,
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
  validate('params', userIdParamsSchema),
  uploadSingleImage('avatar'),
  updateAvatar,
);

usersRouter.get('/current', authenticate, getCurrent);

usersRouter.get(
  '/:userId/following',
  authenticate,
  validate('params', userIdParamsSchema),
  validate('query', followingQuerySchema),
  getFollowing,
);

usersRouter.get(
  '/:userId/followers',
  authenticate,
  validate('params', userIdParamsSchema),
  validate('query', followersQuerySchema),
  getFollowers,
);

usersRouter.post(
  '/:userId/follow',
  authenticate,
  validate('params', userIdParamsSchema),
  validate('body', followedUserIdParamsSchema),
  followUser,
);

usersRouter.delete(
  '/:userId/unfollow',
  authenticate,
  validate('params', userIdParamsSchema),
  validate('body', followedUserIdParamsSchema),
  unfollowUser,
);
usersRouter.get(
  '/:userId',
  authenticate,
  validate('params', userIdParamsSchema),
  getUserById,
);

// Keep /:userId last: static paths (/current, /following) go above it
usersRouter.get(
  '/:userId',
  authenticate,
  validate('params', userIdParamsSchema),
  getUserById,
);
export default usersRouter;
