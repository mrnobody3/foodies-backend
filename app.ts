import { env } from './src/config/env.ts';

import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';

import apiRouter from './src/routes/index.ts';
import { notFound } from './src/middlewares/notFound.ts';
import { errorHandler } from './src/middlewares/errorHandler.ts';
import { generateOpenApiDocument } from './src/openapi.ts';
import prisma, { checkDatabaseConnection } from './prisma/client.ts';

const corsOrigin =
  env.CORS_ORIGIN === '*'
    ? '*'
    : env.CORS_ORIGIN.split(',').map((origin) => origin.trim());

const app = express();

// Required for correct req.ip (and rate limiting) behind a reverse proxy.
// Configure TRUST_PROXY to match the deployment (e.g. 1 hop on Render/Nginx).
app.set('trust proxy', env.TRUST_PROXY);

// 1. Logging & CORS
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(cors({ origin: corsOrigin }));

// 2. Body parsers
app.use(express.json());
app.use(cookieParser());

// 3. Routes
app.use('/api', apiRouter);
app.use(
  '/api-docs',
  swaggerUi.serve,
  swaggerUi.setup(generateOpenApiDocument()),
);

// 4. 404 handler — after all routes
app.use(notFound);

// 5. Global error handler
app.use(errorHandler);

// Only start the HTTP server outside of tests; test runners import `app`
// directly (via supertest) and manage the database connection themselves.
if (env.NODE_ENV !== 'test') {
  const server = app.listen(env.PORT, () => {
    console.log(
      `Server is running on http://localhost:${env.PORT} (${env.NODE_ENV})`,
    );

    checkDatabaseConnection()
      .then(() => console.log('Database connection: OK'))
      .catch((error: unknown) =>
        console.error(
          'Database connection: FAILED. Check DATABASE_URL.',
          error,
        ),
      );
  });

  const shutdown = async () => {
    server.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  const handleSignal = () => {
    shutdown().catch((error: unknown) => {
      console.error('Error during shutdown', error);
      process.exit(1);
    });
  };

  process.on('SIGINT', handleSignal);
  process.on('SIGTERM', handleSignal);
}

export default app;
