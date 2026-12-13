import { Router } from 'express';
import healthRouter from './health.routes.ts';
import authRouter from './auth.routes.ts';
import recipesRouter from './recipes.routes.ts';
import favoritesRouter from './favorites.routes.ts';
import usersRouter from './users.routes.ts';
import categoriesRouter from './categories.routes.ts';
import areasRouter from './areas.routes.ts';

import ingredientsRouter from './ingredients.routes.ts';
import testimonialsRouter from './testimonials.routes.ts';

const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/recipes', favoritesRouter);
apiRouter.use('/recipes', recipesRouter);
apiRouter.use('/users', usersRouter);
apiRouter.use('/categories', categoriesRouter);
apiRouter.use('/areas', areasRouter);

apiRouter.use('/ingredients', ingredientsRouter);
apiRouter.use('/testimonials', testimonialsRouter);

export default apiRouter;
