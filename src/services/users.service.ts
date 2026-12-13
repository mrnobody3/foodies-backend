import prisma from '../../prisma/client.ts';
import { Prisma } from '../../generated/prisma/client.ts';
import {
  CLOUDINARY_FOLDERS,
  deleteImage,
  uploadImage,
} from '../helpers/cloudinary.ts';
import { assertValidImage } from '../helpers/assertValidImage.ts';
import { HttpError } from '../helpers/HttpError.ts';
import { paginate, toSkipTake } from '../helpers/pagination.ts';
import type { PaginationQuery } from '../schemas/pagination.schemas.ts';

// Fields of a recipe in the profile list
const userRecipeSelect = {
  id: true,
  title: true,
  description: true,
  thumb: true,
} satisfies Prisma.RecipeSelect;

export const listUserRecipes = async (
  userId: string,
  pagination: PaginationQuery,
) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });

  if (!user) {
    throw new HttpError(404, 'User not found');
  }

  const where = { ownerId: userId } satisfies Prisma.RecipeWhereInput;

  // One snapshot (as in listRecipes), so total always matches data
  const [total, data] = await prisma.$transaction(
    [
      prisma.recipe.count({ where }),
      prisma.recipe.findMany({
        where,
        select: userRecipeSelect,
        // Stable order: newest first, id breaks ties
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        ...toSkipTake(pagination),
      }),
    ],
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );

  return paginate(data, total, pagination);
};

export const getUserProfile = async (userId: string, currentUserId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      avatar: true,
      _count: { select: { recipes: true, followers: true } },
      // Empty unless the current user follows this profile
      followers: {
        where: { followerId: currentUserId },
        select: { followerId: true },
        take: 1,
      },
    },
  });

  if (!user) {
    throw new HttpError(404, 'User not found');
  }

  const { _count, followers, ...profile } = user;

  return {
    ...profile,
    recipesCount: _count.recipes,
    followersCount: _count.followers,
    isFollowing: followers.length > 0,
  };
};

export const getCurrentUser = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      avatar: true,
      _count: {
        select: {
          recipes: true,
          favorites: true,
          followers: true,
          following: true,
        },
      },
    },
  });

  if (!user) {
    throw new HttpError(401, 'Not authorized');
  }

  const { _count, ...profile } = user;

  return {
    ...profile,
    recipesCount: _count.recipes,
    favoritesCount: _count.favorites,
    followersCount: _count.followers,
    followingCount: _count.following,
  };
};

export const updateUserAvatar = async (
  userId: string,
  file: Express.Multer.File,
) => {
  await assertValidImage(file);

  const uploaded = await uploadImage(file.buffer, CLOUDINARY_FOLDERS.avatars);
  let previousAvatarId: string | null;
  try {
    previousAvatarId = await prisma.$transaction(async (tx) => {
      const users = await tx.$queryRaw<{ avatarId: string | null }[]>`
        SELECT "avatarId" FROM "users" WHERE "id" = ${userId} FOR UPDATE
      `;
      if (!users[0]) throw new HttpError(401, 'Not authorized');

      await tx.user.update({
        where: { id: userId },
        data: { avatar: uploaded.url, avatarId: uploaded.publicId },
      });
      return users[0].avatarId;
    });
  } catch (error) {
    await deleteImage(uploaded.publicId);
    throw error;
  }

  if (previousAvatarId) await deleteImage(previousAvatarId);
  return uploaded.url;
};

const userCardSelect = (viewerId: string) =>
  ({
    id: true,
    name: true,
    avatar: true,
    _count: { select: { recipes: true } },
    // Card shows up to 4 latest photos, so recipes without a photo are skipped
    recipes: {
      where: { thumb: { not: null } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 4,
      select: { id: true, thumb: true },
    },
    // Empty unless the viewer follows this user
    followers: {
      where: { followerId: viewerId },
      select: { followerId: true },
      take: 1,
    },
  }) satisfies Prisma.UserSelect;

type UserCardRow = Prisma.UserGetPayload<{
  select: ReturnType<typeof userCardSelect>;
}>;

const toUserCard = ({ _count, followers, ...user }: UserCardRow) => ({
  ...user,
  recipesCount: _count.recipes,
  isFollowing: followers.length > 0,
});

export const listFollowing = async (
  userId: string,
  viewerId: string,
  pagination: PaginationQuery,
) => {
  const where = { followerId: userId } satisfies Prisma.FollowerWhereInput;

  const [total, rows] = await prisma.$transaction(
    [
      prisma.follower.count({ where }),
      prisma.follower.findMany({
        where,
        select: { following: { select: userCardSelect(viewerId) } },
        // Latest followed first, followingId breaks ties
        orderBy: [{ createdAt: 'desc' }, { followingId: 'desc' }],
        ...toSkipTake(pagination),
      }),
    ],
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );

  const data = rows.map(({ following }) => toUserCard(following));

  return paginate(data, total, pagination);
};

export const listFollowers = async (
  userId: string,
  viewerId: string,
  pagination: PaginationQuery,
) => {
  const where = { followingId: userId } satisfies Prisma.FollowerWhereInput;

  const [total, rows] = await prisma.$transaction(
    [
      prisma.follower.count({ where }),
      prisma.follower.findMany({
        where,
        select: { follower: { select: userCardSelect(viewerId) } },
        // Latest follower first, followerId breaks ties
        orderBy: [{ createdAt: 'desc' }, { followerId: 'desc' }],
        ...toSkipTake(pagination),
      }),
    ],
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );

  const data = rows.map(({ follower }) => toUserCard(follower));

  return paginate(data, total, pagination);
};

export const createFollower = async (currentUserId: string, userId: string) => {
  await prisma.follower.create({
    data: {
      follower: { connect: { id: currentUserId } },
      following: { connect: { id: userId } },
    },
  });
};

export const deleteFollower = async (currentUserId: string, userId: string) => {
  await prisma.follower.delete({
    where: {
      followerId_followingId: {
        followerId: currentUserId,
        followingId: userId,
      },
    },
  });
};
