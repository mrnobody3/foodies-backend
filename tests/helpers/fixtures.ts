import prisma from '../../prisma/client.ts';
import { generateId } from '../../src/helpers/generateId.ts';
import { createTokens } from '../../src/services/auth.service.ts';

// Small factories for tests that need users, recipes and their relations.

export const createUser = (name = 'Test User') => {
  const id = generateId();

  return prisma.user.create({
    data: {
      id,
      name,
      email: `${id}@test.com`,
      // Not a real bcrypt hash: these users never log in, tests use tokens
      password: 'not-a-real-hash',
    },
  });
};

export const authHeader = async (userId: string) => {
  const { accessToken } = await createTokens(userId);
  return { Authorization: `Bearer ${accessToken}` };
};

export const createRecipeRefs = async () => {
  const [category, area, ingredient] = await Promise.all([
    prisma.category.create({
      data: { id: generateId(), name: `Category ${generateId()}` },
    }),
    prisma.area.create({
      data: { id: generateId(), name: `Area ${generateId()}` },
    }),
    prisma.ingredient.create({
      data: { id: generateId(), name: `Ingredient ${generateId()}` },
    }),
  ]);

  return { category, area, ingredient };
};

type RecipeRefs = Awaited<ReturnType<typeof createRecipeRefs>>;

export const createRecipe = (
  ownerId: string,
  refs: RecipeRefs,
  data: { title?: string; thumb?: string; thumbId?: string } = {},
) =>
  prisma.recipe.create({
    data: {
      id: generateId(),
      title: data.title ?? 'Test recipe',
      description: 'Test description',
      instructions: 'Test instructions',
      thumb: data.thumb,
      thumbId: data.thumbId,
      time: 30,
      ownerId,
      categoryId: refs.category.id,
      areaId: refs.area.id,
      ingredients: {
        create: { ingredientId: refs.ingredient.id, measure: '100 g' },
      },
    },
  });
