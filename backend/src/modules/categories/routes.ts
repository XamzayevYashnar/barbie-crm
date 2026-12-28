import { Router } from 'express';
import { listPublicCategoriesController } from './controller.js';

export const categoriesRouter = Router();

categoriesRouter.get('/', listPublicCategoriesController);
