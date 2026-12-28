import { addCartItemSchema, mergeCartSchema, updateCartItemSchema, uuidSchema } from '@bella/shared';
import { z } from 'zod';

export { addCartItemSchema, mergeCartSchema, updateCartItemSchema };

export const cartItemIdParamSchema = z.object({
  id: uuidSchema,
});
