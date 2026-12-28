import type { CreateReviewInput, PublicProductsQuery, PublicReviewsQuery } from '@bella/shared';
import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response.js';
import {
  createProductReview,
  getHomeProducts,
  getPublicProductBySlug,
  listPublicProductReviews,
  listPublicProducts,
} from './service.js';

export async function listPublicProductsController(req: Request, res: Response): Promise<void> {
  const result = await listPublicProducts(req.validatedQuery as PublicProductsQuery);
  sendSuccess(res, result.data, 200, result.meta);
}

export async function getHomeProductsController(_req: Request, res: Response): Promise<void> {
  const data = await getHomeProducts();
  sendSuccess(res, data);
}

export async function getPublicProductController(req: Request, res: Response): Promise<void> {
  const { slug } = req.validatedParams as { slug: string };
  const product = await getPublicProductBySlug(slug);
  sendSuccess(res, product);
}

export async function listPublicProductReviewsController(req: Request, res: Response): Promise<void> {
  const { id } = req.validatedParams as { id: string };
  const result = await listPublicProductReviews(id, req.validatedQuery as PublicReviewsQuery);
  sendSuccess(res, result.data, 200, result.meta);
}

export async function createProductReviewController(req: Request, res: Response): Promise<void> {
  const { id } = req.validatedParams as { id: string };
  const review = await createProductReview(req.user!.id, id, req.body as CreateReviewInput);
  sendSuccess(res, review, 201);
}
