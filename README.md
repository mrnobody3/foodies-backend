# Foodies Backend

REST API для командного проєкту **Foodies** на Node.js + Express 5 (TypeScript, ESM).

## Вимоги

- **Node.js** >= 20 (рекомендовано 22 LTS)
- **npm** >= 10
- **PostgreSQL** >= 14 (локально або в Docker)

## Технологічний стек

| Технологія            | Призначення                      |
| --------------------- | -------------------------------- |
| Express 5             | Веб-фреймворк                    |
| TypeScript + tsx      | Мова та запуск `.ts` без збірки  |
| cors                  | CORS                             |
| morgan                | Логування HTTP-запитів           |
| dotenv                | Змінні середовища                |
| swagger-ui-express    | Swagger UI (`/api-docs`)         |
| PostgreSQL + Prisma 7 | БД та ORM (`@prisma/adapter-pg`) |
| Zod, JWT              | Встановлені під наступні етапи   |

## Локальний запуск

1. Встановіть залежності:

   ```bash
   npm install
   ```

2. Створіть `.env` на основі шаблону та за потреби змініть значення:

   ```bash
   cp .env.example .env
   ```

3. Створіть порожню базу даних і вкажіть її в `DATABASE_URL` (див. [База даних](#база-даних)):

   ```bash
   createdb foodies
   # або через Docker:
   # docker run -d --name foodies-pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=foodies -p 5432:5432 postgres:16
   ```

4. Застосуйте міграції:

   ```bash
   npm run db:migrate
   ```

5. Запустіть сервер у режимі розробки (з hot reload):

   ```bash
   npm run dev
   ```

   Сервер стартує на `http://localhost:3000` (або на порту з `PORT`), у консолі має з'явитися `Database connection: OK`.

## База даних

### `DATABASE_URL`

Формат: `postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public`

| Середовище                                | Приклад                                                               |
| ----------------------------------------- | --------------------------------------------------------------------- |
| Локальний Postgres (Homebrew, без пароля) | `postgresql://<ваш_юзер_macOS>@localhost:5432/foodies?schema=public`  |
| Docker (команда вище)                     | `postgresql://postgres:postgres@localhost:5432/foodies?schema=public` |

Без `DATABASE_URL` сервер не стартує (явна помилка при імпорті Prisma Client).

### Міграції

| Сценарій                                   | Команда                                |
| ------------------------------------------ | -------------------------------------- |
| Застосувати міграції локально              | `npm run db:migrate`                   |
| Змінили `schema.prisma` → нова міграція    | `npm run db:migrate -- --name <назва>` |
| Застосувати міграції на сервері (prod/CI)  | `npm run db:migrate:deploy`            |
| Перестворити БД з нуля (видаляє всі дані!) | `npm run db:reset`                     |
| Переглянути дані в браузері                | `npm run db:studio`                    |

Міграції лежать у `prisma/migrations/` і комітяться в Git. Не редагуйте вже застосовані міграції — створюйте нові.

### Схема

9 таблиць. ID — рядки `VARCHAR(24)` у форматі MongoDB ObjectId (сумісні з CSV-даними для сідингу). Для нових записів використовуйте `generateId()` з `src/helpers/generateId.ts`.

| Таблиця              | Ключ                          | Зв'язки (`onDelete`)                                                                           |
| -------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------- |
| `users`              | `id`, unique `email`          | —                                                                                              |
| `categories`         | `id`, unique `name`           | —                                                                                              |
| `areas`              | `id`, unique `name`           | —                                                                                              |
| `ingredients`        | `id`, unique `name`           | —                                                                                              |
| `recipes`            | `id`                          | `ownerId` → users (Cascade), `categoryId` → categories (Restrict), `areaId` → areas (Restrict) |
| `recipe_ingredients` | (`recipeId`, `ingredientId`)  | → recipes (Cascade), → ingredients (Restrict); поле `measure`                                  |
| `favorites`          | (`userId`, `recipeId`)        | → users (Cascade), → recipes (Cascade)                                                         |
| `followers`          | (`followerId`, `followingId`) | → users (Cascade) ×2; `CHECK (followerId <> followingId)`                                      |
| `testimonials`       | `id`                          | `ownerId` → users (Cascade)                                                                    |

Індекси: усі FK-колонки (`recipes.categoryId/areaId/ownerId`, `recipe_ingredients.ingredientId`, `favorites.recipeId`, `followers.followingId`, `testimonials.ownerId`). Популярність рецептів рахується як кількість записів у `favorites`.

## Змінні середовища

| Змінна         | Опис                                                                  | За замовчуванням |
| -------------- | --------------------------------------------------------------------- | ---------------- |
| `PORT`         | Порт сервера                                                          | `3000`           |
| `NODE_ENV`     | `development` / `production`. У `development` помилки містять `stack` | `development`    |
| `CORS_ORIGIN`  | Дозволені origin через кому, або `*`                                  | `*`              |
| `DATABASE_URL` | Рядок підключення до PostgreSQL (**обов'язкова**)                     | —                |
| `JWT_SECRET`   | Секрет для підпису JWT                                                | —                |

## Доступні скрипти

| Команда                     | Опис                                            |
| --------------------------- | ----------------------------------------------- |
| `npm run dev`               | Запуск з hot reload (`tsx watch`)               |
| `npm start`                 | Запуск сервера (`tsx app.ts`)                   |
| `npm run typecheck`         | Перевірка типів TypeScript (`tsc --noEmit`)     |
| `npm run db:migrate`        | Створити/застосувати міграції (dev)             |
| `npm run db:migrate:deploy` | Застосувати міграції без генерації нових (prod) |
| `npm run db:reset`          | Скинути БД і застосувати всі міграції з нуля    |
| `npm run db:generate`       | Генерація Prisma Client                         |
| `npm run db:studio`         | Prisma Studio — GUI для перегляду даних         |

## Перевірка

**Health-check:**

```bash
curl -i http://localhost:3000/api/health
```

```http
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"status":"ok","database":"connected","timestamp":"2026-12-08T12:00:00.000Z"}
```

Health-check виконує `SELECT 1`. Якщо БД недоступна — `503 {"status":503,"message":"Database is unavailable"}`.

**Неіснуючий маршрут (404):**

```bash
curl -i http://localhost:3000/api/unknown
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json; charset=utf-8

{"status":404,"message":"Route GET /api/unknown not found"}
```

Swagger UI: http://localhost:3000/api-docs

## Структура проєкту

```
foodies-backend/
├── app.ts                    # Точка входу: middleware, роути, обробка помилок
├── src/
│   ├── config/env.ts         # Завантаження dotenv та змінні середовища
│   ├── routes/               # Роутери (index.ts монтується на /api)
│   ├── controllers/          # Обробники запитів
│   ├── middlewares/          # notFound, errorHandler та інші middleware
│   ├── helpers/              # HttpError, generateId та інші утиліти
│   ├── schemas/              # Zod-схеми валідації
│   └── openapi.ts            # Генерація OpenAPI-документації
├── prisma/
│   ├── schema.prisma         # Схема БД
│   ├── migrations/           # SQL-міграції (комітяться)
│   └── client.ts             # Singleton Prisma Client + checkDatabaseConnection()
├── prisma.config.ts          # Конфіг Prisma CLI (шлях до схеми, DATABASE_URL)
├── .env.example
└── package.json
```
