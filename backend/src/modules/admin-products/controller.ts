import type { Request, Response } from 'express';
import { Errors } from '../../utils/errors.js';
import { sendSuccess } from '../../utils/response.js';
import {
  archiveAdminProduct,
  createAdminProduct,
  deleteOrArchiveAdminProduct,
  duplicateAdminProduct,
  getAdminProduct,
  listAdminProducts,
  updateAdminProduct,
  type ListProductsQuery,
} from './service.js';

export async function listProductsController(req: Request, res: Response): Promise<void> {
  const result = await listAdminProducts(req.validatedQuery as ListProductsQuery);
  sendSuccess(res, result.items, 200, result.meta);
}

export async function getProductController(req: Request, res: Response): Promise<void> {
  const { id } = req.validatedParams as { id: string };
  const product = await getAdminProduct(id);
  sendSuccess(res, product);
}

export async function createProductController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw Errors.unauthorized();
  const product = await createAdminProduct(req.body, req.user.id);
  sendSuccess(res, product, 201);
}

export async function updateProductController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw Errors.unauthorized();
  const { id } = req.validatedParams as { id: string };
  const product = await updateAdminProduct(id, req.body, req.user.id);
  sendSuccess(res, product);
}

export async function archiveProductController(req: Request, res: Response): Promise<void> {
  const { id } = req.validatedParams as { id: string };
  const product = await archiveAdminProduct(id);
  sendSuccess(res, product);
}

export async function duplicateProductController(req: Request, res: Response): Promise<void> {
  const { id } = req.validatedParams as { id: string };
  const product = await duplicateAdminProduct(id);
  sendSuccess(res, product, 201);
}

export async function deleteProductController(req: Request, res: Response): Promise<void> {
  const { id } = req.validatedParams as { id: string };
  const result = await deleteOrArchiveAdminProduct(id);
  sendSuccess(res, result);
}
