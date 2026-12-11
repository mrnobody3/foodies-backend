import prisma from '../../prisma/client.ts';
import { Prisma } from '../../generated/prisma/client.ts';
import sharp from 'sharp';
import {
  CLOUDINARY_FOLDERS,
  deleteImage,
  uploadImage,
} from '../helpers/cloudinary.ts';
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

export const updateUserAvatar = async (
  userId: string,
  file: Express.Multer.File,
) => {
  const formats: Record<string, string> = {
    'image/jpeg': 'jpeg',
    'image/png': 'png',
    'image/webp': 'webp',
  };

  try {
    const image = sharp(file.buffer, {
      failOn: 'warning',
      limitInputPixels: 40_000_000,
    });
    const metadata = await image.metadata();
    if (metadata.format !== formats[file.mimetype]) {
      throw new HttpError(400, 'Image content does not match its type');
    }
    await image.resize(1, 1).toBuffer();
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, 'Invalid or unsupported image');
  }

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
