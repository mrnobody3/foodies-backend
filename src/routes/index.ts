import { Router } from 'express';
import healthRouter from './health.routes.ts';
import authRouter from './auth.routes.ts';
import usersRouter from './users.routes.ts';

const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/users', usersRouter);

export default apiRouter;
