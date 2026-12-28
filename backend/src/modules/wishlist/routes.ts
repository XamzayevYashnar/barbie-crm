import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validateParams } from '../../middleware/validate.js';
import {
  addToWishlistController,
  listWishlistController,
  removeFromWishlistController,
} from './controller.js';
import { wishlistProductIdParamSchema } from './validation.js';

export const wishlistRouter = Router();

wishlistRouter.use(requireAuth);

wishlistRouter.get('/', listWishlistController);
wishlistRouter.post(
  '/:productId',
  validateParams(wishlistProductIdParamSchema),
  addToWishlistController,
);
wishlistRouter.delete(
  '/:productId',
  validateParams(wishlistProductIdParamSchema),
  removeFromWishlistController,
);
