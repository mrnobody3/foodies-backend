import { Router } from 'express';
import healthRouter from './health.routes.ts';
import authRouter from './auth.routes.ts';
import recipesRouter from './recipes.routes.ts';
import favoritesRouter from './favorites.routes.ts';
import usersRouter from './users.routes.ts';

const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/recipes', favoritesRouter);
apiRouter.use('/recipes', recipesRouter);
apiRouter.use('/users', usersRouter);

export default apiRouter;
