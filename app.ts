import { env } from "./src/config/env.ts";

import express from "express";
import cors from "cors";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import swaggerUi from "swagger-ui-express";

import apiRouter from "./src/routes/index.ts";
import { notFound } from "./src/middlewares/notFound.ts";
import { errorHandler } from "./src/middlewares/errorHandler.ts";
import { generateOpenApiDocument } from "./src/openapi.ts";

const corsOrigin =
  env.CORS_ORIGIN === "*"
    ? "*"
    : env.CORS_ORIGIN.split(",").map((origin) => origin.trim());

const app = express();

// 1. Logging & CORS
app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));
app.use(cors({ origin: corsOrigin }));

// 2. Body parsers
app.use(express.json());
app.use(cookieParser());

// 3. Routes
app.use("/api", apiRouter);
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(generateOpenApiDocument()));

// 4. 404 handler — after all routes
app.use(notFound);

// 5. Global error handler
app.use(errorHandler);

app.listen(env.PORT, () => {
  console.log(`Server is running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});
