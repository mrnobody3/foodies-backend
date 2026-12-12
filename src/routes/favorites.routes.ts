import { Router } from 'express';
import { validate } from '../middlewares/validate.ts';
import { FavoritesQuerySchema } from '../schemas/favorites.schema.ts';

import authenticate from '../middlewares/authenticate.ts';
import { HttpError } from '../helpers/HttpError.ts';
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
  (req, _res, next) => {
    if (!FavoriteParamsSchema.safeParse(req.params).success) {
      return next(new HttpError(400, 'Invalid recipe ID'));
    }

    next();
  },
  addFavorite,
);

favoritesRouter.delete(
  '/:recipeId/favorites',
  authenticate,
  (req, _res, next) => {
    if (!FavoriteParamsSchema.safeParse(req.params).success) {
      return next(new HttpError(400, 'Invalid recipe ID'));
    }

    next();
  },
  removeFavorite,
);

export default favoritesRouter;
