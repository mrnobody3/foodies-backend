import { Router } from 'express';
import {
  register,
  login,
  refresh,
  logout,
  getMe,
} from '../controllers/auth.controller.ts';
import { validateBody } from '../middlewares/validateBody.ts';
import authenticate from '../middlewares/authenticate.ts';
import { strictLimiter } from '../middlewares/rateLimit.ts';
import {
  RegisterSchema,
  LoginSchema,
  RefreshSchema,
} from '../schemas/auth.schema.ts';

const authRouter = Router();
// authRouter.use(strictLimiter)

// Rate limit only login, to throttle password brute-force attempts.
authRouter.post('/register', validateBody(RegisterSchema), register);
authRouter.post('/login', strictLimiter, validateBody(LoginSchema), login);
authRouter.post('/refresh', validateBody(RefreshSchema), refresh);
authRouter.post('/logout', authenticate, logout);
authRouter.get('/me', authenticate, getMe);

export default authRouter;
