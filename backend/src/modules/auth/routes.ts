import { Router } from 'express';
import { requireCsrf } from '../../middleware/csrf.js';
import { authLimiter, passwordResetLimiter } from '../../middleware/rateLimit.js';
import { validateBody } from '../../middleware/validate.js';
import {
  forgotPasswordController,
  loginController,
  logoutController,
  refreshController,
  registerController,
  resetPasswordController,
} from './controller.js';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from './validation.js';

export const authRouter = Router();

authRouter.post('/register', authLimiter, validateBody(registerSchema), registerController);
authRouter.post('/login', authLimiter, validateBody(loginSchema), loginController);
authRouter.post('/refresh', authLimiter, requireCsrf, refreshController);
authRouter.post('/logout', requireCsrf, logoutController);
authRouter.post(
  '/forgot-password',
  passwordResetLimiter,
  validateBody(forgotPasswordSchema),
  forgotPasswordController,
);
authRouter.post(
  '/reset-password',
  passwordResetLimiter,
  validateBody(resetPasswordSchema),
  resetPasswordController,
);
