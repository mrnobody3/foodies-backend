import { Router } from 'express';
import { validate } from '../middlewares/validate.ts';
import { FavoritesQuerySchema } from '../schemas/favorites.schema.ts';

import authenticate from '../middlewares/authenticate.ts';
import { validate } from '../middlewares/validate.ts';
import { FavoriteParamsSchema } from '../schemas/favorites.schema.ts';
import {
  addFavorite,
  removeFavorite,
  getFavorites,
} from '../controllers/favorites.controller.ts';

const favoritesRouter = Router();

favoritesRouter.get(
  '/favorites',
  authenticate,
  validate('query', FavoritesQuerySchema),
  getFavorites,
);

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
