import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { orderLimiter, quoteLimiter, receiptLimiter } from '../../middleware/rateLimit.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import {
  cancelOrderController,
  createOrderController,
  getOrderController,
  getPaymentDetailsController,
  listOrdersController,
  quoteOrderController,
  receiptSignatureController,
  uploadReceiptController,
  viewReceiptController,
} from './controller.js';
import {
  cancelOrderSchema,
  createOrderSchema,
  orderIdParamSchema,
  orderQuoteSchema,
  ordersListQuerySchema,
  uploadReceiptSchema,
} from './validation.js';

export const ordersRouter = Router();

ordersRouter.post('/quote', quoteLimiter, optionalAuth, validateBody(orderQuoteSchema), quoteOrderController);

ordersRouter.use(requireAuth);

ordersRouter.get('/payment-details', getPaymentDetailsController);
ordersRouter.post('/', orderLimiter, validateBody(createOrderSchema), createOrderController);
ordersRouter.get('/', validateQuery(ordersListQuerySchema), listOrdersController);
ordersRouter.get('/:id', validateParams(orderIdParamSchema), getOrderController);
ordersRouter.post(
  '/:id/cancel',
  validateParams(orderIdParamSchema),
  validateBody(cancelOrderSchema),
  cancelOrderController,
);
ordersRouter.post(
  '/:id/receipt-signature',
  receiptLimiter,
  validateParams(orderIdParamSchema),
  receiptSignatureController,
);
ordersRouter.post(
  '/:id/receipt',
  receiptLimiter,
  validateParams(orderIdParamSchema),
  validateBody(uploadReceiptSchema),
  uploadReceiptController,
);
ordersRouter.get('/:id/receipt', validateParams(orderIdParamSchema), viewReceiptController);
