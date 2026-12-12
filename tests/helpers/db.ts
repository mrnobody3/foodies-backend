import prisma from '../../prisma/client.ts';

/**
 * Removes all rows (users, recipes and the reference tables they use) so each
 * test starts from a clean slate. Tables are deleted in FK-safe order.
 */
export async function cleanDatabase() {
  await prisma.recipeIngredient.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.follower.deleteMany();
  await prisma.testimonial.deleteMany();
  await prisma.recipe.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
  await prisma.ingredient.deleteMany();
  await prisma.category.deleteMany();
  await prisma.area.deleteMany();
}
