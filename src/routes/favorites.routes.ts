import { Router } from 'express';

import authenticate from '../middlewares/authenticate.ts';
import { validate } from '../middlewares/validate.ts';
import { FavoriteParamsSchema } from '../schemas/favorites.schema.ts';
import {
  addFavorite,
  removeFavorite,
} from '../controllers/favorites.controller.ts';

const favoritesRouter = Router();

favoritesRouter.post(
  '/:recipeId/favorites',
  authenticate,
  validate('params', FavoriteParamsSchema),
  addFavorite,
);

favoritesRouter.delete(
  '/:recipeId/favorites',
  authenticate,
  validate('params', FavoriteParamsSchema),
  removeFavorite,
);

export default favoritesRouter;
