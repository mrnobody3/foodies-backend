import prisma from '../../prisma/client.ts';
import { deleteImage } from '../helpers/cloudinary.ts';
import { HttpError } from '../helpers/HttpError.ts';

/**
 * Deletes a recipe owned by `userId`.
 * recipe_ingredients and favorites rows are removed by the DB (ON DELETE
 * CASCADE); ingredients, categories, areas and the owner are kept
 * (Restrict / no relation). The Cloudinary photo is removed afterwards.
 */
export const deleteOwnRecipe = async (recipeId: string, userId: string) => {
  const recipe = await prisma.recipe.findUnique({
    where: { id: recipeId },
    select: { ownerId: true, thumbId: true },
  });

  if (!recipe) {
    throw new HttpError(404, 'Recipe not found');
  }

  if (recipe.ownerId !== userId) {
    throw new HttpError(403, 'You can delete only your own recipes');
  }

  // ownerId in the filter keeps the check and the delete atomic;
  // count 0 means the recipe was deleted by a concurrent request.
  const { count } = await prisma.recipe.deleteMany({
    where: { id: recipeId, ownerId: userId },
  });

  if (count === 0) {
    throw new HttpError(404, 'Recipe not found');
  }

  // Best effort: deleteImage logs and swallows Cloudinary errors,
  // the recipe itself is already deleted.
  if (recipe.thumbId) {
    await deleteImage(recipe.thumbId);
  }
};
