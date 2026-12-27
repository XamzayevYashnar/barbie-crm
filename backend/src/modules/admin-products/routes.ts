import { Router } from 'express';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import {
  archiveProductController,
  createProductController,
  deleteProductController,
  duplicateProductController,
  getProductController,
  listProductsController,
  updateProductController,
} from './controller.js';
import {
  adminProductQuerySchema,
  createProductSchema,
  productIdParamSchema,
  updateProductSchema,
} from './validation.js';

export const adminProductsRouter = Router();

adminProductsRouter.get('/', validateQuery(adminProductQuerySchema), listProductsController);
adminProductsRouter.get('/:id', validateParams(productIdParamSchema), getProductController);
adminProductsRouter.post('/', validateBody(createProductSchema), createProductController);
adminProductsRouter.patch(
  '/:id',
  validateParams(productIdParamSchema),
  validateBody(updateProductSchema),
  updateProductController,
);
adminProductsRouter.post(
  '/:id/archive',
  validateParams(productIdParamSchema),
  archiveProductController,
);
adminProductsRouter.post(
  '/:id/duplicate',
  validateParams(productIdParamSchema),
  duplicateProductController,
);
adminProductsRouter.delete('/:id', validateParams(productIdParamSchema), deleteProductController);
