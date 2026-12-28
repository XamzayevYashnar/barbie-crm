import type {
  CancelOrderInput,
  CreateOrderInput,
  OrderQuoteInput,
  UploadReceiptInput,
} from '@bella/shared';
import type { Request, Response } from 'express';
import { Errors } from '../../utils/errors.js';
import { sendSuccess } from '../../utils/response.js';
import {
  attachOrderReceipt,
  cancelUserOrder,
  createOrder,
  getPaymentDetails,
  getReceiptSignatureForOrder,
  getUserOrderById,
  listUserOrders,
  quoteOrder,
  viewOrderReceipt,
} from './service.js';

export async function getPaymentDetailsController(_req: Request, res: Response): Promise<void> {
  const data = await getPaymentDetails();
  sendSuccess(res, data);
}

export async function quoteOrderController(req: Request, res: Response): Promise<void> {
  const quote = await quoteOrder(req.user?.id ?? null, req.body as OrderQuoteInput);
  sendSuccess(res, quote);
}

export async function createOrderController(req: Request, res: Response): Promise<void> {
  const rawKey = req.header('Idempotency-Key');
  if (!rawKey) {
    throw Errors.badRequest('MISSING_IDEMPOTENCY_KEY', 'Idempotency-Key sarlavhasi majburiy');
  }
  const result = await createOrder(req.user!.id, rawKey, req.body as CreateOrderInput);
  sendSuccess(res, result.order, result.created ? 201 : 200);
}

export async function listOrdersController(req: Request, res: Response): Promise<void> {
  const { page, limit } = req.validatedQuery as { page: number; limit: number };
  const result = await listUserOrders(req.user!.id, page, limit);
  sendSuccess(res, result.items, 200, result.meta);
}

export async function getOrderController(req: Request, res: Response): Promise<void> {
  const { id } = req.validatedParams as { id: string };
  const order = await getUserOrderById(req.user!.id, id);
  sendSuccess(res, order);
}

export async function cancelOrderController(req: Request, res: Response): Promise<void> {
  const { id } = req.validatedParams as { id: string };
  const order = await cancelUserOrder(req.user!.id, id, req.body as CancelOrderInput);
  sendSuccess(res, order);
}

export async function receiptSignatureController(req: Request, res: Response): Promise<void> {
  const { id } = req.validatedParams as { id: string };
  const sig = await getReceiptSignatureForOrder(req.user!.id, id);
  sendSuccess(res, sig);
}

export async function uploadReceiptController(req: Request, res: Response): Promise<void> {
  const { id } = req.validatedParams as { id: string };
  const order = await attachOrderReceipt(req.user!.id, id, req.body as UploadReceiptInput);
  sendSuccess(res, order);
}

export async function viewReceiptController(req: Request, res: Response): Promise<void> {
  const { id } = req.validatedParams as { id: string };
  const view = await viewOrderReceipt(req.user!.id, req.user!.role, id);
  sendSuccess(res, view);
}
