import { Router } from 'express';
import { validate } from '../middlewares/validate.ts';
import {
  FavoriteParamsSchema,
  FavoritesQuerySchema,
  FavoritesStatusBodySchema,
} from '../schemas/favorites.schema.ts';
import authenticate from '../middlewares/authenticate.ts';
import {
  addFavorite,
  removeFavorite,
  getFavoritesStatus,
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
  '/favorites/status',
  authenticate,
  validate('body', FavoritesStatusBodySchema),
  getFavoritesStatus,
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
