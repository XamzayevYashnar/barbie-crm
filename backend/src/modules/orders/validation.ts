import {
  cancelOrderSchema,
  createOrderSchema,
  orderQuoteSchema,
  ordersListQuerySchema,
  uploadReceiptSchema,
  uuidSchema,
} from '@bella/shared';
import { z } from 'zod';

export {
  cancelOrderSchema,
  createOrderSchema,
  orderQuoteSchema,
  ordersListQuerySchema,
  uploadReceiptSchema,
};

export const orderIdParamSchema = z.object({
  id: uuidSchema,
});
