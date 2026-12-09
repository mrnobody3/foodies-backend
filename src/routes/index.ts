import { Router } from 'express';
import healthRouter from './health.routes.ts';
import recipesRouter from './recipes.routes.ts';

const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/recipes', recipesRouter);

export default apiRouter;
