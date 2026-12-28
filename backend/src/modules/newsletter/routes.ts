import { newsletterSchema } from '@bella/shared';
import { Router } from 'express';
import { newsletterLimiter } from '../../middleware/rateLimit.js';
import { validateBody } from '../../middleware/validate.js';
import { subscribeNewsletterController } from './controller.js';

export const newsletterRouter = Router();

newsletterRouter.post('/', newsletterLimiter, validateBody(newsletterSchema), subscribeNewsletterController);
