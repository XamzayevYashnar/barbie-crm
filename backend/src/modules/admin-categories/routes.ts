import { Router } from 'express';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import {
  createCategoryController,
  deleteCategoryController,
  getCategoryController,
  listCategoriesController,
  updateCategoryController,
} from './controller.js';
import {
  adminCategoryQuerySchema,
  categoryIdParamSchema,
  createCategorySchema,
  updateCategorySchema,
} from './validation.js';

export const adminCategoriesRouter = Router();

adminCategoriesRouter.get(
  '/',
  validateQuery(adminCategoryQuerySchema),
  listCategoriesController,
);
adminCategoriesRouter.get('/:id', validateParams(categoryIdParamSchema), getCategoryController);
adminCategoriesRouter.post('/', validateBody(createCategorySchema), createCategoryController);
adminCategoriesRouter.patch(
  '/:id',
  validateParams(categoryIdParamSchema),
  validateBody(updateCategorySchema),
  updateCategoryController,
);
adminCategoriesRouter.delete(
  '/:id',
  validateParams(categoryIdParamSchema),
  deleteCategoryController,
);
