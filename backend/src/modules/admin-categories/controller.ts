import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response.js';
import {
  createAdminCategory,
  deleteAdminCategory,
  getAdminCategory,
  listAdminCategories,
  updateAdminCategory,
  type ListCategoriesQuery,
} from './service.js';

export async function listCategoriesController(req: Request, res: Response): Promise<void> {
  const result = await listAdminCategories(req.validatedQuery as ListCategoriesQuery);
  sendSuccess(res, result.items, 200, result.meta);
}

export async function getCategoryController(req: Request, res: Response): Promise<void> {
  const { id } = req.validatedParams as { id: string };
  const category = await getAdminCategory(id);
  sendSuccess(res, category);
}

export async function createCategoryController(req: Request, res: Response): Promise<void> {
  const category = await createAdminCategory(req.body);
  sendSuccess(res, category, 201);
}

export async function updateCategoryController(req: Request, res: Response): Promise<void> {
  const { id } = req.validatedParams as { id: string };
  const category = await updateAdminCategory(id, req.body);
  sendSuccess(res, category);
}

export async function deleteCategoryController(req: Request, res: Response): Promise<void> {
  const { id } = req.validatedParams as { id: string };
  await deleteAdminCategory(id);
  sendSuccess(res, { deleted: true });
}
