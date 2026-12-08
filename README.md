# Foodies Backend

REST API для командного проєкту **Foodies** на Node.js + Express 5 (TypeScript, ESM).

> Поточний етап: базова серверна інфраструктура (CORS, логування, health-check, єдина обробка помилок).
> БД, авторизацію та бізнес-ендпоінти буде додано на наступних етапах.

## Вимоги

- **Node.js** >= 20 (рекомендовано 22 LTS)
- **npm** >= 10

## Технологічний стек

| Технологія           | Призначення                          |
| -------------------- | ------------------------------------ |
| Express 5            | Веб-фреймворк                        |
| TypeScript + tsx     | Мова та запуск `.ts` без збірки      |
| cors                 | CORS                                 |
| morgan               | Логування HTTP-запитів               |
| dotenv               | Змінні середовища                    |
| swagger-ui-express   | Swagger UI (`/api-docs`)             |
| Prisma, Zod, JWT     | Встановлені під наступні етапи       |

## Локальний запуск

1. Встановіть залежності:

   ```bash
   npm install
   ```

2. Створіть `.env` на основі шаблону та за потреби змініть значення:

   ```bash
   cp .env.example .env
   ```

3. Запустіть сервер у режимі розробки (з hot reload):

   ```bash
   npm run dev
   ```

   Сервер стартує на `http://localhost:3000` (або на порту з `PORT`).

## Змінні середовища

| Змінна         | Опис                                                                 | За замовчуванням |
| -------------- | -------------------------------------------------------------------- | ---------------- |
| `PORT`         | Порт сервера                                                         | `3000`           |
| `NODE_ENV`     | `development` / `production`. У `development` помилки містять `stack` | `development`    |
| `CORS_ORIGIN`  | Дозволені origin через кому, або `*`                                  | `*`              |
| `DATABASE_URL` | Рядок підключення до PostgreSQL                          | —                |
| `JWT_SECRET`   | Секрет для підпису JWT                                   | —                |


## Доступні скрипти

| Команда                   | Опис                                              |
| ------------------------- | ------------------------------------------------- |
| `npm run dev`             | Запуск з hot reload (`tsx watch`)                 |
| `npm start`               | Запуск сервера (`tsx app.ts`)                     |
| `npm run typecheck`       | Перевірка типів TypeScript (`tsc --noEmit`)       |
| `npm run prisma:generate` | Генерація Prisma Client (потрібна для typecheck)  |
| `npm run prisma:migrate`  | Міграції БД (на наступних етапах)                 |

## Перевірка

**Health-check:**

```bash
curl -i http://localhost:3000/api/health
```

```http
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"status":"ok","timestamp":"2026-12-08T12:00:00.000Z"}
```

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
│   ├── helpers/              # HttpError та інші утиліти
│   ├── schemas/              # Zod-схеми валідації
│   └── openapi.ts            # Генерація OpenAPI-документації
├── prisma/                   # Prisma schema та клієнт (наступні етапи)
├── .env.example
└── package.json
```
