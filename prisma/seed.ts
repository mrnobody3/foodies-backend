import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { parse } from 'csv-parse/sync';
import bcrypt from 'bcrypt';
import prisma from './client.ts';

const SEED_DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'seed-data',
);

const SEED_USER_PASSWORD = process.env.SEED_USER_PASSWORD ?? 'Foodies123!';

const FALLBACK_RECIPE_TIME = 0;

type Row = Record<string, string>;

const readCsv = (file: string): Row[] =>
  parse<Row>(readFileSync(path.join(SEED_DIR, file), 'utf8'), {
    columns: true,
    bom: true,
    skip_empty_lines: true,
  });

const orNull = (value: string | undefined): string | null => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

const normalize = (name: string): string => name.trim().toLowerCase();

const buildLookup = (
  rows: { id: string; name: string }[],
): Map<string, string> => new Map(rows.map((r) => [normalize(r.name), r.id]));

const resolveId = (
  lookup: Map<string, string>,
  name: string,
  kind: string,
  recipe: Row,
): string => {
  const id = lookup.get(normalize(name));
  if (!id) {
    throw new Error(
      `Recipe "${recipe.title}" (${recipe.id}): unknown ${kind} "${name}"`,
    );
  }
  return id;
};

const parseTime = (recipe: Row): number => {
  const raw = recipe.time?.trim() ?? '';
  if (raw === '') {
    console.warn(
      `  ! Recipe "${recipe.title}" (${recipe.id}) has no time; using ${FALLBACK_RECIPE_TIME}`,
    );
    return FALLBACK_RECIPE_TIME;
  }
  const time = Number(raw);
  if (!Number.isInteger(time) || time < 0) {
    throw new Error(
      `Recipe "${recipe.title}" (${recipe.id}): invalid time "${raw}"`,
    );
  }
  return time;
};

const seed = async (): Promise<void> => {
  const inserted: Record<string, number> = {};

  // 1. Areas
  const areas = readCsv('1_areas.csv').map((r) => ({
    id: r.id,
    name: r.name.trim(),
  }));
  inserted.areas = (
    await prisma.area.createMany({ data: areas, skipDuplicates: true })
  ).count;

  // 2. Categories
  const categories = readCsv('2_categories.csv').map((r) => ({
    id: r.id,
    name: r.name.trim(),
    thumb: orNull(r.thumb),
    description: orNull(r.description),
  }));

  const existingCategoryIds = new Set(
    (await prisma.category.findMany({ select: { id: true } })).map(
      ({ id }) => id,
    ),
  );
  await prisma.$transaction(
    categories.map(({ id, name, thumb, description }) =>
      prisma.category.upsert({
        where: { id },
        create: { id, name, thumb, description },
        update: { thumb, description },
      }),
    ),
  );
  inserted.categories = categories.filter(
    ({ id }) => !existingCategoryIds.has(id),
  ).length;

  // 3. Ingredients
  const ingredients = readCsv('3_ingredients.csv').map((r) => ({
    id: r.id,
    name: r.name.trim(),
    desc: orNull(r.description),
    img: orNull(r.img),
  }));
  inserted.ingredients = (
    await prisma.ingredient.createMany({
      data: ingredients,
      skipDuplicates: true,
    })
  ).count;

  // 4. Users
  const passwordHash = await bcrypt.hash(SEED_USER_PASSWORD, 10);
  const users = readCsv('4_users.csv').map((r) => ({
    id: r.id,
    name: r.name.trim(),
    email: r.email.trim().toLowerCase(),
    password: passwordHash,
    avatar: orNull(r.avatar),
  }));
  inserted.users = (
    await prisma.user.createMany({ data: users, skipDuplicates: true })
  ).count;

  // 5. Testimonials
  const testimonials = readCsv('5_testimonials.csv').map((r) => ({
    id: r.id,
    ownerId: r.owner_id,
    testimonial: r.testimonial.trim(),
  }));
  inserted.testimonials = (
    await prisma.testimonial.createMany({
      data: testimonials,
      skipDuplicates: true,
    })
  ).count;

  // 6. Recipes
  const categoryIds = buildLookup(
    await prisma.category.findMany({ select: { id: true, name: true } }),
  );
  const areaIds = buildLookup(
    await prisma.area.findMany({ select: { id: true, name: true } }),
  );
  const recipes = readCsv('6_recipes.csv').map((r) => ({
    id: r.id,
    title: r.title.trim(),
    description: r.description?.trim() ?? '',
    instructions: r.instructions.trim(),
    thumb: orNull(r.thumb),
    time: parseTime(r),
    ownerId: r.owner_id,
    categoryId: resolveId(categoryIds, r.category, 'category', r),
    areaId: resolveId(areaIds, r.area, 'area', r),
  }));
  inserted.recipes = (
    await prisma.recipe.createMany({ data: recipes, skipDuplicates: true })
  ).count;

  // 7. Recipe ingredients
  const recipeIngredients = readCsv('7_recipe_ingredients.csv').map((r) => ({
    recipeId: r.recipe_id,
    ingredientId: r.ingredient_id,
    measure: r.measure?.trim() ?? '',
  }));
  inserted.recipe_ingredients = (
    await prisma.recipeIngredient.createMany({
      data: recipeIngredients,
      skipDuplicates: true,
    })
  ).count;

  // 8. Favorites
  const favorites = readCsv('8_favorites.csv').map((r) => ({
    userId: r.user_id,
    recipeId: r.recipe_id,
    createdAt: new Date(r.created_at),
  }));
  inserted.favorites = (
    await prisma.favorite.createMany({ data: favorites, skipDuplicates: true })
  ).count;

  // 9. Followers
  const followers = readCsv('9_followers.csv').map((r) => ({
    followerId: r.follower_id,
    followingId: r.following_id,
    createdAt: new Date(r.created_at),
  }));
  inserted.followers = (
    await prisma.follower.createMany({ data: followers, skipDuplicates: true })
  ).count;

  const totals: Record<string, number> = {
    areas: await prisma.area.count(),
    categories: await prisma.category.count(),
    ingredients: await prisma.ingredient.count(),
    users: await prisma.user.count(),
    testimonials: await prisma.testimonial.count(),
    recipes: await prisma.recipe.count(),
    recipe_ingredients: await prisma.recipeIngredient.count(),
    favorites: await prisma.favorite.count(),
    followers: await prisma.follower.count(),
  };

  console.table(
    Object.fromEntries(
      Object.keys(totals).map((table) => [
        table,
        { inserted: inserted[table], total: totals[table] },
      ]),
    ),
  );
};

try {
  await seed();
  console.log('Seed completed.');
} catch (error) {
  console.error('Seed failed:', error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
