import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { adminCategoriesRouter } from '../admin-categories/routes.js';
import { adminProductsRouter } from '../admin-products/routes.js';
import { adminUploadsRouter } from '../uploads/routes.js';
import { getAdminDashboardController } from './controller.js';

export const adminRouter = Router();

// Every admin route requires valid auth + ADMIN role enforced server-side.
adminRouter.use(requireAuth, requireRole('ADMIN'));

adminRouter.get('/dashboard', getAdminDashboardController);
adminRouter.use('/categories', adminCategoriesRouter);
adminRouter.use('/products', adminProductsRouter);
adminRouter.use('/uploads', adminUploadsRouter);
