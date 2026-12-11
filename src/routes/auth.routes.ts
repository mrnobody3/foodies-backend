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
import { strictLimiter, refreshLimiter } from '../middlewares/rateLimit.ts';
import {
  RegisterSchema,
  LoginSchema,
  RefreshSchema,
} from '../schemas/auth.schema.ts';

const authRouter = Router();

// Rate limit the unauthenticated, credential-accepting endpoints: login
// (password brute force) and register (bcrypt CPU cost + email enumeration via
// 409) share the strict limit. Refresh (token abuse) gets its own, softer limit
// because the client calls it on every page load. /logout and /me already
// require a valid access token, so they are left unthrottled.
authRouter.post(
  '/register',
  strictLimiter,
  validateBody(RegisterSchema),
  register,
);
authRouter.post('/login', strictLimiter, validateBody(LoginSchema), login);
authRouter.post(
  '/refresh',
  refreshLimiter,
  validateBody(RefreshSchema),
  refresh,
);
authRouter.post('/logout', authenticate, logout);
authRouter.get('/me', authenticate, getMe);

export default authRouter;
