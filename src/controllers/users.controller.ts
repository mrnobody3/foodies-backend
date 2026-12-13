import type { Request, Response } from 'express';
import {
  getCurrentUser,
  getUserProfile,
  listFollowing,
  listUserRecipes,
  listFollowers,
  createFollower,
  deleteFollower,
} from '../services/users.service.ts';
import type { PaginationQuery } from '../schemas/pagination.schemas.ts';
import type {
  FollowedUserIdBody,
  UserIdParams,
} from '../schemas/users.schemas.ts';
import { HttpError } from '../helpers/HttpError.ts';
import { updateUserAvatar } from '../services/users.service.ts';

export const getUserRecipes = async (_req: Request, res: Response) => {
  const { userId } = res.locals.params as UserIdParams;
  const pagination = res.locals.query as PaginationQuery;

  const result = await listUserRecipes(userId, pagination);

  res.status(200).json(result);
};

export const getUserById = async (req: Request, res: Response) => {
  const { userId } = res.locals.params as UserIdParams;

  const profile = await getUserProfile(userId, req.user!.id);

  res.status(200).json(profile);
};

export const updateAvatar = async (req: Request, res: Response) => {
  if (!req.file) {
    throw new HttpError(400, 'Avatar image is required');
  }

  const { userId } = res.locals.params as UserIdParams;
  // check if the user is updating their own avatar
  if (req.user!.id !== userId) {
    throw new HttpError(403, 'Not authorized to update this avatar');
  }

  const avatar = await updateUserAvatar(req.user!.id, req.file);
  res.status(200).json({ avatar });
};

export const getCurrent = async (req: Request, res: Response) => {
  const user = await getCurrentUser(req.user!.id);

  res.status(200).json(user);
};

export const getFollowing = async (req: Request, res: Response) => {
  const pagination = res.locals.query as PaginationQuery;

  const { userId } = res.locals.params as UserIdParams;
  const result = await listFollowing(userId, req.user!.id, pagination);

  res.status(200).json(result);
};

export const getFollowers = async (req: Request, res: Response) => {
  const pagination = res.locals.query as PaginationQuery;

  const { userId } = res.locals.params as UserIdParams;
  const result = await listFollowers(userId, req.user!.id, pagination);

  res.status(200).json(result);
};

export const followUser = async (req: Request, res: Response) => {
  const { userId } = res.locals.params as UserIdParams;
  const { followedUserId } = res.locals.body as FollowedUserIdBody;
  if (req.user!.id !== userId) {
    throw new HttpError(403, 'Not authorized to follow for another user');
  }
  if (req.user!.id === followedUserId) {
    throw new HttpError(400, 'Cannot follow yourself');
  }

  await createFollower(req.user!.id, followedUserId);

  res.status(201).json({ message: `Followed user ${followedUserId}` });
};

export const unfollowUser = async (req: Request, res: Response) => {
  const { userId } = res.locals.params as UserIdParams;
  const { followedUserId } = res.locals.body as FollowedUserIdBody;
  if (req.user!.id !== userId) {
    throw new HttpError(403, 'Not authorized to unfollow for another user');
  }
  if (req.user!.id === followedUserId) {
    throw new HttpError(400, 'Cannot unfollow yourself');
  }

  await deleteFollower(req.user!.id, followedUserId);

  res.status(204).end();
};
