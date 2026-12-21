# Foodies Backend

REST API для командного проєкту **Foodies** на Node.js + Express 5 (TypeScript, ESM).

## Про проєкт

**Foodies** — вебзастосунок для обміну рецептами: користувачі переглядають і
шукають рецепти за категоріями, регіонами та інгредієнтами, відкривають деталі
рецепта, публікують власні рецепти з фото, зберігають їх в обрані, підписуються
на інших авторів і керують профілем.

Цей репозиторій — **бекенд**, REST API, що обслуговує
[фронтенд](https://foodies-frontend-9avf.vercel.app/). Він відповідає за
автентифікацію (JWT), рецепти (список із фільтрами, популярні, власні, обрані,
створення / редагування / видалення), користувачів і підписки, категорії,
регіони, інгредієнти, відгуки та завантаження зображень. Інтерактивна
документація — Swagger UI на `/api-docs`.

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

5. Заповніть БД початковими даними (див. [Початкові дані (seed)](#початкові-дані-seed)):

   ```bash
   npm run db:seed
   ```

6. Запустіть сервер у режимі розробки (з hot reload):

   ```bash
   npm run dev
   ```

   Сервер стартує на `http://localhost:3000` (або на порту з `PORT`), у консолі має з'явитися `Database connection: OK`.

## Розгортання

- **Живий API:** https://foodies-backend-rmrl.onrender.com/
- **Swagger UI:** https://foodies-backend-rmrl.onrender.com/api-docs
- Хостинг — **Render** (Web Service). Пуші у продакшн-гілку збираються й
  деплояться автоматично.
- Збірка: `npm run build`, запуск: `npm start`.
- На сервері потрібні ті самі [змінні середовища](#змінні-середовища)
  (`DATABASE_URL`, `JWT_SECRET`, Cloudinary тощо). Міграції застосовуються
  командою `npm run db:migrate:deploy` (без генерації нових).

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

### Початкові дані (seed)

```bash
npm run db:seed        # те саме, що npx prisma db seed
```

Скрипт `prisma/seed.ts` імпортує CSV з `prisma/seed-data/` у порядку залежностей FK:

| #   | Файл                       | Таблиця              | Рядків |
| --- | -------------------------- | -------------------- | ------ |
| 1   | `1_areas.csv`              | `areas`              | 27     |
| 2   | `2_categories.csv`         | `categories`         | 15     |
| 3   | `3_ingredients.csv`        | `ingredients`        | 574    |
| 4   | `4_users.csv`              | `users`              | 3      |
| 5   | `5_testimonials.csv`       | `testimonials`       | 3      |
| 6   | `6_recipes.csv`            | `recipes`            | 285    |
| 7   | `7_recipe_ingredients.csv` | `recipe_ingredients` | 2990   |
| 8   | `8_favorites.csv`          | `favorites`          | 21     |
| 9   | `9_followers.csv`          | `followers`          | 4      |

- **Ідемпотентність:** усі вставки — `createMany({ skipDuplicates: true })` (`ON CONFLICT DO NOTHING`). Повторний запуск не падає і не створює дублікатів; наявні рядки не змінюються. Щоб перезалити дані з нуля: `npm run db:reset` (він сам запускає seed після міграцій).
- **Категорії й регіони рецептів:** у `6_recipes.csv` вони записані назвами (`Dessert`, `British`). Скрипт перетворює їх на `categoryId` / `areaId` (без урахування регістру й пробілів) і зупиняється з помилкою, якщо назву не знайдено.
- **Паролі:** у CSV користувачів немає паролів, тому всі сідовані користувачі отримують bcrypt-хеш `SEED_USER_PASSWORD` (за замовчуванням `Foodies123!`). Наприклад, можна увійти як `goit@gmail.com` / `Foodies123!`.
- **Обране й підписки:** демо-дані для сідованих користувачів. `user@gmail.com` має 12 обраних рецептів (дві сторінки за `limit=9`), `larry@gmail.com` — 6, `goit@gmail.com` — 3. На GoIT підписані обидва інші користувачі, а сам GoIT підписаний лише на Larry, тож у списку його підписників є обидва значення `isFollowing`. Повторний запуск seed повертає видалені з цих наборів рядки.
- **Особливості даних:** у рецепта «Chakchouka» у джерелі немає `time`, тому записується `0` (скрипт виводить попередження). Порожні `description` рецептів і `measure` інгредієнтів зберігаються як `""`. Колонка `preview` з CSV завжди порожня, і в схемі для неї поля немає. `categories.thumb` і `categories.description` (підзаголовок під назвою категорії у списку рецептів) беруться з `2_categories.csv`; у вихідних даних GoIT їх немає, вони додані командою. Повторний seed оновлює `thumb` і `description` наявних категорій. URL зображень (`thumb`, `img`) зберігаються без змін.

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

## Завантаження зображень

Фото рецептів і аватари зберігаються в **Cloudinary** (змінні `CLOUDINARY_*`).
Окремого ендпоінта для завантаження немає: файл приходить разом з даними у `multipart/form-data`.

| Крок | Де                                                           | Що робить                                                                                                                  |
| ---- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| 1    | `authenticate`                                               | без токена — 401, файл навіть не читається                                                                                 |
| 2    | `uploadSingleImage('<поле>')` (`src/middlewares/upload.ts`)  | 1 файл у пам'ять (`req.file.buffer`); тільки jpeg / png / webp (інакше 400), до 5 МБ (інакше 413); файл необов'язковий     |
| 3    | `assertValidImage(file)` (`src/helpers/assertValidImage.ts`) | перевіряє справжній вміст (sharp): файл декодується і формат збігається з MIME, інакше 400                                 |
| 4    | `uploadImage(buffer, folder)` (`src/helpers/cloudinary.ts`)  | вантажить у `foodies/recipes` або `foodies/avatars`, ширина до 1200px; повертає `{ url, publicId }`; збій Cloudinary — 502 |
| 5    | сервіс                                                       | зберігає `url` (віддається клієнту) і `publicId` (`thumbId` / `avatarId`, щоб потім видалити файл)                         |
| 6    | `deleteImage(publicId)`                                      | якщо запис у БД не вдався — фото видаляється; помилки видалення тільки логуються                                           |

```ts
router.post(
  '/',
  authenticate,
  uploadSingleImage('thumb'),
  validate('body', schema),
  controller,
);
```

## Змінні середовища

| Змінна               | Опис                                                                  | За замовчуванням |
| -------------------- | --------------------------------------------------------------------- | ---------------- |
| `PORT`               | Порт сервера                                                          | `3000`           |
| `NODE_ENV`           | `development` / `production`. У `development` помилки містять `stack` | `production`     |
| `CORS_ORIGIN`        | Дозволені origin через кому, або `*`                                  | `*`              |
| `DATABASE_URL`       | Рядок підключення до PostgreSQL (**обов'язкова**)                     | —                |
| `JWT_SECRET`         | Секрет для підпису JWT                                                | —                |
| `SEED_USER_PASSWORD` | Пароль сідованих користувачів (`npm run db:seed`)                     | `Foodies123!`    |

## Доступні скрипти

| Команда                     | Опис                                                 |
| --------------------------- | ---------------------------------------------------- |
| `npm run dev`               | Запуск з hot reload (`tsx watch`)                    |
| `npm start`                 | Запуск сервера (`tsx app.ts`)                        |
| `npm run typecheck`         | Перевірка типів TypeScript (`tsc --noEmit`)          |
| `npm run db:migrate`        | Створити/застосувати міграції (dev)                  |
| `npm run db:migrate:deploy` | Застосувати міграції без генерації нових (prod)      |
| `npm run db:reset`          | Скинути БД і застосувати всі міграції з нуля         |
| `npm run db:generate`       | Генерація Prisma Client                              |
| `npm run db:studio`         | Prisma Studio — GUI для перегляду даних              |
| `npm run db:seed`           | Заповнити БД початковими даними з CSV (ідемпотентно) |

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
│   ├── seed.ts               # Сід БД з CSV (npm run db:seed)
│   ├── seed-data/            # CSV з початковими даними
│   └── client.ts             # Singleton Prisma Client + checkDatabaseConnection()
├── prisma.config.ts          # Конфіг Prisma CLI (шлях до схеми, DATABASE_URL)
├── .env.example
└── package.json
```
