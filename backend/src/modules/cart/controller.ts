import type { AddCartItemInput, MergeCartInput, UpdateCartItemInput } from '@bella/shared';
import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response.js';
import { addCartItem, getCart, mergeCart, removeCartItem, updateCartItem } from './service.js';

export async function getCartController(req: Request, res: Response): Promise<void> {
  const cart = await getCart(req.user!.id);
  sendSuccess(res, cart);
}

export async function addCartItemController(req: Request, res: Response): Promise<void> {
  const cart = await addCartItem(req.user!.id, req.body as AddCartItemInput);
  sendSuccess(res, cart, 201);
}

export async function updateCartItemController(req: Request, res: Response): Promise<void> {
  const { id } = req.validatedParams as { id: string };
  const cart = await updateCartItem(req.user!.id, id, req.body as UpdateCartItemInput);
  sendSuccess(res, cart);
}

export async function removeCartItemController(req: Request, res: Response): Promise<void> {
  const { id } = req.validatedParams as { id: string };
  const cart = await removeCartItem(req.user!.id, id);
  sendSuccess(res, cart);
}

export async function mergeCartController(req: Request, res: Response): Promise<void> {
  const result = await mergeCart(req.user!.id, req.body as MergeCartInput);
  sendSuccess(res, result);
}
