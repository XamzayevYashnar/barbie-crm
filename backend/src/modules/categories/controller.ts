import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response.js';
import { listPublicCategories } from './service.js';

export async function listPublicCategoriesController(_req: Request, res: Response): Promise<void> {
  const items = await listPublicCategories();
  sendSuccess(res, items);
}
