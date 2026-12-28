import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validateBody, validateParams } from '../../middleware/validate.js';
import {
  addCartItemController,
  getCartController,
  mergeCartController,
  removeCartItemController,
  updateCartItemController,
} from './controller.js';
import {
  addCartItemSchema,
  cartItemIdParamSchema,
  mergeCartSchema,
  updateCartItemSchema,
} from './validation.js';

export const cartRouter = Router();

cartRouter.use(requireAuth);

cartRouter.get('/', getCartController);
cartRouter.post('/items', validateBody(addCartItemSchema), addCartItemController);
cartRouter.patch(
  '/items/:id',
  validateParams(cartItemIdParamSchema),
  validateBody(updateCartItemSchema),
  updateCartItemController,
);
cartRouter.delete('/items/:id', validateParams(cartItemIdParamSchema), removeCartItemController);
cartRouter.post('/merge', validateBody(mergeCartSchema), mergeCartController);
