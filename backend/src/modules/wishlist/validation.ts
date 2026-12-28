import { uuidSchema } from '@bella/shared';
import { z } from 'zod';

export const wishlistProductIdParamSchema = z.object({
  productId: uuidSchema,
});
