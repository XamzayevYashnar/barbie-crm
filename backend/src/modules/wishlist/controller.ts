import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response.js';
import { addToWishlist, listWishlist, removeFromWishlist } from './service.js';

export async function listWishlistController(req: Request, res: Response): Promise<void> {
  const items = await listWishlist(req.user!.id);
  sendSuccess(res, items);
}

export async function addToWishlistController(req: Request, res: Response): Promise<void> {
  const { productId } = req.validatedParams as { productId: string };
  const items = await addToWishlist(req.user!.id, productId);
  sendSuccess(res, items, 201);
}

export async function removeFromWishlistController(req: Request, res: Response): Promise<void> {
  const { productId } = req.validatedParams as { productId: string };
  const items = await removeFromWishlist(req.user!.id, productId);
  sendSuccess(res, items);
}
