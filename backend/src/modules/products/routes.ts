import { Router } from 'express';
import { validateParams, validateQuery } from '../../middleware/validate.js';
import {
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
productsRouter.get('/:slug', validateParams(productSlugParamSchema), getPublicProductController);
