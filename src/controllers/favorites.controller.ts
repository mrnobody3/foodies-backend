import type { Request, Response } from 'express';
import type { z } from 'zod';

import { HttpError } from '../helpers/HttpError.ts';
import * as favoritesService from '../services/favorites.service.ts';
import type { FavoriteParamsSchema } from '../schemas/favorites.schema.ts';

type FavoriteParams = z.infer<typeof FavoriteParamsSchema>;

export const addFavorite = async (req: Request, res: Response) => {
  if (!req.user) {
    throw new HttpError(401, 'Not authorized');
  }

  const { recipeId } = res.locals.params as FavoriteParams;

  const result = await favoritesService.addFavorite(req.user.id, recipeId);

  res.status(result.created ? 201 : 200).json({
    recipeId: result.recipeId,
    isFavorite: result.isFavorite,
  });
};

export const removeFavorite = async (req: Request, res: Response) => {
  if (!req.user) {
    throw new HttpError(401, 'Not authorized');
  }

  const { recipeId } = res.locals.params as FavoriteParams;

  await favoritesService.removeFavorite(req.user.id, recipeId);

  res.status(204).end();
};

export const getFavorites = async (req: Request, res: Response) => {
  if (!req.user) {
    throw new HttpError(401, 'Not authorized');
  }

  const result = FavoritesQuerySchema.safeParse(req.query);

  if (!result.success) {
    throw new HttpError(400, 'Invalid pagination parameters');
  }

  const { page, limit } = result.data;

  const favorites = await favoritesService.listFavorites(
    req.user.id,
    page,
    limit,
  );

  res.status(200).json(favorites);
};
