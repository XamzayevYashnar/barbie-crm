import { createReviewSchema } from '@bella/shared';
import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { reviewLimiter } from '../../middleware/rateLimit.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import {
  createProductReviewController,
  getHomeProductsController,
  getPublicProductController,
  listPublicProductReviewsController,
  listPublicProductsController,
} from './controller.js';
import {
  productIdParamSchema,
  productSlugParamSchema,
  publicProductsQuerySchema,
  publicReviewsQuerySchema,
} from './validation.js';

export const productsRouter = Router();

productsRouter.get('/', validateQuery(publicProductsQuerySchema), listPublicProductsController);
productsRouter.get('/home', getHomeProductsController);
productsRouter.get(
  '/:id/reviews',
  validateParams(productIdParamSchema),
  validateQuery(publicReviewsQuerySchema),
  listPublicProductReviewsController,
);
productsRouter.post(
  '/:id/reviews',
  requireAuth,
  requireRole('CUSTOMER'),
  reviewLimiter,
  validateParams(productIdParamSchema),
  validateBody(createReviewSchema),
  createProductReviewController,
);
productsRouter.get('/:slug', validateParams(productSlugParamSchema), getPublicProductController);
